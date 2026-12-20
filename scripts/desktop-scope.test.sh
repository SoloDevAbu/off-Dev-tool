#!/usr/bin/env bash
set -euo pipefail
script=$PWD/scripts/desktop-scope.sh
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
cd "$root"
git init -q
git config user.name Test
git config user.email test@example.invalid
git commit --allow-empty -qm base
export PR_BASE GITHUB_EVENT_NAME=pull_request
PR_BASE=$(git rev-parse HEAD)
echo example > README.md
git add README.md
git commit -qm docs
[[ $(bash "$script") == docs ]]
for event in push schedule workflow_dispatch; do
  [[ $(GITHUB_EVENT_NAME=$event bash "$script") == full ]]
done
[[ $(PR_BASE=unknown bash "$script") == full ]]
for path in src/app.ts src-tauri/build.rs pnpm-lock.yaml .github/workflows/desktop.yml scripts/test.sh THIRD_PARTY_NOTICES.md docs/new.md; do
  mkdir -p "$(dirname "$path")"
  echo change >> "$path"
  git add "$path"
  git commit -qm mixed
  [[ $(bash "$script") == full ]]
  PR_BASE=$(git rev-parse HEAD)
  echo new >> README.md
  git add README.md
done
git mv THIRD_PARTY_NOTICES.md CHANGELOG.md
git commit -qm rename
[[ $(bash "$script") == full ]]
echo 'Desktop scope tests passed'
