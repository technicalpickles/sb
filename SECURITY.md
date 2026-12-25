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
| Update `main` | Repository admins | `main-merge` ruleset |
| Create, move or delete a `v*` tag | Repository admins | `release-tags` ruleset |
| Run the publish job | Only from a `v*` tag | `release` environment |
| Merge | Needs `test (20)`, `test (22)` and `lint` | Branch protection |

Publishing uses npm trusted publishing (OIDC), so there's no npm token stored here. The one secret is `RELEASE_PLEASE_TOKEN`, a personal access token that only `release-please.yml` uses.

## Releasing

Merging the release-please PR cuts the release. Before you merge it:

1. Check that the title's version matches `package.json` in the diff. release-please takes the tag from the title.
2. Check the files. It should touch only `package.json`, `package-lock.json`, `CHANGELOG.md` and `.release-please-manifest.json`, and in the package files only the version.

Every merge into `main` goes through the admin bypass, release or not. On the web, tick the bypass box. From the command line:

```bash
gh pr merge <number> --squash --admin --match-head-commit <sha you reviewed>
```

Automerge (including Renovate's) shouldn't get past `main-merge`.

## Known gaps

- Anything with write access can push to an open PR branch, including the release PR. Look at what you're merging.
- Older commits in this repository's history have a `publish.yml` that doesn't use the `release` environment. Requiring the `release` environment in npm's trusted publisher settings closes this. **Not yet confirmed.**
- A published GitHub release can be edited, or deleted and recreated. Recreating one reruns the publish job, and npm won't accept the same version twice.

## Checking the settings

```bash
gh api repos/technicalpickles/sb/rulesets --jq '.[] | "\(.name) \(.enforcement)"'
```

```bash
gh api repos/technicalpickles/sb/environments/release/deployment-branch-policies --jq '.branch_policies'
```
