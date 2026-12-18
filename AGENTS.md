# Development instructions

Use the existing checkout. Cloud tasks are isolated. Create a worktree only on explicit request. V1.6.0 covers 41 tools, the text workspace and offline licensing. Keep billing development-only pending approval. Do not deploy, charge users or add utilities. Read PRODUCTION_READINESS.md and RELEASE_CHECKLIST.md before changing packaging. Do not merge or publish without explicit authorization.

- Read README.md for commands. In Codex Cloud run `source scripts/cloud-env.sh` from the repository root in every shell. Run `bash scripts/cloud-setup.sh` for missing dependencies.
- Use pnpm and Cargo with the committed lockfiles. Review license, maintenance and advisories before adding dependencies. Keep shadcn/ui components local.
- Register tools as default exports in src/tools/*.tool.ts. Keep IDs stable and test discovery, validation and expected output. Reuse the shared workspace, registry, shortcuts and platform adapters.
- Keep editor sessions in memory. Persist only explicitly defined preferences, tool IDs and separate public activation state. Keep runtime assets local and avoid telemetry, remote APIs, CDNs and automatic updates. Limit Tauri permissions to the main window and required commands.
- Run `pnpm test`, `pnpm test:rust`, `pnpm test:e2e` and the native smoke check sequentially. In Cloud use `bash scripts/cloud-native.sh pnpm test:native`. Keep smoke hooks behind native-smoke with the separate smoke configuration.
- Inspect production screenshots in dark and light modes and at compact sizes. Inspect both Desktop jobs and verified artifacts using the README commands. Report unverified platforms. Keep generated builds, screenshots and credentials out of Git.

- Keep CPU-heavy work in src/engine/worker.ts. Cancel stale operations, preserve exact JSON number tokens and keep validation messages independent of sensitive input. Treat decoded JWTs as untrusted.
- Test valid, invalid, empty, large and Unicode cases in src/engine/tools.test.tsx. Exercise the production UI offline in tests/tools.spec.ts and the native samples in src-tauri/src/smoke.js.
- Keep package.json, src-tauri/Cargo.toml, Cargo.lock and tauri.conf.json versions aligned. Update CHANGELOG.md and THIRD_PARTY_NOTICES.txt when applicable. Ensure the latter is included in installer resources.

- Use Web Crypto for password and token randomness and HMAC, RustCrypto for desktop file checksums, and maintained libraries for other cryptographic primitives. Never log or persist secrets. Keep the native file picker inside the Rust command and stream bounded chunks.
- Keep mock data and password analysis in their dedicated bundled workers. Update local dictionary notices and source attributions with dependency changes. Use only synthetic samples in CI.
- Test security vectors, rejection cases and Unicode in src/engine/utilities.test.tsx. Check browser and native samples for all 41 tools. Download the checks artifacts to review the captured PNGs.

- Route code formatting and data conversion through the local code and data workers. Keep plugin imports static for offline use. Add tests in src/engine/formatters.test.tsx and tests/tools.spec.ts. Maintain the native export filename allowlist when adding new extensions.
- Preserve JSON numeric tokens before conversion. Reject ambiguous or unsupported mappings and explain lossy ones. Keep DTDs and custom XML entities disabled. Render encoded or decoded data only as text. Keep CSV formula warnings visible without rewriting user data.

- Maintain the deadlines for text.worker.ts and schema.worker.ts. Keep Ajv compilation isolated from the webview and do not enable schema network loaders. Keep JSONPath limited to the RFC interpreter.
- Disable raw HTML and remote resources in Markdown. Sanitize preview and exported HTML with the same DOMPurify allowlist. Test worker timeouts and recovery, Unicode offsets, local schema imports and unsafe content in the browser.
- Cover the text engines in src/engine/text.test.tsx and update the native sample verification when adding new tools.

- Keep the short-form panels lazy. Use the shared workspace for clipboard, file, panel and worker lifecycles. Test the time, cron and color workers in src/engine/readings.test.tsx. Update the catalog checks in perf/browser.mjs, perf/native.py and tests/layout.spec.ts together with native smoke samples.
- Keep nanoseconds as BigInt through conversion. Test DST gaps and both occurrences of repeated hours with explicit IANA zones. Share the cron grammar, session and deadline across both views. Do not create scheduled jobs.
- Keep previews restricted to validated colors. Composite both layers for contrast and compare unrounded ratios. Keep the clock local to its mounted view and stop on blur, pause and visibility changes. Exercise repeated navigation and cleanup offline.

## Security tools

- Read SECURITY.md before changing cryptographic code. Keep operations behind typed, bounded Rust commands. Validate all imported costs before allocation. Use maintained crates, operating system randomness and strict library verification. Preserve published formats and independent fixtures.
- Keep the lazy CryptoWorkspace outside session state. Clear fields on exit. Keep key exports explicit, confirmed and exclusive. Preserve the file picker boundary, authenticated final frame checks, cancellation and no-clobber writes.
- Run Rust vectors in src-tauri/src/crypto and checksum.rs, the synthetic Playwright pipe tests and native IPC smoke tests. Never log secret inputs or use real keys in tests, traces or screenshots. Keep the example adapter out of distribution builds.

## Performance acceptance for every phase and refactor

- Follow [PERFORMANCE.md](PERFORMANCE.md). Include performance evidence in every pull request. Report the host, baseline, measurements, meaningful changes, missed targets and gaps. Keep budgets under review. Never relax them or update baselines simply to pass a test.
- Keep discovery metadata cheap. Load tool implementations, grammars and large dependencies only when needed. Keep only the active workspace mounted. Tear down listeners, timers, editors, workers and native tasks on navigation or supersession.
- Keep heavy work off the UI thread. Debounce live edits, reject stale messages, support cancellation, stream files where possible and enforce input, output, runtime and preview bounds. Preserve unsaved edits and non-repeatable results.
- Avoid unnecessary CPU, memory, disk and battery use, especially while idle, hidden or minimized. No background polling for inactive tools. Keep private inputs in session memory and bundle all runtime assets locally.
- Review cost, maintenance, security, commercial use and redistribution terms before adding any dependency. Maintain notices. Use synthetic benchmark data and keep test probes out of production builds. Only bounded error categories may be logged locally.
- Every new feature needs relevant automated performance coverage. Run existing regression tests and performance checks, including the native tree on target platforms. Investigate failures and document unavailable measurements. Keep sustained testing enabled.


## Release invariants

- Keep the catalog ID equal to the filename stem. Rust builds its preference allowlist from those names. Maintain the legacy preference envelope. Never grant arbitrary store paths to a webview. Preserve atomic replacement and error injection tests.
- Only fixed diagnostic codes may cross IPC. Never attach exception messages, inputs, paths or stacks. Preserve release panic redaction and the 32 KiB cap.
- Run the lock checks in README.md. Regenerate the inventory when either lockfile changes. Review license terms and source links before committing the generated files. Check installed notices, architecture, checksums and the absence of smoke code.
- Keep signing manual and restricted to protected main with the release-signing environment. Require explicit human approval for distribution. Never pass secrets to pull requests. Replace the digest-pinned upgrade fixture with a trusted reviewed installer before expiry.

## Licensing

- Read LICENSING.md, PAYMENT_INTEGRATION.md, BACKEND_SETUP.md and PRODUCTION_CONFIGURATION.md. Keep trial and seat defaults in licensing.json. Keep backend code, databases and signing credentials outside the app. No live payments or provider selection without approval.
- The Rust gate authorizes each native operation from its action and algorithm. Add matching checks when introducing protected commands. Keep cancellation, recovery and explicit exports available. Do not grant network or general browser-opening permissions to the webview.
- Keep desktop trust profiles separate. No mock signer or private keys in the desktop build. Protect public configuration changes through code review. Use synthetic data in local portal tests. Reserve 127.0.0.1 port 47831 for tests. Never log keys, signed statements, payloads or IPC arguments.
- Run pnpm test:backend before the existing sequence. Use tests/license.spec.ts with the license_fixture child process, license::tests, the native trial smoke test and the release signing-profile checks. Preserve the lazy Home guard and offline verification timing test. Test existing-grant upgrades and mode separation.
