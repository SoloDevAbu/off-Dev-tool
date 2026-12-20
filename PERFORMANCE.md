# Performance acceptance

Keep the desktop responsive while preserving local-only processing, exact results and unsaved work. Every change needs cost and regression evidence. This applies to refactors and new tools.

## Reproduce

From the project root use the environment in README.md, a frozen pnpm install and locked Rust dependencies. In Cloud source `scripts/cloud-env.sh`. Install Clippy with `rustup component add clippy`. The process sampler uses Python 3.12 and psutil 7.2.2 (BSD, test-only). Install it in your test environment with `python -m pip install psutil==7.2.2`.

For the combined Cloud sequence use `bash scripts/validate-cloud.sh`. For standalone checks run sequentially. Vite recreates dist and Tauri embeds its contents.

```sh
pnpm test:backend
pnpm test
pnpm test:rust
cargo clippy --manifest-path src-tauri/Cargo.toml --locked --all-targets --features native-smoke -- -D warnings
pnpm test:e2e
pnpm perf:browser
pnpm test:native
pnpm tauri build --ci --features native-smoke --config src-tauri/smoke.conf.json --no-bundle
python perf/native.py
python -B -m unittest discover -s perf
python perf/check.py
```

In Cloud prefix the native smoke command and the Python native probe with `bash scripts/cloud-native.sh`. Use `python3` on hosts where needed. Keep the native test window visible, unobstructed and on an isolated desktop. Xvfb without a window manager cannot measure a true minimized state. The separate smoke identifier avoids touching the production preference store. Never distribute a build with native-smoke enabled. Build normal packages as described in README.md.

Set `SOAK_SECONDS=1800` for each benchmark for the long run. The browser repeatedly visits every tool, loads samples and imports a file each cycle. The last native launch repeatedly runs every sample and returns Home while the sampler tracks CPU and RSS. Use only synthetic data. Results in `test-results/performance/` contain timing, size and resource counts. The suite does not record user inputs.

## What is measured

- The desktop probe uses release optimization and a test-only command. It measures process launch to the Home tiles and a rendering opportunity including IPC. First launch is a cold-start proxy. Hosted machines do not allow reliable disk-cache clearing. The warm statistic is the median of three subsequent launches. Native input, search and navigation use synthetic events until a rendering opportunity and a visible DOM change. For each launch compare first visits and repeat visits to every workspace. Sample execution is timed separately in the browser. These measurements exclude hardware input and display latency.
- CPU is summed user and system time as a percentage of one logical core over four-second intervals. Keep the initial sample starting 1.5 seconds after Home for comparison with the v1.3 baseline. Use the second window starting about 10 seconds after Home for the idle budget. RAM is summed resident memory in MiB over the application and descendants including the webview. Shared pages can count more than once. On macOS the sampler includes newly appearing WebKit XPC services. Reused or inaccessible helpers can be missed and unrelated new helpers can affect attribution. Inspect the process names. A missing measurement is not zero.
- The browser benchmark serves only local production assets from disk through Playwright interception with the network offline. Home bytes are the unique assets loaded on Home. Total bytes include deferred assets. Home timings include test routing and frame scheduling. Browser heap is the renderer's JS heap after explicit collection, distinct from native RSS. The scroll test counts 60 requested frames. Refresh rate, rendering mode and CI load affect results.
- A synthetic 1 MiB text file is processed, and 10, 50 and 100 MiB text files must be rejected. Hashing must accept all four sizes, with SHA-256 checked against Node crypto. Timings begin after constructing each file. The recorded maximum frame gap samples browser responsiveness. Browser hashes use the streaming fallback. Native Rust uses a separate 256 KiB stream with cancellation between reads.
- The installer byte count refers to the uncompressed installer file. The Windows NSIS package carries the offline WebView2 installer. The release smoke executable has extra instrumentation. The ordinary installer is built separately, downloaded, byte-compared and verified with an executable header check or hdiutil.

## Phase 5.1 audit

The comparison reference is the merged v1.3.0 application at 9fd72e9. Commits d43fb74 and c8b2f1b add baseline probes without changing the production tool implementations. [Baseline workflow](https://github.com/SoloDevAbu/off-Dev-tool/actions/runs/49842707165) and [PR measurements](https://github.com/SoloDevAbu/off-Dev-tool/pull/7) keep host-specific observations separate from budgets.

| Production browser assets in Linux Cloud | Before | After |
| --- | ---: | ---: |
| Home, bytes | 5,684,504 | 416,466 |
| Total dist, bytes | 5,858,007 | 5,678,327 |
| Collected JS heap on Home, bytes | 4,992,652 | 3,153,520 |
| Median of five browser Home loads, ms | 609 | 193 |
| 100 MiB SHA-256 end-to-end, ms | 1,365 | 1,880 |

These are consecutive local runs without a concurrent build. The single file timing includes the debounce and observation delay and was slower. All four digest fixtures matched, with the 100 MiB run recording a 17 ms maximum sampled frame gap in both builds. Repeat before drawing throughput conclusions.

A temporary build with 71 extra synthetic metadata entries across seven additional categories increased the 29-tile catalog to 100 tiles. In the same headless browser the Home payload went from 416,466 to 441,782 bytes, collected JS heap from 3.15 to 3.56 MB, and median Home load across seven visits from 143 to 175 ms. The longest of ten search and clear events was 27 ms for either catalog. Neither started a worker on Home. This measures discovery, rendering and search, not the cost of future tool code. The fixtures are excluded from the application.

The first optimized 30-minute Chromium run completed 474 all-tool cycles and 474 repeat file imports in 1,800.8 seconds. At the first sample after five minutes and the last sample, collected JS heap was 9,930,372 and 10,295,160 bytes, with 944 DOM nodes, 244 listeners and zero workers at both snapshots. No external requests were observed. The long run preceded the final table, native export and keyboard-paste refinements. Repeat it on significant changes. One run cannot exclude leaks on other hosts.

| Area | Finding and change |
| --- | --- |
| Startup and shell | Inline workers made the entry script 5.06 MB. Load a shared workspace route on demand, keep metadata cheap, defer the search index and use a map for lookup. Memoize navigation and line counts, use a stable shortcut subscription and respect reduced motion. Home cards and metadata still scale with the catalog. Repeat the synthetic catalog check when discovery or Home changes. |
| JSON Formatter and Compare, Base64, URL, JWT, UUID | Keep parsing and generation in a worker. Transfer decoded buffers, reject large text before editing, page generated values and replace JWT polling with an expiry deadline. |
| Password, random strings, ULID, QR, HMAC and hashes | Keep generators and cryptography off the render thread. Stream files and stop obsolete work. Export raw bytes through the existing allowlisted native dialog. No arbitrary paths. |
| Mock data and password strength | Load Faker and password dictionaries only in their own workers. Page tables and retain original generated records for format changes. |
| JS/TS, HTML/CSS, SQL and XML | Separate the SQL worker from Prettier, load grammars by language, and keep XML validation and formatting in the data worker. JS and style formatting still share locally bundled plugins. |
| JSON to/from YAML, CSV and XML, HTML entities | Keep parsers off the UI thread. Bound tabular previews to 25 mounted rows per page and 100 data rows in total. |
| Regex, text comparison, cases, line operations, JSONPath, schema and Markdown | Separate Markdown highlighting from the text worker and load sanitization on demand. Keep schema compilation isolated. Enforce deadlines and reject stale replies. |
| Memory, IPC and disk | Destroy editors on unmount and workers on completion, cancellation or navigation. Coalesce preference writes in the native store. Keep an approximate four-million-unit budget for recoverable results, evicting least recently used results first. Unsaved drafts, manually retained outputs and non-repeatable generations are exempt. Reset releases session references. This is not a whole-process memory cap. |

Most worker computations have a 15-second limit, text tools five seconds and regex 1.2 seconds. File streams are cancellable without a fixed time limit. Worker text output is capped at 16,777,216 UTF-16 units before transfer. See README.md for narrower tool limits. Avoid background polling, unbounded queues or loading implementations in registry modules.

The dependency review checked 164 production frontend packages and 261 Rust runtime packages across both target trees against bundled notices. The two frontend packages with multiple versions, entities and argparse, are transitive. Forcing incompatible parser versions is unwarranted. Keep the unmodified MPL component source links and license texts. No application dependency was added for this audit. The frozen install, pnpm audit and the locked RustSec comparison at advisory-db e6a4960 found no affected versions in the checked ranges. Repeat the review on upgrades.

## Regression policy

The Desktop workflow runs short checks on code pull requests and all main pushes. See [workflow scope](docs/WORKFLOW.md) for the narrow prose-only PR exception. Weekly and manual runs add 30 minutes each for Chromium and native usage on both target hosts. Download `performance-TARGET` for raw JSON, `checks-TARGET` for screenshots and logs, and `installer-TARGET` for the installer. The standard Apple Silicon job uses macOS 15. Reruns use the macOS 26 pool to recover from runner acquisition failures. The Rust host assertion requires ARM64 on both images. Compare timings only within a runner image. PR reports must include the exact commit, comparison baseline, OS and architecture, before/after results, limitations, security and licensing changes, and links to the evidence.

| Metric | Initial engineering target |
| --- | --- |
| First / warm startup | under 1,500 / 750 ms |
| Idle / minimized CPU | below 1% / near zero (0.5% observation threshold) |
| Idle process tree | under 150 MiB where achievable |
| Loaded switch / search / typing | under 100 / 50 / 50 ms |
| Scrolling | 60 FPS where supported |
| External requests and workers left on Home | zero |

- Hard checks cover unexpected network activity, incorrect hashes, uncleared workers, structural growth during the browser soak, and reviewed byte budgets. Home has a 480,000-byte ceiling and dist has a 6,250,000-byte ceiling. Windows x64 and Apple Silicon installer budgets are 330,000,000 and 6,500,000 bytes respectively.
- For sustained browser runs, skip the first five minutes. Fail if all three final samples exceed the highest of the first three settled samples by over 8 MiB of collected heap, 500 nodes or 50 listeners. Flag persistent native RSS growth over 64 MiB for inspection.
- Native timings and resource use initially warn per platform. Compare medians and tails across at least five independent successful runs on the same runner image and architecture. Establish host-specific limits from those measurements, explain target misses and obtain review before enabling each host's stable flag in perf/budgets.json. Once stable, three separate launches and the aggregate median must exceed a limit by over 35% to block CI. An isolated first launch remains advisory. Never auto-update budgets or discard slow runs. Preserve artifacts when investigating a regression.

## Phase 6 · Date, time and color

Compare against the merged Phase 5.1 code at 6e6bcc2 and [the matching Desktop run](https://github.com/SoloDevAbu/off-Dev-tool/actions/runs/49851950649). The permanent checks keep the same limits. See the Phase 6 pull request for platform results, installers and the sustained tests.

- The production browser check requires the seven new titles and at least 36 tool tiles. It checks that no instrument panel chunk or worker starts on Home, times each sample, cycles through the catalog and checks worker cleanup. The native release probe requires 36 switches. The smoke build loads and checks each sample in the system webview.
- Single-line input uses the shared workspace and native clipboard and file adapters. Time and cron edits debounce for 230 ms. Colors use 75 ms and retain the previous preview while the next result is pending. The picker directly updates HEX swatches. Workers and pending timers are torn down on edit, navigation and document hiding. The live clock is the only repeating timer in the new tools. Pause, blur, document hiding and unmount stop it.
- Luxon and Intl work is limited to one instant and up to 13 unique zones per worker. The system zone list is cached once, with eight search suggestions shown at a time. The per-job date and offset caches die with the worker. Cron input is limited to 256 units, five upcoming dates and a 1.8 second deadline. Palette generation is capped at 16 colors. Contrast suggestions test at most 100 candidate colors per target.
- The test suite covers inactive clock cleanup, cancellation during repeated navigation, stalled cron recovery and rapid palette size changes. Preserve these checks when changing panel lifecycle behavior.

### Dependency review

The new runtime packages are Luxon 3.7.2, Croner 11.1.0, cronstrue 3.69.0 and Culori 4.0.2. Each is MIT licensed, with no new runtime transitive dependencies. The Luxon and Culori typings are development only. The registry lists no deprecations. Croner and cronstrue published updates in December 2026. Luxon and Culori last published the selected stable versions in 2025. Review maintenance again before upgrades. Bundled notices include the grants for commercial use and redistribution and the copyright notices.

The locked production tree contains 168 frontend packages and 261 Rust packages across the two target trees. The npm bulk advisory check, pnpm audit and a locked-version comparison against RustSec advisory-db 6ec1da0 found no matches in checked vulnerability ranges. This is a point-in-time check.

## Phase 7 · Cryptography and security

Compare to the merged Phase 6 tree at a26c999. The [Phase 6 PR run](https://github.com/SoloDevAbu/off-Dev-tool/actions/runs/49856470414) recorded these baselines. Use the same runner images where possible. Keep actual post-change results in the PR with the exact tested SHA and downloadable JSON.

| Host | First / warm ms | Idle / minimized CPU % | Idle MiB | Switch / search / type ms | Installer bytes |
| --- | --- | --- | --- | --- | --- |
| Windows 2022 x64 | 588 / 563 | 0 / 0 | 287.85 | 16 / 16 / 15 | 303,726,504 |
| macOS 15 ARM64 | 3084 / 2321 | 0.045 / 0.03 | 157.2 | 18 / 17.5 / 17 | 5,269,409 |

- Browser and native probes require at least 41 tools. Home must defer CryptoWorkspace. Browser samples time form presentation for the five desktop panels. The Playwright suite separately drives the Rust example over a pipe. The isolated native smoke app exercises the five operations through real IPC and checks a full BLAKE3 digest. The long native probe repeats sample operations including both password-based ciphers and both Argon2id panels.
- The browser probe includes a 10 MiB BLAKE3 file fixture, independently checked through the native streaming path in Rust tests. Retain frame gap observations and the original SHA-256 tests. Use the same CPU and memory budgets as previous phases.
- One blocking worker permit covers password operations, derivation, authenticated files and signatures. Cancelled tasks retain their permit until the primitive exits. Rust tests check this invariant, imported resource limits, multi-chunk streams, tamper rejection and cancellation cleanup. See SECURITY.md for the bounds and key handling policy.
- The native growth warning now compares full process trees after warmup. An exiting parent-only reading can otherwise conceal WebView growth. Preserve the raw samples including shutdown.

### Dependency review

No new production JavaScript packages were needed. The target dependency inventory covers 168 frontend and 311 normal Rust packages across both desktop targets. The crate registry shows 2026 releases for the selected cryptography projects. AES-GCM 0.10.3 and ChaCha20-Poly1305 0.10.1 match the versions used by the pinned crypt-io 1.12.0 stream implementation, avoiding duplicate AEAD stacks. Review this choice when the stream library updates. It is a newer dependency with less deployment history. Its optional features are limited to streaming, OS randomness and zeroization.

The locked versions were compared against non-withdrawn RustSec vulnerability entries at 34c4348. No vulnerable range matched in 69 advisory/version comparisons. pnpm audit returned no known vulnerabilities. These checks are time-limited and do not certify security. The new Rust dependencies have permissive commercial redistribution options. The bundled THIRD_PARTY_NOTICES.txt includes the selected terms and notices.

## Phase 8 · Production readiness

The primary baseline is the [Phase 7 desktop run at 2680ce4](https://github.com/SoloDevAbu/off-Dev-tool/actions/runs/49997370856), identical in source to the merged b23f3dd tree. Use the Phase 8 PR for the exact candidate SHA, measured deltas and advisory exceptions.

| Host | First / warm ms | Idle / minimized CPU % | Idle MiB | Switch / search / type ms | Installer bytes |
| --- | --- | --- | --- | --- | --- |
| Windows 2022 x64 | 567 / 533 | 0 / 0 | 289.3 | 16 / 16 / 15 | 303,948,907 |
| macOS 15 ARM64 | 2993 / 2186 | 0.08 / unavailable | 158.2 | 18 / 17 / 17 | 5,498,392 |

The previous Linux 30-minute WebKitGTK stress observation rose from 556.7 to 808.4 MiB across 321 cycles. Retain full-tree checks and compare endpoints and cycle counts. A shorter probe implicated WebKit content, without establishing a leak mechanism. Do not equate collected browser heap to native process memory.

Category groups and CodeMirror language extensions are reused. Views, documents and workers remain isolated. Keep the browser checks for deferred assets, zero requests, cleanup, bounded inputs and real file digests. The new resize and simulated visibility cases run in tests/readiness.spec.ts. Failure-only diagnostics have no polling timer. The largest Windows installer must fit the existing Windows budget. Report MSI and NSIS separately in release evidence and compare NSIS with its predecessor. There is no earlier MSI baseline. No budget or stable flag changed.

## Phase 9 · Licensing

The [Phase 8 PR run](https://github.com/SoloDevAbu/off-Dev-tool/actions/runs/50271806287) at 53b2d0f has the same tree as merge 341d55c. Compare the same CI images. Keep actual measurements and warning deltas with the Phase 9 PR.

| Host | First / warm ms | Idle / minimized CPU % | Idle MiB | Switch / search / type ms | Installer bytes |
| --- | --- | --- | --- | --- | --- |
| Windows 2022 x64 | 429 / 384 | 0 / 0 | 288.7 | 16 / 16 / 16 | 303,771,078 NSIS and 301,416,448 MSI |
| macOS 15 ARM64 | 3403 / 2822 | 0.055 / unavailable | 158.65 | 23 / 18.5 / 17 | 5,514,677 DMG |

The app loads preference and local license state concurrently. Native filesystem and signature checks run on the blocking pool. The frontend uses focus events and a one-shot deadline for the countdown and expiry. No service is launched at startup. The Home asset check excludes the license panel and recovery chunks. The native smoke test checks the trial panel and uses a separate disposable identity. The Rust test key_rotation_and_offline_verification_budget checks 100 successful verifications within one second in release and fifteen seconds in debug. Reproduce with `cargo test --release --manifest-path src-tauri/Cargo.toml --locked license::tests::key_rotation_and_offline_verification_budget -- --nocapture`. Keep all earlier budgets and sustained checks.
