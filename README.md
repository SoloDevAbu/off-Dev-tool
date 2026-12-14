# Offline Developer Toolbox

This scaffold verifies the desktop environment. **Check interface** toggles a local status message. **Reset** returns to the initial state. Toolbox features await approval.

## Local setup

Use Node.js 24, pnpm 11.25.0 and stable Rust via rustup. On Windows x64 install the MSVC C++ build tools, Windows SDK and WebView2. On Apple Silicon install Xcode Command Line Tools and the native ARM64 Rust toolchain. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

Run from the repository root.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm tauri dev
```

For browser development alone, run `pnpm dev` on port 1420. Stop it before launching `pnpm tauri dev`, which starts Vite itself. The UI uses React, TypeScript, Tailwind CSS v4 and a local shadcn/ui-style Button with the aliases in components.json.

## Codex Cloud

On the Debian 13 x64 image, run these commands from the checkout.

```sh
bash scripts/cloud-setup.sh
source scripts/cloud-env.sh
pnpm dev --host 0.0.0.0
```

Source the environment in each new shell. Cloud uses system Chromium and keeps Rust, pnpm data and verified Debian packages under `/workspace/.toolbox`. The Cloud launcher supplies Xvfb, a session bus and a locally compiled path adapter for WebKitGTK's fixed helper directory. It applies only to the launched command. For headless native development, stop standalone Vite and run `bash scripts/cloud-native.sh pnpm tauri dev`.

## Verification

Run builds sequentially because Vite recreates dist and Tauri embeds it.

| Command | Check |
| --- | --- |
| `pnpm test` | React interaction and reset in jsdom |
| `pnpm test:rust` | Locked Rust tests of the window configuration |
| `pnpm test:e2e` | Type check, production build, Playwright preview on port 4173, external request blocking, offline interaction and screenshot |
| `pnpm test:native` | Build the debug app with local assets, click the button in the actual webview and require Rust acknowledgement within 60 seconds |
| `pnpm tauri build --ci --no-bundle` | Optimized host executable |

In Cloud use `bash scripts/cloud-native.sh pnpm test:native` for the native check. Playwright writes a JUnit report and screenshots under test-results and retains traces on failure.

## Distribution and CI

The Desktop workflow runs on pushes, pull requests and manual dispatch. Windows x64 builds NSIS with the offline WebView2 installer. Apple Silicon builds a DMG. To build locally on the corresponding host run `pnpm tauri build --bundles nsis` or `pnpm tauri build --bundles dmg`. Look under src-tauri/target/release/bundle. These are development artifacts without release signing or notarization.

Use GitHub Actions or the authenticated GitHub CLI to inspect runs. Replace RUN_ID with the listed database ID.

```sh
gh run list -R SoloDevAbu/off-Dev-tool
gh run view RUN_ID -R SoloDevAbu/off-Dev-tool --log-failed
gh run download RUN_ID -R SoloDevAbu/off-Dev-tool --dir test-results/ci
```

Each runner uploads checks and screenshots as checks-TARGET and its successful package as installer-TARGET. Building and provisioning need network access. The packaged UI uses bundled assets and system fonts. Its CSP limits connections to local app and IPC origins. Keep runtime dependencies offline.
