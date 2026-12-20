#!/usr/bin/env bash
# Run from the provisioned checkout. Each invocation owns a new proof and log directory.
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/cloud-env.sh
umask 077
mkdir -p test-results
logs=$(mktemp -d "$PWD/test-results/cloud.XXXXXXXX")
export TOOLBOX_FRONTEND_PROOF="$logs/frontend"
echo "Validation logs: $logs"
step() {
  local name=$1 start=$SECONDS status
  shift
  if "$@" > "$logs/$name.log" 2>&1; then
    printf '%s passed (%ds)\n' "$name" "$((SECONDS-start))"
    grep -Ei 'warn(ing)?|tests? passed|test result:|[0-9]+ passed|^ℹ pass |^# pass |Native interface check passed' "$logs/$name.log" || [[ $? == 1 ]]
  else
    status=$?
    echo "$name failed ($status). See $logs/$name.log" >&2
    tail -n 35 "$logs/$name.log" >&2
    exit "$status"
  fi
}
manifest=src-tauri/Cargo.toml
step inventory node scripts/check-npm.mjs
step reuse node --test scripts/frontend.test.mjs
step scope bash scripts/desktop-scope.test.sh
step licensing node scripts/check-license.mjs development
step backend pnpm test:backend
step frontend pnpm test
step rust pnpm test:rust
step clippy cargo clippy --manifest-path "$manifest" --locked --all-targets --features native-smoke -- -D warnings
step policy python3 -B -m unittest discover -s perf
step build node scripts/frontend.mjs build
step browser pnpm test:browser
step browser-perf pnpm perf:browser
smoke=(pnpm tauri build --ci --no-bundle --features native-smoke --config src-tauri/smoke.conf.json --config scripts/checked-frontend.json)
step debug "${smoke[@]}" --debug
step native bash scripts/cloud-native.sh node scripts/native.mjs
step release "${smoke[@]}"
step native-perf bash scripts/cloud-native.sh python3 perf/native.py
step budgets python3 perf/check.py
step production pnpm tauri build --ci --no-bundle --config scripts/checked-frontend.json
step offline-license cargo test --release --locked --manifest-path "$manifest" license::tests::key_rotation_and_offline_verification_budget -- --nocapture
