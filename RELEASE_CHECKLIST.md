# Release checklist · 1.6.0

The current build is a review candidate. The pull request contains measurements and links for the exact tested head. Keep a copy of all evidence before Actions retention expires.

## Source and dependency gate

- [ ] Freeze a reviewed commit. Require checks on that exact SHA, including every packaging change. Compare the four version sources, identifier, executable architecture and icons.
- [ ] Use Node 24, the pinned pnpm version, Python 3.12 and current stable Rust. Run the full README verification sequence. Confirm offline startup and every tool with synthetic data on both desktop systems.
- [ ] Run `pnpm audit`, check RustSec advisories and maintenance, review direct and transitive changes, and regenerate `python3 scripts/inventory.py` on the Linux audit host. Review notice text, unmodified MPL sources, icon provenance and WebView2 distribution terms with the rights holder. Run `node scripts/check-npm.mjs` and the Python policy tests.
- [ ] Obtain security review of sensitive workflows, file handling, imported costs, temporary data and key recovery documentation. Confirm that only event codes are logged. Never attach real inputs to issue reports.
- [ ] Review the long browser and native reports, especially RSS growth, minimize/restore, high-DPI scrolling, suspend/resume, filesystem writes and power consumption. Resolve or explicitly accept all remaining risks before release.

## Package gate

- [ ] Verify Desktop on Windows x64 and Apple Silicon. Download installer archives, compare SHA256SUMS against the trusted workflow log and verify signatures separately. On Windows use `Get-FileHash -Algorithm SHA256`. On Mac use `shasum -a 256 -c SHA256SUMS` and `hdiutil verify`.
- [ ] Check clean install, cold launch, file dialogs, clipboard failure, forced termination, relaunch, preferences and removal on fresh profiles. Exercise upgrade from the prior public version, including MSI when one exists. Test without internet and with WebView2 absent. The current upgrade fixture is a digest-pinned 1.5.1 review build. Follow the [reviewed fixture rotation procedure](docs/WORKFLOW.md#upgrade-fixtures) before expiry. Missing evidence blocks upgrade approval.
- [ ] Confirm Windows standard-user and managed installation and macOS Finder, quarantine and Gatekeeper behavior on real devices. Check error paths on read-only and full disks using disposable media. Keep the original input and output files intact.

## Licensing gate

- [ ] Follow PRODUCTION_CONFIGURATION.md. Review the public product, signing keys, origin and environment. Reject any development signer in commercial profiles. Confirm the service is entirely separate from the desktop distribution.
- [ ] Exercise verified payment, rejected checkout, replay, refund, revocation, device transfer, grant restoration, trial expiry exports, signed offline import and key rotation against approved staging infrastructure. Check active licenses survive upgrade and clock changes. Recheck the same data with the service unavailable.
- [ ] Obtain approval for merchant, price, taxes, license terms, privacy and support. Verify protected production settings and backups. The local mock does not clear this gate.

## Optional signing gate

Only a repository administrator should configure a protected GitHub environment named **release-signing**. Limit deployments to protected main, require independent reviewers, prevent self-review and restrict workflow edits. Use environment-only secrets and review the exact source and dependencies before authorizing a run. The signing workflow is manual, main-only and produces review artifacts. It never publishes a release.

- [ ] For Windows provide WINDOWS_PFX_BASE64 and WINDOWS_PFX_PASSWORD only if the issuer permits exportable keys. The job imports the PFX into the ephemeral runner, requests SHA-256 timestamping and checks Authenticode on the app, NSIS and MSI. If the issuer requires hardware-backed or managed signing, integrate that service before use. Do not export such keys.
- [ ] For macOS provide APPLE_CERTIFICATE (base64 Developer ID Application P12), APPLE_CERTIFICATE_PASSWORD, APPLE_SIGNING_IDENTITY, APPLE_TEAM_ID, APPLE_ID and an app-specific APPLE_PASSWORD. Check Apple agreements, certificate chain and hardened runtime. Verify signatures, app and DMG notarization and stapling, Gatekeeper and DMG integrity.
- [ ] Retest the signed packages, generate final hashes after signing and stapling and have another reviewer compare all artifacts. Keep signing secrets away from PR builds, test output and source control.

## Authorization

- [ ] Obtain explicit owner approval for each merge and publication decision. Review final license, privacy terms, support and private security reporting arrangements. Preserve the previous signed build, documented rollback and preference compatibility evidence. Do not release if a critical issue is unresolved.
