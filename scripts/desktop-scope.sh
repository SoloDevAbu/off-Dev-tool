#!/usr/bin/env bash
# Only a verified PR merge tree can take the docs path. No event-level path
# filter, so both matrix check names always resolve, including on docs PRs.
set -euo pipefail
full() { echo full; exit 0; }
[[ ${GITHUB_EVENT_NAME:-} == pull_request && ${PR_BASE:-} =~ ^[0-9a-f]{40}$ ]] || full
parent=$(git rev-parse --verify HEAD^1) || full
[[ "$parent" == "$PR_BASE" ]] || full
files=$(git diff --no-renames --name-only "$PR_BASE" HEAD --) || full
[[ -n "$files" ]] || full
while IFS= read -r path; do
  case "$path" in
    AGENTS.md|README.md|CHANGELOG.md|docs/DEVELOPMENT.md|docs/WORKFLOW.md) ;;
    *) full ;;
  esac
done <<< "$files"
git diff --check "$PR_BASE" HEAD -- >&2
echo docs
