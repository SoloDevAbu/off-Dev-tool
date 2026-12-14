# Development instructions

Use the existing checkout. Cloud tasks are isolated. Create a worktree only on explicit request. Keep the placeholder until the user approves feature development.

- Read README.md before starting services. In Codex Cloud run `source scripts/cloud-env.sh` from the repository root in each shell. Run `bash scripts/cloud-setup.sh` if dependencies are missing.
- Use pnpm and Cargo with the committed lockfiles. Keep UI code in src and native code in src-tauri. Keep shadcn/ui components local.
- Preserve offline operation. Bundle assets and avoid remote APIs, fonts, CDNs, analytics, telemetry and automatic update checks. Keep Tauri capabilities minimal.
- Run `pnpm test`, `pnpm test:rust`, `pnpm test:e2e` and the native smoke test sequentially. In Cloud use `bash scripts/cloud-native.sh pnpm test:native`. Keep native test hooks behind the native-smoke feature and exclude it from release builds.
- For packaging changes inspect both Desktop jobs and their artifacts using the README commands. Report any unverified platforms and retain failure traces. Keep generated builds, screenshots and credentials out of Git.
