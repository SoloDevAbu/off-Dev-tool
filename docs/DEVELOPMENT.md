# Where to work

Read only the sections for affected domains. The rules in those sections apply whenever you touch the corresponding implementation, tests or packaging.

| Area | Start here |
|---|---|
| React shell | src/main.tsx → App.tsx, registry.ts (cheap eager metadata and lazy search), tools/*.tool.ts, components/, session.ts and platform.ts |
| Computation | src/engine/worker.ts and handler.ts, dedicated *.worker.ts, corresponding engine suites and tests/tools.spec.ts |
| Desktop | src-tauri/src/main.rs, storage.rs, license.rs, checksum.rs and crypto/, build.rs, capabilities/main.json and tauri.conf.json |
| Licensing | licensing.json, src/license.ts, backend/ and the licensing references below |
| Verification | README verification table, playwright.config.ts, scripts/native.mjs, perf/, scripts/verify-package.py and .github/workflows/{desktop,sign}.yml |

## Tool contracts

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

## Release invariants

- Keep the catalog ID equal to the filename stem. Rust builds its preference allowlist from those names. Maintain the legacy preference envelope. Never grant arbitrary store paths to a webview. Preserve atomic replacement and error injection tests.
- Only fixed diagnostic codes may cross IPC. Never attach exception messages, inputs, paths or stacks. Preserve release panic redaction and the 32 KiB cap.
- Run the lock checks in README.md. Regenerate the inventory when either lockfile changes. Review license terms and source links before committing the generated files. Check installed notices, architecture, checksums and the absence of smoke code.
- Keep signing manual and restricted to protected main with the release-signing environment. Require explicit human approval for distribution. Never pass secrets to pull requests. Follow the [fixture renewal](WORKFLOW.md#upgrade-fixtures) and [production hold](../RELEASE_CHECKLIST.md#automated-production-hold). Keep scripts/production-policy.json unconfigured until separate production authorization.

## Licensing

- Read LICENSING.md, PAYMENT_INTEGRATION.md, BACKEND_SETUP.md and PRODUCTION_CONFIGURATION.md. Keep trial and seat defaults in licensing.json. Keep backend code, databases and signing credentials outside the app. No live payments or provider selection without approval.
- The Rust gate authorizes each native operation from its action and algorithm. Add matching checks when introducing protected commands. Keep cancellation, recovery and explicit exports available. Do not grant network or general browser-opening permissions to the webview.
- Keep desktop trust profiles separate. No mock signer or private keys in the desktop build. Protect public configuration changes through code review. Use synthetic data in local portal tests. Reserve 127.0.0.1 port 47831 for tests. Never log keys, signed statements, payloads or IPC arguments.
- Run pnpm test:backend before the existing sequence. Use tests/license.spec.ts with the license_fixture child process, license::tests, the native trial smoke test and the release signing-profile checks. Preserve the lazy Home guard and offline verification timing test. Test existing-grant upgrades and mode separation.

## Validation and diagnostics

- Iterate on the matching Vitest file with `pnpm exec vitest run src/engine/text.test.tsx` or an equivalent filter. Refresh the production build and examples before focused Playwright cases. Shared shell edits need workspace, layout and dependent tool coverage. Rust changes need filtered locked Cargo tests, IPC and native smoke. Licensing and security need backend, authorization, rejection, known vectors and installed lifecycle checks. Workflow edits need actionlint, script tests, affected build paths and real CI. Widen for uncertain impact.
- For completion run `bash scripts/validate-cloud.sh` in Cloud. See README and PERFORMANCE for standalone commands. Keep ports, clipboard, dist, fixtures, Xvfb, probes and packaging sequential. Reuse a result only with identical source, host, configuration, dependencies and inputs. Keep independent CI. Check release gates separately. Use `SOAK_SECONDS=1800` for sustained benchmarks.
- Keep detailed synthetic-only logs temporarily under ignored test-results with restricted permissions. Use `set -euo pipefail` for Bash pipelines. Preserve the original status when capturing failures. Inspect summaries, warnings and narrow error context. Never dump credentials, real inputs, payloads or configuration. Classify product vs infrastructure failures, correct the cause and rerun affected checks before widening. Avoid blind retries and repeated successful output.
- Prefer one PR as the handoff. Record phase and milestone, branch and SHA, changed paths, decisions, completed checks with links, failures, remaining work and next action. Recheck against Git and run IDs after interruption. Save independent milestones, avoid parallel duplicate investigations and never depend on temporary files or handoff text as proof. Keep model and reasoning choices unchanged unless requested.
