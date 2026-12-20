# Offline Developer Toolbox 1.6.0

Review the [production audit](PRODUCTION_READINESS.md), [release checklist](RELEASE_CHECKLIST.md) and [security limits](SECURITY.md) before distribution. The review packages are unsigned.

A local desktop workspace for Windows x64 and Apple Silicon. Open a tool from Home, choose **Load sample** to try it with example data, or import your own input. The original text workspace remains available for unmodified text and Markdown.

| Tool | Behavior |
| --- | --- |
| JSON Formatter | Validate while typing, format with two spaces, four spaces or tabs, and minify. Error positions are one-based. Numeric tokens, escaped strings and the original key order are preserved. Duplicate object keys are rejected to avoid ambiguous results. |
| JSON Compare | Edit or import both documents. Fold nested values in the gutter. Green, red and amber indicate additions, removals and changes. Object order is ignored. Arrays are compared by index. Export includes counts and JSON Pointer paths with exact before and after values. A newly added or deleted subtree counts as one change. |
| Base64 | Encode text or file bytes, or decode standard or URL-safe input. Automatic conversion can be switched off. Export preserves decoded bytes including non-text data. Binary output downloads as decoded.bin. |
| URL Encoder | Encode or decode whole URLs or individual components. Parse an absolute URL to see the protocol, hostname, port, path, ordered parameter pairs and fragment. Whole-URL decoding preserves escaped reserved delimiters. |
| JWT Decoder | Inspect compact three-part JWTs, headers, payloads and UTC dates. Expiry uses the local clock. The signature is never verified. All claims are untrusted. Encrypted tokens are unsupported. |
| UUID Generator | Generate 1–10,000 v1, v4 or v7 identifiers, change case or remove hyphens. Copy one or all. Switch JSON on to export the same batch as an array. Validate individual canonical or compact UUIDs. |

| Password Generator | Choose character groups or a custom alphabet, omit ambiguous symbols, and regenerate batches. Every selected group occurs at least once. The strength label estimates entropy per independently generated value under those settings. |
| Random String Generator | Generate Web Crypto tokens from alphabetic, numeric, alphanumeric, hexadecimal or custom alphabets. |
| Hash Generator | Hash UTF-8 editor text or import a file for byte-exact checksums. Compare an expected hex or Base64 value in the selected format. MD5 and SHA-1 are insecure legacy options. Use BLAKE3, SHA-256, SHA-384 or SHA-512 for modern checksums. |
| Password Hashing | Create a salted Argon2id hash or verify an encoded hash. Select bcrypt only for compatibility. |
| AES Encryption | Encrypt or authenticate and decrypt text and files with AES-256-GCM. |
| ChaCha20 Encryption | Choose ChaCha20-Poly1305 or XChaCha20-Poly1305. Match the algorithm and encoding when opening a message. |
| Key Derivation | Derive a key with Argon2id or PBKDF2-HMAC-SHA256/512. Retain the salt, parameters and algorithm. |
| Digital Signature | Generate an Ed25519 key pair, sign text or files and check detached signatures against a trusted public key. |
| HMAC Generator | Sign UTF-8 messages with SHA-256, SHA-384 or SHA-512. Enter a masked UTF-8, hex or Base64 key. Paste the expected signature in the selected output format to verify. |
| Mock Data Generator | Select fields, English, German or French locale and up to 5,000 records. An optional unsigned 32-bit seed repeats results under the same settings and Faker version. Preview 100 rows and export all rows as JSON, CSV or tab-separated text. CSV prefixes formula-like cells with an apostrophe. Synthetic data can coincide with real people. |
| QR Code Generator | Encode text, HTTP(S) URLs, Wi-Fi details or a vCard. Choose 128–2,048 pixels, contrast and correction level. Copy a PNG image or export PNG or SVG. Anyone able to scan a Wi-Fi code can read its credentials. |
| ULID Generator | Generate up to 10,000 standard or batch-monotonic identifiers. Validate one ULID to read its UTC timestamp. |
| Password Strength Checker | Analyze up to 256 UTF-16 units with local common and English dictionaries. Estimates use 10 online guesses per second and 10 billion offline guesses per second. These rates are illustrative and do not predict an individual compromise. |
| JS & TS Formatter | Format JavaScript, TypeScript, JSX and TSX with bundled Prettier plugins. Select language, indentation, print width, quote preference and semicolon style. |
| HTML & CSS Formatter | Format HTML, CSS or SCSS with Prettier. Minify conservatively with parse5 and PostCSS. Only structural whitespace is targeted. HTML inline text, CSS values and comments stay intact. SCSS remains SCSS. |
| SQL Formatter | Select PostgreSQL, MySQL, SQLite, MariaDB or SQL Server. Set indentation and keyword capitalization. Queries are never executed. |
| XML Formatter | Format, minify or validate with namespace-aware checks. DTDs and entity declarations are blocked. Formatting checks parsed content before returning output. |
| JSON ↔ YAML | Convert a single YAML 1.2 document. Preserve raw JSON numeric tokens and check the round trip on JSON export to YAML. Tags, anchors, aliases, merge keys, non-string keys and non-JSON floating-point forms are rejected. Comments and presentation styles are lost in JSON. |
| JSON ↔ CSV | Convert a nonempty array of records or rows. Use commas, tabs, pipes or semicolons. Choose headers, JSON cells, dotted nested keys or strict rejection. Arrays inside records remain JSON cells. Preview up to 100 rows, 30 columns and 500 characters per cell. Export includes all supported cells. |
| JSON ↔ XML | Use one root key, repeated sibling elements for arrays, @_ for attributes and #text for element content. Enable namespace prefixes or strip them. Namespace declarations are retained when needed. |
| HTML Entities | Encode named, decimal or hexadecimal references and decode mixed references. Results appear as text and never run as HTML. |
| Regex Playground | Enter a JavaScript pattern without delimiters and set flags separately. Use Matches for offsets and capture groups, or Replace to preview native replacement strings such as $1. Choose a built-in example or edit your own. |
| Text Comparison | Compare original and revised text by line, word or Unicode code point. Toggle whitespace and case handling. Switch to Unified for a combined review and return to Side by side to edit the revised text. Export the comparison as text. |
| Case Converter | See ten naming styles, copy any individual value or export all styles. A long style preview ends with an ellipsis. Copy uses the full value. |
| String Manipulation | Remove duplicates and blank lines, sort, reverse, trim, shuffle, normalize spaces, replace literal text, add affixes or number lines. The status counts input Unicode code points, whitespace-separated words, lines and UTF-8 bytes. |
| JSONPath Tester | Use standard RFC 9535 queries such as $.books[*].title or $..price. Results are JSON arrays. JavaScript expressions and custom functions are unavailable. |
| JSON Schema Validator | Enter or import the document on the left and the schema on the right. Select a sample schema or load one from disk. Automatic draft selection uses $schema or defaults to Draft 7. Draft 2019-09 and 2020-12 are also supported. Review errors by JSON Pointer and export the report. |
| Markdown Editor | Edit Markdown alongside a live preview. Use tables, lists, task markers and fenced code blocks. Export the source with the download icon in the input header or use Export HTML for the sanitized fragment. |
| Unix Timestamp Converter | Convert seconds, milliseconds, microseconds and nanoseconds. Copy individual readings, pause the clock or use its current time. |
| Timezone Converter | Enter local wall time, search by IANA zone or city and compare up to 12 destinations. Choose a clock format and resolve repeated hours. |
| Cron Expression Tester | Edit fields or apply a preset. Preview the next five runs in the selected timezone. |
| Cron Expression Explainer | Read the schedule and each field. Both cron views share one in-memory expression and timezone. |
| Color Converter | Pick or enter an sRGB color. Copy HEX, RGB, RGBA, HSL, HSLA, HSV, OKLCH or approximate device CMYK. |
| Color Palette Generator | Build 2–16 colors using five harmonies, shades, tints or gradients. Lock swatches, regenerate and export CSS variables, JSON or a Tailwind theme extension in JSON. |
| Color Contrast Checker | Compare WCAG 2.2 normal, large and interface thresholds. Preview the result and copy suggested opaque foregrounds where available. |

### Desktop security tools

Use the desktop app for the five new security panels. The browser preview displays their forms with execution disabled. BLAKE3 is part of Hash Generator in both environments. Desktop checksums use the official Rust implementation. The preview uses a bundled worker.

Choose **Load sample** for a public example, then **Reset** before using private data. Run with the primary button or Ctrl/Cmd+Enter. Use the button below a result to transfer it into decryption or verification. Switching from signing to verification discards the private seed. Export a needed key first. The application has no recovery service. Never use a sample credential to protect data.

Text input and encoded text are limited to 1 MiB each. To process binary data, choose **File** and run the operation to open the native file picker. Compact JWE accepts up to 8 MiB of plaintext. For larger files select **Raw key** and **Streaming v2** or choose **Ed25519ph** for signatures. Use a fresh key for each purpose. Save key material in a protected location, separately from the encrypted data. Key export is unencrypted and requires confirmation. Read [security limits and formats](SECURITY.md) before using the tools.

### Dates, schedules and color

- Try `1709210096123456789` or `2024-02-29T12:34:56.123456789Z`. Auto assumes seconds through 10 integral digits, milliseconds through 13, microseconds through 16 and nanoseconds above that. Override the unit near 1970 or for distant dates. ISO calendar dates with no offset use UTC. Relative readings and schedule previews are snapshots. Run again to refresh them.
- In the timezone tool enter `YYYY-MM-DD HH:mm:ss` without an offset. Seconds are optional. Fractional seconds support three digits. Zone rules and city identifiers come from the host Intl database. Search for New York or America/New_York. Spring gaps are rejected. During a repeated hour select Earlier or Later. A day shift compares local calendar dates.
- Cron accepts minute, hour, day of month, month and weekday, optionally preceded by seconds. Use numbers, English three-letter names, wildcards, lists, ascending ranges and wildcard or range steps. Sunday is 0 or 7. Both restricted day fields use OR. Special extensions such as years and macros are outside this grammar. Croner moves fixed jobs through gaps to the next valid time on that day and uses the first occurrence in a fold. Interval jobs skip missing times and include repeated times. The preview never schedules a task.
- Try `rgb(20 184 166 / 80%)`, `hsv(120 100% 100%)` or `cmyk(100% 0% 0% 0%)`. Out-of-sRGB values are rejected. HEX, the picker and palette swatches use 8-bit channels. HSV is a design notation. Device CMYK support in CSS varies and conversions use no printer profile. Regeneration rotates the hue, which has no effect on neutral grays.
- Contrast composites the background on opaque backing, then the foreground over that result in sRGB. Decisions use the unrounded ratio. The displayed ratio is truncated to two decimals. Check the actual font size and weight separately. Colors alone cannot certify an interface.

### Text and validation behavior

- Regex offsets are zero-based UTF-16 indices with exclusive ends. Matches are highlighted and captured ranges are underlined. A worker deadline of 1.2 seconds stops expensive patterns. Results are limited to 10,000 matches and two million detail characters with a 256-unit excerpt per capture.
- The other text tools have a five-second worker deadline. Text comparisons allow up to 300,000 units per side and summarize contiguous change groups. Unified line output uses plus and minus prefixes. Word and character output uses inline change markers. Use these as review reports. They are unsuitable for patch application.
- JSONPath uses an RFC interpreter and reads result tokens from the original JSON to retain numeric precision. Limit queries to 4,096 characters and 20,000 matches. Filters and schema validation reject document numbers that would silently change on JavaScript conversion.
- Ajv compiles schemas locally inside a worker. No remote loader is configured. Use fragment references within the schema. Reports show the first 100 errors.
- Markdown uses markdown-it with raw HTML disabled, bundled highlighting and a DOMPurify allowlist. Links and images show labels or alternative text only. Task markers are read-only. Preview accepts up to 250,000 UTF-16 units and limits rendered size and markup complexity. Exported HTML uses classes for highlighting and does not load styles or scripts.

### Conversion safety

Choose the conversion direction before entering data or use **Reverse conversion** to move the current output into the input and switch directions. Formatting and syntax feedback do not replace a compiler, schema validator or database engine. SQL validation covers errors detected by the formatter. HTML minification only removes indentation between selected block elements. Review whitespace-sensitive changes before saving.

- CSV lacks native types. Fields import as strings. A missing field can become an empty string and headerless records lose their keys. The app warns about possible spreadsheet formulas and leaves the cells unchanged. Import untrusted CSV as text with formula evaluation disabled.
- XML cannot always distinguish strings, numbers, single-item arrays or empty objects. XML conversion may omit comments and instructions or regroup mixed content and siblings. Use the XML formatter to preserve document structure. With formatting, whitespace-only lines between elements are treated as indentation unless protected by xml:space. Unsupported content changes produce an error.
- JSON converter inputs must have unique keys. YAML parsing and XML validation limit nesting to 128 levels. XML allows up to 100,000 elements. CSV allows up to 500,000 cells.

Generators use rejection sampling with Web Crypto for passwords and random strings. The length range is 1–4,096 Unicode code points with a minimum of one per selected group. Limit batches to 10,000 values and one million characters total. Password entropy accounts for the selected groups. The labels use thresholds of 40, 64 and 96 bits. Password strength analysis uses a separate zxcvbn guessability model.

Desktop file hashing reads 256 KiB blocks with RustCrypto and retains the digests and filename for the session. The browser preview uses bundled @noble/hashes with 1 MiB blocks. Import a file again to check changes. Text pasted or imported in the editor can have normalized line endings. For exact checksums always use file import.

## Size limits

Outside the desktop security tools and streaming file hashes, file import accepts up to 2 MiB. Use UTF-8 for text and Base64 Encode for arbitrary files. Tool processing runs in a cancellable local worker. Inputs above 2,097,152 UTF-16 units are rejected. Panels above 250,000 units show a read-only preview of the first 8,000 units. Processing, copying and exporting still use the full value. Replace large input with Import, Paste or Clear.

JSON processing limits nesting to 256 levels, tokens to 500,000 and formatted text to 8,388,608 units. Comparison accepts up to 100,000 values and 8,388,608 total path characters per document. Extreme numeric exponents over 1,024 characters are rejected during comparison.

## Using the workspace

- Search tools and aliases from the sidebar. Star the workspace to pin it under Favorites. Recent lists the last eight opened tools.
- Drag the divider or focus it and use the arrow keys. Double-click or press Enter to center it. Home and End select the minimum and maximum splits. Expand either panel and press Escape to restore both. Narrow windows stack panels automatically.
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

## Licensing review

The desktop build starts an all-tools trial on first launch. Open **Settings → License & Subscription** or select the footer countdown. The provisional offer is a one-time lifetime purchase for two devices. No price or merchant is configured. These builds accept mock licenses only.

Run `pnpm license:mock` in a separate terminal to open a local test checkout service. Use **Purchase license** and save the one-time mock purchase key. Submit that key and the installation ID through the portal. Paste the signed response into the app or import the downloaded file. Stop the mock service before running automated tests. No mock service is needed for normal tool use or offline verification.

See [licensing and recovery](LICENSING.md), [payment integration](PAYMENT_INTEGRATION.md), [backend setup](BACKEND_SETUP.md) and [production controls](PRODUCTION_CONFIGURATION.md). The browser preview is a UI harness. Use the desktop build for real offline verification.

## Offline and privacy

Tauri bundles the frontend, CodeMirror grammars and Lucide icons. Fonts come from the operating system. Using tools during a trial or under a valid license requires no account or network. Only explicit purchase and seat management actions open the configured browser portal. Two fixed Rust commands read and atomically replace preferences.json under the local app data directory. The previous store format remains readable. If the file is corrupt, the app uses temporary settings. Close it and move the original aside before resetting preferences. Local diagnostics.log is capped at 32 KiB and contains only timestamps and predefined error categories. The browser preview uses local storage. The native app also keeps a separate random installation ID, public signed license claims and local trial times. Purchase keys are never needed by the app. Leaving a security panel clears its fields. Passwords, secret keys, JWTs, file contents and generated values stay in the active session. Use Reset to clear all workspace fields including secrets. Explicit exports and clipboard history can outlive the session. Editor contents and undo history live in memory. Explicit exports and clipboard copies are managed by the OS.

## Development

Install Node.js 24.2 or newer in the 24 series, pnpm 11.25.0 and stable Rust. Windows x64 needs MSVC C++ build tools, Windows SDK and WebView2. On Apple Silicon install Xcode Command Line Tools and ARM64 Rust. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm tauri dev
```

For browser development alone use `pnpm dev` on port 1420. Stop standalone Vite before launching Tauri development. Only desktop builds provide the global shortcut, native clipboard plugin and native Save dialog.

On the Debian 13 x64 Codex Cloud image run `bash scripts/cloud-setup.sh` from the checkout, then `source scripts/cloud-env.sh` in each shell. Use `pnpm dev --host 0.0.0.0` for browser work. For headless desktop development use `bash scripts/cloud-native.sh pnpm tauri dev`. The setup keeps Rust, pnpm data and verified Debian packages under /workspace/.toolbox. The launcher supplies Xvfb, D-Bus and a WebKitGTK path adapter for this image.

## Verification

In provisioned Cloud use `bash scripts/validate-cloud.sh` for the full local sequence. It builds once, checks frontend inputs and output before each isolated native build and stores short-lived detailed logs under test-results. Use `SOAK_SECONDS=1800` for sustained workloads. Run `pnpm audit` and review RustSec separately with network access. See the [development map](docs/DEVELOPMENT.md) and [workflow audit and private transition plan](docs/WORKFLOW.md).

Run standalone commands sequentially because Vite recreates dist and Tauri embeds it. Start with the backend. Use `pnpm test:e2e` for a fresh standalone build. Its internal `pnpm test:browser` stage requires a just-built dist.

| Command | Scope |
| --- | --- |
| `pnpm test` | Frontend engines, precision, Unicode, errors, large values, registry and preferences |
| `pnpm test:rust` | Locked Rust tests of the local window configuration and streamed digests, cryptographic vectors, rejection cases, streaming and cleanup |
| `pnpm test:backend` | Local mock payments, signatures, device limits, restoration, revocation, migrations and HTTP protections |
| `pnpm test:e2e` | Type check, production build, Chromium preview on port 4173, offline behavior, privacy, navigation, editor actions, files, preferences and screenshots |
| `pnpm test:native` | Isolated smoke build, all 41 tools in the native webview and global shortcut registration cycle |
| `pnpm tauri build --ci --no-bundle` | Optimized host executable |

The Playwright suite builds two Rust examples and sends synthetic jobs over a local pipe. This test adapter is excluded from production. Native smoke tests exercise real Tauri commands. In Cloud run `bash scripts/cloud-native.sh pnpm test:native`. Playwright writes JUnit results and screenshots under test-results and retains traces for failed cases.

## Extending the shell

Add a default export satisfying Tool in src/tools/NAME.tool.ts. Use a unique stable ID, category, title, icon, keywords, action label and sample. Define a synchronous run function for simple text passthrough, or supply modes and dispatch in src/engine/worker.ts for worker operations. Throw a user-facing Error for validation failures. The registry discovers modules at build time. The shared shell provides navigation, temporary sessions, editors, file and clipboard actions, keyboard commands and notifications. See src/tools/editor.tool.ts for the identity example. Remove the corresponding upcoming entry in src/registry.ts when shipping a planned category.

## Release readiness

Use Python 3.12 from the provisioned checkout. Run `python3 -B scripts/release.py development` for local inputs and policy checks, then the full validation sequence for behavioral evidence. The combined Cloud script already includes the development gate. After both Desktop jobs complete, run `python3 -B scripts/release.py evidence --run RUN_ID` at the tested HEAD. Use a numeric ID and authenticated GitHub CLI with read access to checks and artifacts. This checks job and archive metadata and recorded runner verification. See the [release checklist](RELEASE_CHECKLIST.md) for protected-only steps, and [workflow operations](docs/WORKFLOW.md) for fixture rotation, local usage estimates and private transition requirements. No real signing or distribution is enabled.

## CI and distribution

The Desktop workflow runs on pull requests, pushes to main, weekly schedules and manual dispatch. A narrow set of prose-only PRs runs documentation checks on both hosts. Main retains full verification. Weekly and manual runs add sustained benchmarks. Windows x64 uses NSIS and MSI with the offline WebView2 installer. Apple Silicon uses DMG. Build locally on the corresponding host with `pnpm tauri build --bundles nsis,msi` or `pnpm tauri build --bundles dmg`. Find packages under src-tauri/target/release/bundle. Development installers are unsigned and unnotarized.

```sh
gh run list -R SoloDevAbu/off-Dev-tool
gh run view RUN_ID -R SoloDevAbu/off-Dev-tool --log-failed
gh run download RUN_ID -R SoloDevAbu/off-Dev-tool --dir test-results/ci
```

Each full job uploads checks-TARGET, performance-TARGET and installer-TARGET with SHA256SUMS. The job downloads the installer, compares it with the original and checks the executable header or DMG integrity. Provisioning and CI require network access.

## Third-party software

[Third-party inventory](THIRD_PARTY_NOTICES.md), [full license texts](THIRD_PARTY_NOTICES.txt) and the [CycloneDX SBOM](SBOM.cdx.json) accompany desktop bundles. Run `python3 scripts/inventory.py` from a frozen install on Linux to regenerate the inventory and SBOM. This development command queries npm for optional packages absent on the audit host. Run `node scripts/check-npm.mjs` and `python3 -B -m unittest discover -s perf` to compare entries with both lockfiles. They group identical license texts with package versions and include source links for unmodified MPL components. Use the committed lockfiles. When dependencies change, review licenses and advisories, regenerate notices for production dependencies and check the bundle resources.

## Performance and responsiveness

[PERFORMANCE.md](PERFORMANCE.md) describes the benchmark commands, release probes, limits and review policy. Run `pnpm build` followed by `pnpm perf:browser` for a local offline check. Results are saved in `test-results/performance/`. Run `cargo clippy --manifest-path src-tauri/Cargo.toml --locked --all-targets --features native-smoke -- -D warnings` for the Rust lint gate.

Use **Cancel** during processing to stop a calculation or file digest. Press ↓ from sidebar search to move through matches, then Enter to open one. Home and End jump to the ends of the list. The application respects the system reduced-motion preference. CSV and mock data previews show up to 25 rows at a time. Exports still contain the full dataset.

The desktop application resolves editor and worker assets from the local Tauri bundle on demand. Browser development uses a local Vite server for these assets. Playwright can also resolve production chunks directly from disk with networking disabled. Manual and weekly Desktop runs include sustained browser and native tests. Pull requests get shorter checks. Download the performance archives alongside each platform's installer and test reports.
