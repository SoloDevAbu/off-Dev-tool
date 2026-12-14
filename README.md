# Offline Developer Toolbox

Phase 1 ships the application shell and a text workspace. Type, paste or import UTF-8 text, then choose **Send to output** to copy the input unchanged into the read-only panel. Copy or export the result explicitly. Markdown highlighting changes only the display. Upcoming categories are disabled.

## Using the workspace

- Search tools and aliases from the sidebar. Star the workspace to pin it under Favorites. Recent lists the last eight opened tools.
- Drag the divider or focus it and use the arrow keys. Double-click to center it. Expand either panel and press Escape to restore both. Narrow windows stack panels automatically.
- Choose dark, light or system appearance under Settings. Font size, wrapping, line numbers and layout are shared. Syntax mode is stored per tool.
- Import accepts UTF-8 text files up to 2 MiB. Import and the Paste button replace the input. Standard keyboard paste inserts at the cursor. Output is a snapshot until you send again. Reset clears both panels.

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Commands | Ctrl+K | ⌘K |
| Find a tool | Ctrl+P | ⌘P |
| Toggle sidebar | Ctrl+B | ⌘B |
| Toggle favorite | Ctrl+D | ⌘D |
| Send to output | Ctrl+Enter | ⌘Enter |
| Settings | Ctrl+, | ⌘, |
| Shortcut list | Ctrl+/ | ⌘/ |
| Global palette, opt in while running | Ctrl+Shift+K | ⌘Shift+K |

## Offline and privacy

Tauri bundles the frontend, CodeMirror grammars and Lucide icons. Fonts come from the operating system. The app requires no account or internet service. Tauri Store writes preferences.json under the local app data directory. The browser preview uses local storage. Only UI choices and tool identifiers are persisted. The bundled example disappears after editing and reopening. Editor contents and undo history live in memory. Explicit exports and clipboard copies are managed by the OS.

## Development

Install Node.js 24, pnpm 11.25.0 and stable Rust. Windows x64 needs MSVC C++ build tools, Windows SDK and WebView2. On Apple Silicon install Xcode Command Line Tools and ARM64 Rust. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm tauri dev
```

For browser development alone use `pnpm dev` on port 1420. Stop standalone Vite before launching Tauri development. Only desktop builds provide the global shortcut, native clipboard plugin and native Save dialog.

On the Debian 13 x64 Codex Cloud image run `bash scripts/cloud-setup.sh` from the checkout, then `source scripts/cloud-env.sh` in each shell. Use `pnpm dev --host 0.0.0.0` for browser work. For headless desktop development use `bash scripts/cloud-native.sh pnpm tauri dev`. The setup keeps Rust, pnpm data and verified Debian packages under /workspace/.toolbox. The launcher supplies Xvfb, D-Bus and a WebKitGTK path adapter for this image.

## Verification

Run these sequentially because Vite recreates dist and Tauri embeds it.

| Command | Scope |
| --- | --- |
| `pnpm test` | Registry, fuzzy matching, input fidelity and preference validation |
| `pnpm test:rust` | Locked Rust tests of the local window configuration |
| `pnpm test:e2e` | Type check, production build, Chromium preview on port 4173, offline behavior, privacy, navigation, editor actions, files, preferences and screenshots |
| `pnpm test:native` | Isolated smoke build, actual webview interaction and global shortcut registration cycle |
| `pnpm tauri build --ci --no-bundle` | Optimized host executable |

In Cloud run `bash scripts/cloud-native.sh pnpm test:native`. Playwright writes JUnit results and screenshots under test-results and retains traces for failed cases.

## Extending the shell

Add a default export satisfying Tool in src/tools/NAME.tool.ts. Use a unique stable ID, category, title, icon, keywords, action label and synchronous run function. Throw a user-facing Error for validation failures. The registry discovers modules at build time. The shared shell provides navigation, temporary sessions, editors, file and clipboard actions, keyboard commands and notifications. See src/tools/editor.tool.ts for the identity example. Remove the corresponding upcoming entry in src/registry.ts when shipping a planned category.

## CI and distribution

The Desktop workflow runs on pull requests, pushes to main and manual dispatch. Windows x64 uses NSIS with the offline WebView2 installer. Apple Silicon uses DMG. Build locally on the corresponding host with `pnpm tauri build --bundles nsis` or `pnpm tauri build --bundles dmg`. Find packages under src-tauri/target/release/bundle. Development installers are unsigned and unnotarized.

```sh
gh run list -R SoloDevAbu/off-Dev-tool
gh run view RUN_ID -R SoloDevAbu/off-Dev-tool --log-failed
gh run download RUN_ID -R SoloDevAbu/off-Dev-tool --dir test-results/ci
```

Each runner uploads checks-TARGET and installer-TARGET. The job downloads the installer, compares it with the original and checks the executable header or DMG integrity. Provisioning and CI require network access.
