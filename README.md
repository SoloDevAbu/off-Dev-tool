# Offline Developer Toolbox 1.0.0

A local desktop workspace for Windows x64 and Apple Silicon. Open a tool from Home, choose **Load sample** to try it with example data, or import your own input. The original text workspace remains available for unmodified text and Markdown.

| Tool | Behavior |
| --- | --- |
| JSON Formatter | Validate while typing, format with two spaces, four spaces or tabs, and minify. Error positions are one-based. Numeric tokens, escaped strings and the original key order are preserved. Duplicate object keys are rejected to avoid ambiguous results. |
| JSON Compare | Edit or import both documents. Fold nested values in the gutter. Green, red and amber indicate additions, removals and changes. Object order is ignored. Arrays are compared by index. Export includes counts and JSON Pointer paths with exact before and after values. A newly added or deleted subtree counts as one change. |
| Base64 | Encode text or file bytes, or decode standard or URL-safe input. Automatic conversion can be switched off. Export preserves decoded bytes including non-text data. Binary output downloads as decoded.bin. |
| URL Encoder | Encode or decode whole URLs or individual components. Parse an absolute URL to see the protocol, hostname, port, path, ordered parameter pairs and fragment. Whole-URL decoding preserves escaped reserved delimiters. |
| JWT Decoder | Inspect compact three-part JWTs, headers, payloads and UTC dates. Expiry uses the local clock. The signature is never verified. All claims are untrusted. Encrypted tokens are unsupported. |
| UUID Generator | Generate 1–10,000 v1, v4 or v7 identifiers, change case or remove hyphens. Copy one or all. Switch JSON on to export the same batch as an array. Validate individual canonical or compact UUIDs. |

## Size limits

File import accepts up to 2 MiB. Use UTF-8 for text and Base64 Encode for arbitrary files. Tool processing runs in a cancellable local worker. Inputs above 2,097,152 UTF-16 units are rejected. Panels above 250,000 units show a read-only preview of the first 8,000 units. Processing, copying and exporting still use the full value. Replace large input with Import, Paste or Clear.

JSON processing limits nesting to 256 levels, tokens to 500,000 and formatted text to 8,388,608 units. Comparison accepts up to 100,000 values and 8,388,608 total path characters per document. Extreme numeric exponents over 1,024 characters are rejected during comparison.

## Using the workspace

- Search tools and aliases from the sidebar. Star the workspace to pin it under Favorites. Recent lists the last eight opened tools.
- Drag the divider or focus it and use the arrow keys. Double-click to center it. Expand either panel and press Escape to restore both. Narrow windows stack panels automatically.
- Choose dark, light or system appearance under Settings. Font size, wrapping, line numbers and layout are shared. Syntax mode is stored per tool.
- Import and the Paste button replace the input. Standard keyboard paste inserts at the cursor. Text Workspace output is a snapshot until you send again. Reset clears both panels.

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Home | Ctrl+1 | ⌘1 |
| Commands | Ctrl+K | ⌘K |
| Find a tool | Ctrl+P | ⌘P |
| Toggle sidebar | Ctrl+B | ⌘B |
| Toggle favorite | Ctrl+D | ⌘D |
| Run current action | Ctrl+Enter | ⌘Enter |
| Settings | Ctrl+, | ⌘, |
| Shortcut list | Ctrl+/ | ⌘/ |
| Global palette, opt in while running | Ctrl+Shift+K | ⌘Shift+K |

## Offline and privacy

Tauri bundles the frontend, CodeMirror grammars and Lucide icons. Fonts come from the operating system. The app requires no account or internet service. Tauri Store writes preferences.json under the local app data directory. The browser preview uses local storage. Only UI choices and tool identifiers are persisted. JWTs, file contents and generated UUIDs stay in the active session. Clear or reset a workspace to remove its contents. Editor contents and undo history live in memory. Explicit exports and clipboard copies are managed by the OS.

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
| `pnpm test` | All six tool engines, precision, Unicode, errors, large values, registry and preferences |
| `pnpm test:rust` | Locked Rust tests of the local window configuration |
| `pnpm test:e2e` | Type check, production build, Chromium preview on port 4173, offline behavior, privacy, navigation, editor actions, files, preferences and screenshots |
| `pnpm test:native` | Isolated smoke build, all six tools in the native webview and global shortcut registration cycle |
| `pnpm tauri build --ci --no-bundle` | Optimized host executable |

In Cloud run `bash scripts/cloud-native.sh pnpm test:native`. Playwright writes JUnit results and screenshots under test-results and retains traces for failed cases.

## Extending the shell

Add a default export satisfying Tool in src/tools/NAME.tool.ts. Use a unique stable ID, category, title, icon, keywords, action label and sample. Define a synchronous run function for simple text passthrough, or supply modes and dispatch in src/engine/tools.ts for worker operations. Throw a user-facing Error for validation failures. The registry discovers modules at build time. The shared shell provides navigation, temporary sessions, editors, file and clipboard actions, keyboard commands and notifications. See src/tools/editor.tool.ts for the identity example. Remove the corresponding upcoming entry in src/registry.ts when shipping a planned category.

## CI and distribution

The Desktop workflow runs on pull requests, pushes to main and manual dispatch. Windows x64 uses NSIS with the offline WebView2 installer. Apple Silicon uses DMG. Build locally on the corresponding host with `pnpm tauri build --bundles nsis` or `pnpm tauri build --bundles dmg`. Find packages under src-tauri/target/release/bundle. Development installers are unsigned and unnotarized.

```sh
gh run list -R SoloDevAbu/off-Dev-tool
gh run view RUN_ID -R SoloDevAbu/off-Dev-tool --log-failed
gh run download RUN_ID -R SoloDevAbu/off-Dev-tool --dir test-results/ci
```

Each runner uploads checks-TARGET and installer-TARGET. The job downloads the installer, compares it with the original and checks the executable header or DMG integrity. Provisioning and CI require network access.

## Third-party software

[Third-party notices](THIRD_PARTY_NOTICES.txt) accompany desktop bundles. They group identical license texts with package versions and include source links for unmodified MPL components. Use the committed lockfiles. When dependencies change, review licenses and advisories, regenerate notices for production dependencies and check the bundle resources.
