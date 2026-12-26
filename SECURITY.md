# Security

How `sb` gets from a pull request to npm, and what stops it from happening by accident.

## Reporting

Open an issue. `sb` is small, so there's no private reporting process. Don't paste real credentials.

## What we're guarding against

An automated agent with write access to this repository that goes wrong (a mistake, a bad instruction, something it read and believed) shouldn't be able to publish a package on its own.

This isn't built to stop someone deliberately steering that agent. The known gaps are listed below.

## Who can do what

| Action | Who | Enforced by |
|---|---|---|
| Update `main` | A pull request with the `josh-ok` status, or an admin using the bypass | `main-josh-ok` ruleset |
| Post `josh-ok` | GitHub Actions, from the workflow on `main` | `main-josh-ok` ruleset |
| Create, move or delete a `v*` tag | Repository admins | `release-tags` ruleset |
| Run the publish job | Only from a `v*` tag | `release` environment |
| Merge | Also needs `test (20)`, `test (22)` and `lint` | `main-josh-ok` ruleset, branch protection |

Publishing uses npm trusted publishing (OIDC), so there's no npm token stored here. The one secret is `RELEASE_PLEASE_TOKEN`, a personal access token that only `release-please.yml` uses.

## Getting a pull request merged

`main` needs a commit status named `josh-ok`. [`josh-ok.yml`](.github/workflows/josh-ok.yml) posts it on a pull request's latest commit when I've said yes in one of two ways:

- **My own pull request:** I turned on auto-merge, and I pushed the latest commit.
- **Anyone else's:** I approved that exact commit.

"I" is the account that owns the repository, which includes agents and tokens that act as me. Anything else leaves the status pending, and the status says what it's waiting for. A new push needs a new status, so an approval never covers a commit that came after it. Changing the base branch or reopening the pull request also means saying yes again.

So the usual way to merge my own is:

```bash
gh pr merge <number> --squash --auto
```

If someone else pushes to my pull request, I can't approve it, because GitHub doesn't let authors do that. I push on top once I've read their commit, or use the bypass.

To approve someone else's from the command line, name the commit. `gh pr review --approve` takes whatever is newest.

```bash
gh api repos/technicalpickles/sb/pulls/<number>/reviews -f event=APPROVE -f commit_id=<sha you reviewed>
```

Renovate's pull requests count as someone else's, so its automerge waits for an approval too.

How the workflow stays out of a pull request's reach:

- `josh-ok-trigger.yml` runs from the pull request, with no permissions, and does nothing. `josh-ok.yml` runs when it finishes, always from `main`. It never checks out or runs the pull request's code.
- It reads who pushed from GitHub's activity log, not from the commit, where anyone can write any name.
- Changing either file takes the Workflows permission, which an agent's GitHub App shouldn't have. The script in `.github/josh-ok/` doesn't need it, but only counts once it's merged.

## Releasing

Merging the release-please PR cuts the release. Before you merge it:

1. Check that the title's version matches `package.json` in the diff. release-please takes the tag from the title.
2. Check the files. It should touch only `package.json`, `package-lock.json`, `CHANGELOG.md` and `.release-please-manifest.json`, and in the package files only the version.

Then merge it with the bypass instead of auto-merge. That names the commit you looked at, and leaves no wait where the title could change:

```bash
gh pr merge <number> --squash --admin --match-head-commit <sha you reviewed>
```

## Known gaps

- Anything with write access can push to an open PR branch, including the release PR. That takes `josh-ok` away, but the bypass doesn't check it. Look at what you're merging.
- Once a pull request has `josh-ok` and green CI, anything with write access can do the merge, and can change the title or the commit message when it does. It can't change the code.
- If I push on top of someone else's commit in my own pull request, `josh-ok` covers their commit too.
- If `josh-ok.yml` doesn't run, the last status stays. After turning auto-merge off, check that `josh-ok` went back to pending.
- Older commits in this repository's history have a `publish.yml` that doesn't use the `release` environment. npm's trusted publisher requires the `release` environment (checked 2026-12-25), so those copies can't publish as long as that setting stays.
- A published GitHub release can be edited, or deleted and recreated. Recreating one reruns the publish job, and npm won't accept the same version twice.

## Checking the settings

`main-josh-ok` should be active. If `main-merge` is active too, only the admin bypass can merge, whatever `josh-ok` says.

```bash
gh api repos/technicalpickles/sb/rulesets --jq '.[] | "\(.name) \(.enforcement)"'
```

```bash
gh api repos/technicalpickles/sb/environments/release/deployment-branch-policies --jq '.branch_policies'
```

The ruleset is in [`.github/rulesets/main-josh-ok.json`](.github/rulesets/main-josh-ok.json). GitHub doesn't read that file, so after changing it, an admin has to apply it:

```bash
id=$(gh api repos/technicalpickles/sb/rulesets --jq '.[] | select(.name == "main-josh-ok") | .id')
gh api -X PUT "repos/technicalpickles/sb/rulesets/$id" --input .github/rulesets/main-josh-ok.json
```
