# Development workflow audit · Phase 9.1

## Baseline before edits

2026-12-20, public main 45464a3, same Git tree as the Phase 9 head bf04cd9. Package, Cargo and Tauri declare 1.6.0. 42 registrations include Text Workspace and 41 tools. This audit changes development and validation only. See [the architecture map](DEVELOPMENT.md), [performance requirements](../PERFORMANCE.md) and [release gates](../RELEASE_CHECKLIST.md).

Measurements from GitHub Actions jobs, artifacts and check annotations. Job seconds include setup and post steps, exclude queueing and are summed independently of parallel wall time. PR values describe successful legs, excluding the failed Windows attempt. Main is a separate integration and artifact record even when trees match. An identical tree alone cannot establish identical runners, event context, dependencies or successful lifecycle evidence.

| Desktop run | Windows x64 | Apple Silicon | Evidence |
|---|---:|---:|---|
| [PR #11](https://github.com/SoloDevAbu/off-Dev-tool/actions/runs/50335872223) | 1461 s | 913 s | Browser suite 2.0 / 2.7 min. Windows needed a retry. |
| [Merged main](https://github.com/SoloDevAbu/off-Dev-tool/actions/runs/50456252164) | 1392 s | 821 s | Regular comparison point |
| [Extended](https://github.com/SoloDevAbu/off-Dev-tool/actions/runs/50335880990) | 4922 s | 4449 s | Browser step 1809 / 1812 s. Native probe including compilation 2200 / 2125 s. |

Main step seconds, Windows / macOS. Combined host check + frozen install + inventory + Chromium 28 / 16, frontend unit 5 / 3, build + fixtures + Playwright 316 / 254, short browser benchmark 13 / 14, Rust tests 32 / 22, Clippy 58 / 30, debug smoke build + interaction 59 / 62, Python + release smoke build + probe 401 / 298, production package 235 / 58, installer upload 19 / 3, download 34 / 2, fixture retrieval 17 / 2, lifecycle 131 / 36. Combined steps cannot isolate compilation. Keep platform coverage, smoke isolation, post-merge checks, macOS 15 with 26 retry, weekly and manual 1800 s per workload. Combining sustained loads would distort resource measurements.

Main archive bytes from the API, Windows / macOS. Installers 604,949,624 / 5,540,465, checks 4,830,777 / 7,099,938 and performance 2,599 / 2,420 at 90 days. Checks also contained the raw performance folder. Savings there are small. The two Windows formats dominate. PR sizes were 303,837,716 EXE and 301,502,464 MSI vs 13,178,368 executable bytes. Tauri embeds the offline WebView2 installer in each. The size gap includes packaging and resources, so exact runtime bytes cannot be inferred. Keep both fully offline.

Cloud observations on a resumed Debian x64 checkout. Root instructions 9,308 bytes, no nested instructions. Setup script already used a local store, signed Debian metadata, an extraction marker, Rust caches and system Chromium. Warm setup took 2.91 s including 1.88 s frozen pnpm. No clean image time available. Prior local Phase 9 log recorded four Vite builds (12.79, 14.31, 14.15, 12.52 s excluding type checks), 65 Playwright cases in 3.1 min, warm fixture build 0.36 s, dev smoke compile 13.33 s, release smoke and production compiles 51.20 and 50.25 s. E2E builds both examples together. Each subsequent Tauri invocation ran the same frontend hook. No duplicate explicit example build was found.

Zero active repository caches at audit. Local store / Cargo crate archives 291 / 86 MiB, debug / release trees 6.2 / 4.9 GiB across development sessions. Local tar + zstd -1 trials produced 75.6 / 88.2 MB in 2.63 / 0.36 s, decompression and listing 0.52 / 0.08 s. These exclude network and disk restoration. Runner upload, restore, hit rate and net savings were unavailable. The small install step and profile, SDK, feature and trust differences make caching target, browsers, Python, pnpm or crate archives speculative. No Git dependencies require a mirror. Prefer Cargo's local fingerprints and one install per isolated job. Revisit with cold/warm step timings including cache transfer before enabling persistent CI caches. Do not share credentials, compiled output or PR artifacts with signing.

Priorities in order are to avoid repeat context and builds, cancel stale PRs, reduce retained review copies and keep native evidence. Large instruction loads and repeated investigation may contribute to Codex consumption. No account usage counter, per-command token evidence or causal estimate is available. Timings, bytes and execution counts are separate proxies.
