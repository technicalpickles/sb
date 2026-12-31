---
name: run-sb
description: Build and run the sb CLI (Second Brain / Obsidian vault manager) against a disposable vault, or drive individual commands directly. Use when asked to run sb, test it, smoke-test it, verify a change to a command, or exercise the note/vault/daily/inbox/mcp pipeline end to end.
---

sb is a Node CLI (Commander.js) that prints to stdout, plus a small HTTP MCP
server (`sb mcp`). Drive it with the smoke-test driver
(`.claude/skills/run-sb/driver.sh`), which runs the full pipeline against
disposable vaults, or call `node dist/index.js <command>` for a single
command. All paths below are relative to the repo root.

## Setup and build

Needs Node.js 20+. The driver also uses `jq` and `curl`.

```bash
npm install
npm run build
```

Rebuild after any source change: the driver, direct invocation and the CLI
tests all run compiled JS from `dist/`, not `src/`.

## Run (agent path)

```bash
.claude/skills/run-sb/driver.sh
```

It points `SB_CONFIG_PATH` at a config file in a `mktemp -d` scratch dir, so
your real second-brain config and vaults stay out of it. It then covers
`init`, `config`, `vault`, `note` (including a move between two vaults),
`inbox`, `daily`, `permissions`, `provenance`, `describe`, a `--dry-run`, and
the MCP server. Any failing step exits non-zero; success ends with
`OK: every step succeeded`. Pass a new or empty directory as `$1` to
choose where the scratch files go. The scratch dir is left behind, so remove it when you're done
inspecting.

For a single command under test, sandbox the config yourself:

```bash
SCRATCH=$(mktemp -d)
export SB_CONFIG_PATH="$SCRATCH/second-brain.md"
mkdir -p "$SCRATCH/vault"/{Areas/Productivity,Resources/Tools}
node dist/index.js init --name primary --path "$SCRATCH/vault" --scaffold
node dist/index.js note create --title "My insight" --content "Something worth remembering"
node dist/index.js inbox list
```

Exports don't carry over between separate shell calls. Run the block as one
script, or later commands will use the real config.

Most commands print JSON. `config show`, `config default`,
`config qmd-collection` and `daily path` print plain text. User-facing errors
print one line to stderr and exit 1.

## Run (human path)

```bash
npx sb --help
```

Run it from this repo, where it resolves to the local build. Anywhere else,
`npx sb` fetches Storybook's `sb` package; the published name is
`npx @techpickles/sb`. Without `SB_CONFIG_PATH`, it uses the real config at
`~/.claude/second-brain.md`.

## Test

```bash
npm test
```

Build first. Warnings on stderr such as "does not have .obsidian/ directory"
come from tests that exercise error paths.

## Gotchas

- **`SB_CONFIG_PATH` wins over `HOME`.** Overriding `HOME` alone doesn't
  sandbox a run if `SB_CONFIG_PATH` is already exported.
- **PARA folders aren't scaffolded.** `init --scaffold` only writes a vault
  `CLAUDE.md`. `note create` makes the inbox folder and `daily append` makes
  the daily note when they're missing, but `inbox list` exits 1 with "Inbox
  directory not found" until the folder exists, and `vault structure` only
  reports folders that are already there.
- **`init` refuses a vault name already in the config** (exit 1), so use a
  fresh config file per run.
- **`sb mcp` listens on all interfaces, port 8080, with no auth** by default.
  Pass `--listen 127.0.0.1:<port>` for local testing.
- **`hooks devlog-nudge` reads a JSON object with a `session_id` on stdin**
  and prints nothing without one. It stops after three nudges per session, so
  use a new id for each check.
