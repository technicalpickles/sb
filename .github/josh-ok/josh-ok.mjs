// Decides the `josh-ok` commit status, which `main` requires. SECURITY.md has the rule in words.
//
// The answer depends only on what GitHub says now, never on which event asked, so any trigger
// can rerun it safely. Everything unknown or unexpected comes out as "pending", which blocks.

import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export const CONTEXT = 'josh-ok';

const QUERY = `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef { name }
    pullRequests(states: OPEN, first: 100, orderBy: {field: UPDATED_AT, direction: DESC}) {
      nodes {
        number
        author { login }
        baseRefName
        headRefName
        headRefOid
        isCrossRepository
        autoMergeRequest { enabledAt enabledBy { login } }
        reviews(author: $owner, states: [APPROVED, CHANGES_REQUESTED, DISMISSED], last: 1) {
          nodes { state submittedAt commit { oid } }
        }
        timelineItems(
          itemTypes: [BASE_REF_CHANGED_EVENT, AUTOMATIC_BASE_CHANGE_SUCCEEDED_EVENT, REOPENED_EVENT]
          last: 1
        ) {
          nodes {
            ... on BaseRefChangedEvent { createdAt }
            ... on AutomaticBaseChangeSucceededEvent { createdAt }
            ... on ReopenedEvent { createdAt }
          }
        }
      }
    }
  }
}`;

function decide(pr, { owner, defaultBranch, ownerPushedHead }) {
  const sha = pr.headRefOid.slice(0, 7);
  const no = (reason) => ({ ok: false, reason });
  const yes = (reason) => ({ ok: true, reason });

  if (pr.baseRefName !== defaultBranch) return no(`Only pull requests into ${defaultBranch} can pass`);

  // A new base or a reopen changes what a merge would do, so an earlier yes doesn't carry over.
  const [reset] = pr.timelineItems.nodes;
  const stillCounts = (at) => !reset || at > reset.createdAt;

  const [review] = pr.reviews.nodes;
  if (review?.state === 'APPROVED' && review.commit?.oid === pr.headRefOid && stillCounts(review.submittedAt)) {
    return yes(`${owner} approved ${sha}`);
  }
  if (pr.author?.login !== owner) return no(`Needs ${owner} to approve ${sha}`);
  if (!ownerPushedHead) return no(`Someone else pushed ${sha}: ${owner} has to push on top or use the bypass`);

  const auto = pr.autoMergeRequest;
  if (auto?.enabledBy?.login !== owner || !stillCounts(auto.enabledAt)) {
    return no(`Needs ${owner} to turn on auto-merge`);
  }
  return yes(`${owner} pushed ${sha} and turned on auto-merge`);
}

// GitHub's own record of who pushed what. A commit's author and committer are free text, and an
// event's sender is whoever clicked, which on "opened" isn't always who pushed.
async function pushedByOwner(pr, { api, repo, owner, retryMs }) {
  if (pr.isCrossRepository) return false;
  const query = new URLSearchParams({ ref: `refs/heads/${pr.headRefName}`, actor: owner, per_page: '100' });
  // The record might trail the push that triggered this run.
  for (let attempt = 1; ; attempt++) {
    const pushes = await api('GET', `/repos/${repo}/activity?${query}`);
    if (pushes.some((push) => push.after === pr.headRefOid && push.actor?.login === owner)) return true;
    if (attempt === 3) return false;
    await sleep(retryMs);
  }
}

async function decideCommit({ api, repo, sha, retryMs }) {
  const [owner, name] = repo.split('/');
  const { data, errors } = await api('POST', '/graphql', { query: QUERY, variables: { owner, name } });
  if (errors) throw new Error(`GraphQL: ${JSON.stringify(errors)}`);
  const { defaultBranchRef, pullRequests } = data.repository;

  let answer = { ok: false, reason: 'No open pull request has this commit as its head' };
  for (const pr of pullRequests.nodes.filter((pr) => pr.headRefOid === sha)) {
    const ownerPushedHead = await pushedByOwner(pr, { api, repo, owner, retryMs });
    answer = decide(pr, { owner, defaultBranch: defaultBranchRef.name, ownerPushedHead });
    // A status belongs to the commit, not the pull request, so one yes is enough.
    if (answer.ok) break;
  }
  return answer;
}

export async function run({ api, repo, sha, retryMs = 5000 }) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`Not a commit: ${sha}`);
  const post = ({ ok, reason }) =>
    api('POST', `/repos/${repo}/statuses/${sha}`, {
      context: CONTEXT,
      state: ok ? 'success' : 'pending',
      description: reason.slice(0, 140),
    });

  let answer;
  try {
    answer = await decideCommit({ api, repo, sha, retryMs });
  } catch (error) {
    // Don't leave an earlier success standing when we can't tell any more.
    await post({ ok: false, reason: 'The check failed. Rerun its latest workflow run' });
    throw error;
  }
  await post(answer);
  return answer;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GH_TOKEN, HEAD_SHA } = process.env;
  const api = async (method, path, body) => {
    const response = await fetch(`${GITHUB_API_URL}${path}`, {
      method,
      headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json' },
      body: body && JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
    return response.json();
  };
  console.log(await run({ api, repo: GITHUB_REPOSITORY, sha: HEAD_SHA }));
}
