# Development instructions

Use the existing checkout. Cloud tasks are isolated. Create a worktree only on explicit request. Phase 1 covers the application foundation. Keep upcoming utilities disabled until the user approves implementation.

- Read README.md for commands. In Codex Cloud run `source scripts/cloud-env.sh` from the repository root in every shell. Run `bash scripts/cloud-setup.sh` for missing dependencies.
- Use pnpm and Cargo with the committed lockfiles. Review license, maintenance and advisories before adding dependencies. Keep shadcn/ui components local.
- Register tools as default exports in src/tools/*.tool.ts. Keep IDs stable and test discovery, validation and expected output. Reuse the shared workspace, registry, shortcuts and platform adapters.
- Keep editor sessions in memory. Persist only explicitly defined preferences and tool IDs. Keep runtime assets local and avoid telemetry, remote APIs, CDNs and automatic updates. Limit Tauri permissions to the main window and required commands.
- Run `pnpm test`, `pnpm test:rust`, `pnpm test:e2e` and the native smoke check sequentially. In Cloud use `bash scripts/cloud-native.sh pnpm test:native`. Keep smoke hooks behind native-smoke with the separate smoke configuration.
- Inspect production screenshots in dark and light modes and at compact sizes. Inspect both Desktop jobs and verified artifacts using the README commands. Report unverified platforms. Keep generated builds, screenshots and credentials out of Git.
