#!/usr/bin/env bash
# Drives the sb CLI end-to-end against disposable vaults and a disposable
# config file, so it never touches the real ~/.claude/second-brain.md.
#
# Usage:
#   .claude/skills/run-sb/driver.sh              # fresh scratch dir each run
#   .claude/skills/run-sb/driver.sh /path/to/dir # use a new or empty dir
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
SB="$REPO_ROOT/dist/index.js"

if [ ! -f "$SB" ]; then
  echo "dist/index.js missing — run 'npm run build' in $REPO_ROOT first" >&2
  exit 1
fi

SCRATCH="${1:-$(mktemp -d)}"
VAULT="$SCRATCH/vault"
ARCHIVE="$SCRATCH/archive"
# Wins over $HOME, so set it even if the caller already exported one.
export SB_CONFIG_PATH="$SCRATCH/second-brain.md"

echo "scratch dir: $SCRATCH"
if [ -e "$SB_CONFIG_PATH" ]; then
  echo "$SCRATCH was used by an earlier run; pass a new or empty directory" >&2
  exit 1
fi
mkdir -p "$VAULT"/Areas/Productivity "$VAULT"/Resources/Tools "$ARCHIVE"

run() { echo "+ sb $*"; node "$SB" "$@"; echo; }

# sb discovers Areas/ and Resources/ but never creates them. It does create
# Inbox/ and the daily note when a command needs them.
run init --name primary --path "$VAULT" --scaffold
run init --name archive --path "$ARCHIVE"
run config show
run vault info
run vault structure

NOTE_PATH=$(node "$SB" note create --title "Redis guide" --content "Notes about redis pooling" | jq -r .filename)
echo "created: Inbox/$NOTE_PATH"
run inbox list

run note context --note "Inbox/$NOTE_PATH"
run note move --from "Inbox/$NOTE_PATH" --to "Resources/Tools/"
run note read --note "Resources/Tools/$NOTE_PATH"

run daily path
run daily append --section "## Links" --content "- [[Redis guide]]"

run note move --to-vault archive "Resources/Tools/$NOTE_PATH"
run note list --vault archive

run permissions
run provenance
run describe --command note

echo "--- dry-run (no writes) ---"
run note create --title "Dry run test" --content "should not be written" --dry-run

echo "--- mcp server ---"
PORT=$((20000 + RANDOM % 20000))
node "$SB" mcp --listen "127.0.0.1:$PORT" &
MCP_PID=$!
trap 'kill "$MCP_PID" 2>/dev/null || true' EXIT
curl -fsS --retry 20 --retry-delay 1 --retry-connrefused "http://127.0.0.1:$PORT/healthz"
echo
curl -fsS "http://127.0.0.1:$PORT/mcp" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' \
  | sed -n 's/^data: //p' | jq -c '[.result.tools[].name]'

echo "OK: every step succeeded"
echo "scratch dir left at: $SCRATCH (rm -rf it when done)"
