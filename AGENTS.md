# Development

Use the existing checkout, worktrees only by request. In each Cloud shell source `scripts/cloud-env.sh` at repo root. For missing or changed dependencies run `bash scripts/cloud-setup.sh`. Use pinned pnpm, frozen and locked installs, local shadcn/ui and Cargo's existing profiles. Reuse compatible installs and builds. Assume no state survives an isolated task.

Start with status, branch, HEAD, diff and relevant PR evidence. Search tracked paths and read affected sections once. Skip generated output, dependencies and unrelated history. Follow applicable [domain rules and map](docs/DEVELOPMENT.md) for tools, security, licensing and release work. Use the [README](README.md) command reference. Preserve product scope, architecture and roadmap. No unrequested features, live payments, deployment, merge or publication.

- Keep IDs equal to src/tools/*.tool.ts filename stems. Reuse registry, shortcuts, workspace, editors, workers and platform adapters. Test discovery, validation and output.
- Bundle runtime assets locally. No telemetry, external APIs, CDNs or automatic updates. Keep private inputs in memory only. Persist allowlisted preferences, tool IDs and separate public activation state only. Restrict IPC and permissions to necessary main-window operations. Never log sensitive data. Use synthetic fixtures only.
- Follow SECURITY.md, [PERFORMANCE.md](PERFORMANCE.md) and perf/budgets.json. Keep heavy work bounded, cancellable and off the UI thread. Load implementations lazily. Mount only the active workspace, preserve edits and non-repeatable results and release resources on navigation. No inactive polling. Protect idle, hidden and minimized resource use. Add performance coverage for features. Never loosen gates or reset baselines to pass.
- Review maintenance, security, performance, commercial licensing and redistribution before adding mature dependencies. Maintain notices, SBOM, versions and changelog. Read PRODUCTION_READINESS.md and RELEASE_CHECKLIST.md before packaging changes. Keep development and production trust separate. No secrets in PRs or smoke probes in production.

## Validation and handoff

During iteration target affected modules and expand for uncertainty. Follow [validation and diagnostics](docs/DEVELOPMENT.md#validation-and-diagnostics). For completion run the full sequential suite including backend, frontend, Rust, Clippy, offline browser, native smoke and performance checks. Inspect light, dark and compact screenshots. Retain independent Windows x64 and Apple Silicon CI, installer download, lifecycle, upgrade and sustained coverage. Inspect both jobs and artifacts. No paid infrastructure. Preserve private-repository readiness. Revisit workflow costs on regressions or material changes.

Work on a dedicated branch. Record milestones and resume from verified commits and PR evidence. Include scope, decisions, validation by commit, performance host, baseline, results, missed targets, gaps and next action in the PR. Report failures and unverified work. Keep credentials, builds, screenshots and logs out of Git.
