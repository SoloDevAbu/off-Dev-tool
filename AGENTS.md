# Development instructions

Use the existing checkout. Cloud tasks are isolated. Create a worktree only on explicit request. V1.0 covers the six essential tools and text workspace. Keep Phase 3 disabled until approved. Do not merge or publish without explicit authorization.

- Read README.md for commands. In Codex Cloud run `source scripts/cloud-env.sh` from the repository root in every shell. Run `bash scripts/cloud-setup.sh` for missing dependencies.
- Use pnpm and Cargo with the committed lockfiles. Review license, maintenance and advisories before adding dependencies. Keep shadcn/ui components local.
- Register tools as default exports in src/tools/*.tool.ts. Keep IDs stable and test discovery, validation and expected output. Reuse the shared workspace, registry, shortcuts and platform adapters.
- Keep editor sessions in memory. Persist only explicitly defined preferences and tool IDs. Keep runtime assets local and avoid telemetry, remote APIs, CDNs and automatic updates. Limit Tauri permissions to the main window and required commands.
- Run `pnpm test`, `pnpm test:rust`, `pnpm test:e2e` and the native smoke check sequentially. In Cloud use `bash scripts/cloud-native.sh pnpm test:native`. Keep smoke hooks behind native-smoke with the separate smoke configuration.
- Inspect production screenshots in dark and light modes and at compact sizes. Inspect both Desktop jobs and verified artifacts using the README commands. Report unverified platforms. Keep generated builds, screenshots and credentials out of Git.

- Keep CPU-heavy work in src/engine/worker.ts. Cancel stale operations, preserve exact JSON number tokens and keep validation messages independent of sensitive input. Treat decoded JWTs as untrusted.
- Test valid, invalid, empty, large and Unicode cases in src/engine/tools.test.tsx. Exercise the production UI offline in tests/tools.spec.ts and the native samples in src-tauri/src/smoke.js.
- Keep package.json, src-tauri/Cargo.toml, Cargo.lock and tauri.conf.json versions aligned. Update CHANGELOG.md and THIRD_PARTY_NOTICES.txt when applicable. Ensure the latter is included in installer resources.
