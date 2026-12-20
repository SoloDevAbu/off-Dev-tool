# Production readiness · 1.6.0

**Commercial release remains blocked.** This licensing review build trusts an intentionally public development identity. No production checkout, merchant onboarding, production deployment, signing or notarization has occurred. See PRODUCTION_CONFIGURATION.md and RELEASE_CHECKLIST.md. The Phase 9 PR contains the current performance comparison and test evidence.

## Phase 10.1 · Preparation only

Main protection and release-signing are still administrator blockers. Current public development, null production identity pin and lack of verified private reviewer controls independently block signing. See the [automated production hold](RELEASE_CHECKLIST.md#automated-production-hold) and [transition plan](docs/WORKFLOW.md#transition-blockers). Readiness is evidence for a specific checkout and run, never permission to distribute.

## Historical Phase 8 review · 1.5.1

**Decision — Hold commercial distribution.** This patch keeps all 41 tools and Text Workspace. It does not introduce commerce, activation or new utilities. The Phase 8 pull request is the run-specific evidence record. Consult the exact head SHA and current checks before drawing a release conclusion.

## What changed

- The webview used a general-purpose file-backed store for one preference document. Two scoped Rust commands now own the existing path and JSON envelope. The webview cannot choose the filename. Both sides filter values, deduplicate known IDs and bound the recent list. An unreadable original fails closed. Temporary UI changes remain available without overwriting that file.
- Ordinary exports previously wrote directly over a destination. Writes now stage beside the destination and sync before commit. Secret output retains exclusive creation. Crypto file publication also checks writeback. Tests inject partial writes, interruption, access denial and exhausted storage.
- Added fixed-category, bounded local diagnostics, redacted release panic handling, a workspace error boundary and worker message-error handling. Added explicit CSP denials. No filesystem, store, network, shell or arbitrary dialog capability is granted to the main webview.
- Removed unused future-catalog branches and two store dependencies. Consolidated category grouping and reused language definitions across editor mounts. Kept tool engines, syntax packages and workers deferred. Released worker event handlers, constrained paste and editor transactions, and cleared Wi-Fi credentials on tool changes.
- Improved search focus, the active command announcement, keyboard panel bounds and centering, compact scrolling, focus contrast and clipboard feedback. Protected secret confirmation dialogs from background keyboard commands.
- Added inventory and lockfile checks, verified package contents, lifecycle tests, checksum manifests, pinned CI action revisions and a separate protected signing workflow. Signing is outside the normal PR workflow.

## Evidence map

| Area | Evidence |
| --- | --- |
| Registry, persistence and engine regressions | src/App.test.tsx and src/engine/*.test.tsx |
| Webview behavior and screenshots | tests/foundation.spec.ts, layout.spec.ts, tools.spec.ts and readiness.spec.ts |
| Desktop and local security | src-tauri/src/storage.rs, crypto/tests.rs, checksum.rs, smoke.js and SECURITY.md |
| Performance | PERFORMANCE.md, perf/budgets.json, raw performance archives, process-tree checks and the PR comparison |
| Licensing and inventory | THIRD_PARTY_NOTICES.md, THIRD_PARTY_NOTICES.txt, SBOM.cdx.json and scripts/inventory.py |
| Distribution | Desktop workflow, SHA256SUMS, scripts/verify-package.py and RELEASE_CHECKLIST.md |

## Risk register

| Severity | Status | Finding and release action |
| --- | --- | --- |
| High | Blocked | No production credentials or authorization for signing and notarization. Unsigned artifacts are for evaluation. Verify publisher identity on final signed builds. |
| High | Blocked | Confirm rights for proprietary distribution, project artwork, third-party notice obligations and WebView2 terms. No commercial license grant is inferred. |
| High | Not Verified | No independent security certification. Review the cryptographic integration and recovery limits before promoting sensitive use. |
| Medium | Not Verified | Prior WebKitGTK stress runs showed process-tree growth. Inspect sustained trends on each shipping OS. Hardware sleep/wake, battery impact and OS-wide networking require device measurements. |
| Medium | Not Verified | Confirm physical low-storage handling, native file dialogs, uninstall behavior under enterprise policies and upgrades beyond the available fixture. |
| Low | Not Verified | Perform assistive-technology user testing beyond automated keyboard, focus, zoom and theme coverage. |

CI green status alone does not clear this register. An advisory budget miss is reported separately from a blocking test. No tests or budgets may be relaxed to approve a release.
