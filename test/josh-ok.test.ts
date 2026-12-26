import { readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
// @ts-expect-error plain JavaScript, so the workflow can run it without a build
import { run } from '../.github/josh-ok/josh-ok.mjs';

const OWNER = 'josh';
const BOT = 'agent[bot]';
const HEAD = 'a'.repeat(40);
const OLDER = 'b'.repeat(40);

const at = (minute: number) => `2026-01-01T00:${String(minute).padStart(2, '0')}:00Z`;
const autoMerge = (login: string, minute = 10) => ({ enabledAt: at(minute), enabledBy: { login } });
const review = (state: string, oid = HEAD, minute = 10) => ({
  nodes: [{ state, submittedAt: at(minute), commit: { oid } }],
});
const resetAt = (minute: number) => ({ nodes: [{ createdAt: at(minute) }] });

/** An open pull request from OWNER into main, waiting for nothing but consent. */
const pull = (overrides = {}) => ({
  number: 1,
  author: { login: OWNER },
  baseRefName: 'main',
  headRefName: 'feature',
  headRefOid: HEAD,
  isCrossRepository: false,
  autoMergeRequest: null,
  reviews: { nodes: [] },
  timelineItems: { nodes: [] },
  ...overrides,
});

type Push = { ref?: string; actor: string; after: string };

/** Answers like GitHub does, and keeps the last status posted for each commit. */
function github(pulls: object[], pushes: Push[] = [{ actor: OWNER, after: HEAD }]) {
  const statuses: Record<string, { context: string; state: string; description: string }> = {};
  const api = async (method: string, path: string, body?: any) => {
    const url = new URL(path, 'https://api.github.com');
    if (method === 'POST' && url.pathname === '/graphql') {
      return { data: { repository: { defaultBranchRef: { name: 'main' }, pullRequests: { nodes: pulls } } } };
    }
    if (method === 'GET' && url.pathname === '/repos/josh/sb/activity') {
      return pushes
        .map(({ ref = 'feature', actor, after }) => ({ ref: `refs/heads/${ref}`, actor: { login: actor }, after }))
        .filter((p) => p.ref === url.searchParams.get('ref') && p.actor.login === url.searchParams.get('actor'));
    }
    if (method === 'POST' && url.pathname.startsWith('/repos/josh/sb/statuses/')) {
      statuses[url.pathname.split('/').pop()!] = body;
      return {};
    }
    throw new Error(`unexpected ${method} ${path}`);
  };
  return { api, statuses };
}

async function statusOf(pulls: object[], pushes?: Push[], sha = HEAD) {
  const { api, statuses } = github(pulls, pushes);
  await run({ api, repo: 'josh/sb', sha, retryMs: 0 });
  expect(statuses[sha].context).toBe('josh-ok');
  return statuses[sha];
}

const byBot: Push[] = [{ actor: BOT, after: HEAD }];

describe('josh-ok: the owner’s own pull request', () => {
  it('passes once the owner turns on auto-merge', async () => {
    expect((await statusOf([pull()])).state).toBe('pending');
    expect((await statusOf([pull({ autoMergeRequest: autoMerge(OWNER) })])).state).toBe('success');
  });

  it('waits when someone else turned on auto-merge', async () => {
    expect((await statusOf([pull({ autoMergeRequest: autoMerge(BOT) })])).state).toBe('pending');
  });

  it('waits when someone else pushed the head, even with the owner’s auto-merge on', async () => {
    const status = await statusOf([pull({ autoMergeRequest: autoMerge(OWNER) })], byBot);
    expect(status.state).toBe('pending');
    expect(status.description).toContain('Someone else pushed');
  });

  it('waits after someone else force-pushes over the owner’s commit', async () => {
    const pushes = [
      { actor: BOT, after: HEAD },
      { actor: OWNER, after: OLDER },
    ];
    expect((await statusOf([pull({ autoMergeRequest: autoMerge(OWNER) })], pushes)).state).toBe('pending');
  });

  it('passes again when the owner pushes on top', async () => {
    const pushes = [
      { actor: OWNER, after: HEAD },
      { actor: BOT, after: OLDER },
    ];
    expect((await statusOf([pull({ autoMergeRequest: autoMerge(OWNER) })], pushes)).state).toBe('success');
  });

  it('doesn’t count the owner pushing the same commit to another branch', async () => {
    const pushes = [
      { actor: BOT, after: HEAD },
      { ref: 'other', actor: OWNER, after: HEAD },
    ];
    expect((await statusOf([pull({ autoMergeRequest: autoMerge(OWNER) })], pushes)).state).toBe('pending');
  });

  it('treats a release-please pull request, which is pushed with the owner’s token, the same way', async () => {
    const release = { headRefName: 'release-please--branches--main--components--sb' };
    const pushes = [{ ref: release.headRefName, actor: OWNER, after: HEAD }];
    expect((await statusOf([pull(release)], pushes)).state).toBe('pending');
    expect((await statusOf([pull({ ...release, autoMergeRequest: autoMerge(OWNER) })], pushes)).state).toBe('success');
  });
});

describe('josh-ok: someone else’s pull request', () => {
  const theirs = (overrides = {}) => pull({ author: { login: BOT }, ...overrides });

  it('waits for the owner to approve', async () => {
    expect((await statusOf([theirs()], byBot)).state).toBe('pending');
    expect((await statusOf([theirs({ autoMergeRequest: autoMerge(BOT) })], byBot)).state).toBe('pending');
    expect((await statusOf([theirs({ reviews: review('APPROVED') })], byBot)).state).toBe('success');
  });

  it('needs the approval even when the owner pushed the head and turned on auto-merge', async () => {
    expect((await statusOf([theirs({ autoMergeRequest: autoMerge(OWNER) })])).state).toBe('pending');
  });

  it('waits again when a push lands after the approval', async () => {
    expect((await statusOf([theirs({ reviews: review('APPROVED', OLDER) })], byBot)).state).toBe('pending');
  });

  it.each(['CHANGES_REQUESTED', 'DISMISSED'])('waits when the owner’s last review is %s', async (state) => {
    expect((await statusOf([theirs({ reviews: review(state) })], byBot)).state).toBe('pending');
  });

  it('passes an approved pull request from a fork, and no other', async () => {
    const fork = { author: { login: 'stranger' }, isCrossRepository: true };
    expect((await statusOf([pull(fork)], [])).state).toBe('pending');
    expect((await statusOf([pull({ ...fork, reviews: review('APPROVED') })], [])).state).toBe('success');
  });

  it('waits when the author’s account is gone', async () => {
    expect((await statusOf([pull({ author: null, autoMergeRequest: autoMerge(OWNER) })])).state).toBe('pending');
  });
});

describe('josh-ok: a changed base or a reopen', () => {
  const consents = [
    ['auto-merge', { autoMergeRequest: autoMerge(OWNER, 10) }],
    ['approval', { author: { login: BOT }, reviews: review('APPROVED', HEAD, 10) }],
  ] as const;

  it.each(consents)('never passes into another branch (%s)', async (_, consent) => {
    expect((await statusOf([pull({ ...consent, baseRefName: 'stack' })])).state).toBe('pending');
  });

  it.each(consents)('drops consent given before it (%s)', async (_, consent) => {
    expect((await statusOf([pull({ ...consent, timelineItems: resetAt(11) })])).state).toBe('pending');
    expect((await statusOf([pull({ ...consent, timelineItems: resetAt(10) })])).state).toBe('pending');
    expect((await statusOf([pull({ ...consent, timelineItems: resetAt(9) })])).state).toBe('success');
  });
});

describe('josh-ok: the commit', () => {
  it('waits when no open pull request has it, such as after a close', async () => {
    expect((await statusOf([])).state).toBe('pending');
    expect((await statusOf([pull({ autoMergeRequest: autoMerge(OWNER) })], undefined, OLDER)).state).toBe('pending');
  });

  it('passes when any pull request with it passes, whatever the order', async () => {
    const yes = pull({ autoMergeRequest: autoMerge(OWNER) });
    const no = pull({ number: 2, author: { login: BOT } });
    expect((await statusOf([yes, no])).state).toBe('success');
    expect((await statusOf([no, yes])).state).toBe('success');
  });

  it('replaces an earlier success when GitHub can’t be asked', async () => {
    const { api, statuses } = github([]);
    const broken = async (method: string, path: string, body?: any) => {
      if (path === '/graphql') return { errors: [{ message: 'down' }] };
      return api(method, path, body);
    };
    await expect(run({ api: broken, repo: 'josh/sb', sha: HEAD })).rejects.toThrow('down');
    expect(statuses[HEAD].state).toBe('pending');
  });

  it('refuses anything that isn’t a full commit id', async () => {
    const { api } = github([]);
    await expect(run({ api, repo: 'josh/sb', sha: '../../x' })).rejects.toThrow('Not a commit');
  });
});

describe('josh-ok: the repository around it', () => {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

  it('has no workflow job that would post a check named josh-ok', () => {
    const files = readdirSync(new URL('../.github/workflows', import.meta.url));
    for (const file of files) {
      expect(read(`.github/workflows/${file}`), file).not.toMatch(/^\s+(josh-ok:|(- )?name:\s*['"]?josh-ok['"]?\s*$)/m);
    }
  });

  it('requires the status from GitHub Actions and no other app', () => {
    const { rules } = JSON.parse(read('.github/rulesets/main-josh-ok.json'));
    const { parameters } = rules.find((rule: { type: string }) => rule.type === 'required_status_checks');
    expect(parameters.required_status_checks).toContainEqual({ context: 'josh-ok', integration_id: 15368 });
  });
});
