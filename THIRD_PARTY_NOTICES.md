# Offline Developer Toolbox 1.6.0 third-party software

This inventory accompanies THIRD_PARTY_NOTICES.txt, which contains the copyright
notices, full license terms and source links for unmodified MPL components.
Keep both files with redistributed copies. The desktop app uses system fonts,
local Lucide icons and the project icon. No fonts are redistributed.
Licensing reuses ed25519-dalek and the existing Rust libraries. The separate
mock service uses Node built-ins and is not shipped in either installer.

SBOM.cdx.json lists locked packages, versions, declared licenses and checksums.
Required scope is the conservative union of the frontend production tree and
normal Rust dependencies on Windows x64 and macOS ARM64. Excluded scope covers
build, test and other targets. Host operating system libraries and the separate
Microsoft WebView2 redistributable are outside these lockfiles. Review their
terms separately. A declared license is not a legal opinion.

| Registry | Runtime component | Version | Declared terms |
| --- | --- | --- | --- |
| cargo | adler2 | 2.0.1 | 0BSD OR MIT OR Apache-2.0 |
| cargo | aead | 0.5.2 | MIT OR Apache-2.0 |
| cargo | aes-gcm | 0.10.3 | Apache-2.0 OR MIT |
| cargo | aes-kw | 0.3.1 | MIT OR Apache-2.0 |
| cargo | aes | 0.8.4 | MIT OR Apache-2.0 |
| cargo | aes | 0.9.4 | MIT OR Apache-2.0 |
| cargo | aho-corasick | 1.1.5 | Unlicense OR MIT |
| cargo | alloc-no-stdlib | 3.0.0 | BSD-3-Clause |
| cargo | alloc-stdlib | 0.3.0 | BSD-3-Clause |
| cargo | anyhow | 1.0.105 | MIT OR Apache-2.0 |
| cargo | arboard | 3.7.0 | MIT OR Apache-2.0 |
| cargo | argon2 | 0.6.0 | MIT OR Apache-2.0 |
| cargo | arrayvec | 0.7.9 | MIT OR Apache-2.0 |
| cargo | base16ct | 1.0.0 | Apache-2.0 OR MIT |
| cargo | base64 | 0.23.1 | MIT OR Apache-2.0 |
| cargo | base64ct | 1.8.3 | Apache-2.0 OR MIT |
| cargo | bcrypt | 0.19.3 | MIT |
| cargo | bit-set | 0.11.1 | Apache-2.0 OR MIT |
| cargo | bit-vec | 0.10.2 | Apache-2.0 OR MIT |
| cargo | bitflags | 2.13.2 | MIT OR Apache-2.0 |
| cargo | blake2 | 0.11.0 | MIT OR Apache-2.0 |
| cargo | blake3 | 1.8.9 | CC0-1.0 OR Apache-2.0 OR Apache-2.0 WITH LLVM-exception |
| cargo | block-buffer | 0.12.2 | MIT OR Apache-2.0 |
| cargo | block2 | 0.6.2 | MIT |
| cargo | blowfish | 0.10.0 | MIT OR Apache-2.0 |
| cargo | brotli-decompressor | 6.4.2 | BSD-3-Clause/MIT |
| cargo | brotli | 9.1.5 | BSD-3-Clause AND MIT |
| cargo | bytemuck | 1.25.2 | Zlib OR Apache-2.0 OR MIT |
| cargo | byteorder-lite | 0.1.0 | Unlicense OR MIT |
| cargo | byteorder | 1.5.1 | Unlicense OR MIT |
| cargo | bytes | 1.12.2 | MIT |
| cargo | camino | 1.2.6 | MIT OR Apache-2.0 |
| cargo | cargo-platform | 0.3.3 | MIT OR Apache-2.0 |
| cargo | cargo_metadata | 0.23.1 | MIT |
| cargo | cfb | 0.14.0 | MIT |
| cargo | cfg-if | 1.0.5 | MIT OR Apache-2.0 |
| cargo | chacha20 | 0.9.1 | Apache-2.0 OR MIT |
| cargo | chacha20poly1305 | 0.10.1 | Apache-2.0 OR MIT |
| cargo | cipher | 0.4.4 | MIT OR Apache-2.0 |
| cargo | cipher | 0.5.2 | MIT OR Apache-2.0 |
| cargo | clipboard-win | 5.5.0 | BSL-1.0 |
| cargo | cmov | 0.5.4 | Apache-2.0 OR MIT |
| cargo | const-oid | 0.10.3 | Apache-2.0 OR MIT |
| cargo | constant_time_eq | 0.6.2 | CC0-1.0 OR MIT-0 OR Apache-2.0 |
| cargo | cookie | 0.18.4 | MIT OR Apache-2.0 |
| cargo | core-foundation-sys | 0.8.7 | MIT OR Apache-2.0 |
| cargo | core-foundation | 0.10.1 | MIT OR Apache-2.0 |
| cargo | core-graphics-types | 0.2.0 | MIT OR Apache-2.0 |
| cargo | core-graphics | 0.25.0 | MIT OR Apache-2.0 |
| cargo | cpubits | 0.1.1 | MIT OR Apache-2.0 |
| cargo | cpufeatures | 0.2.17 | MIT OR Apache-2.0 |
| cargo | cpufeatures | 0.3.2 | MIT OR Apache-2.0 |
| cargo | crc32fast | 1.5.6 | MIT OR Apache-2.0 |
| cargo | crossbeam-channel | 0.5.17 | MIT OR Apache-2.0 |
| cargo | crossbeam-utils | 0.8.23 | MIT OR Apache-2.0 |
| cargo | crypt-io | 1.12.0 | Apache-2.0 OR MIT |
| cargo | crypto-common | 0.1.7 | MIT OR Apache-2.0 |
| cargo | crypto-common | 0.2.2 | MIT OR Apache-2.0 |
| cargo | cssparser-macros | 0.7.1 | MPL-2.0 |
| cargo | cssparser | 0.38.0 | MPL-2.0 |
| cargo | ctor | 1.0.14 | Apache-2.0 OR MIT |
| cargo | ctr | 0.9.2 | MIT OR Apache-2.0 |
| cargo | ctutils | 0.4.9 | Apache-2.0 OR MIT |
| cargo | curve25519-dalek-derive | 0.1.1 | MIT/Apache-2.0 |
| cargo | curve25519-dalek | 5.1.0 | BSD-3-Clause |
| cargo | darling | 0.24.1 | MIT |
| cargo | darling_core | 0.24.1 | MIT |
| cargo | darling_macro | 0.24.1 | MIT |
| cargo | deranged | 0.5.9 | MIT OR Apache-2.0 |
| cargo | derive_more-impl | 2.1.1 | MIT |
| cargo | derive_more | 2.1.1 | MIT |
| cargo | digest | 0.11.3 | MIT OR Apache-2.0 |
| cargo | dirs-sys | 0.5.0 | MIT OR Apache-2.0 |
| cargo | dirs | 7.0.0 | MIT OR Apache-2.0 |
| cargo | dispatch2 | 0.3.1 | Zlib OR Apache-2.0 OR MIT |
| cargo | displaydoc | 0.2.7 | MIT OR Apache-2.0 |
| cargo | dom_query | 0.30.0 | MIT |
| cargo | dpi | 0.1.2 | Apache-2.0 AND MIT |
| cargo | dtoa-short | 0.3.5 | MPL-2.0 |
| cargo | dtoa | 1.0.11 | MIT OR Apache-2.0 |
| cargo | dunce | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 |
| cargo | dyn-clone | 1.0.20 | MIT OR Apache-2.0 |
| cargo | ed25519-dalek | 3.0.0 | BSD-3-Clause |
| cargo | ed25519 | 3.0.0 | Apache-2.0 OR MIT |
| cargo | embed_plist | 1.2.2 | MIT OR Apache-2.0 |
| cargo | equivalent | 1.0.3 | Apache-2.0 OR MIT |
| cargo | erased-serde | 0.4.11 | MIT OR Apache-2.0 |
| cargo | errno | 0.3.15 | MIT OR Apache-2.0 |
| cargo | error-code | 3.4.0 | BSL-1.0 |
| cargo | fastrand | 2.5.0 | Apache-2.0 OR MIT |
| cargo | fax | 0.2.7 | MIT |
| cargo | fdeflate | 0.3.7 | MIT OR Apache-2.0 |
| cargo | flate2 | 1.1.11 | MIT OR Apache-2.0 |
| cargo | fnv | 1.0.7 | Apache-2.0 / MIT |
| cargo | foldhash | 0.2.0 | Zlib |
| cargo | foreign-types-macros | 0.2.4 | MIT/Apache-2.0 |
| cargo | foreign-types-shared | 0.3.1 | MIT/Apache-2.0 |
| cargo | foreign-types | 0.5.0 | MIT/Apache-2.0 |
| cargo | form_urlencoded | 1.2.3 | MIT OR Apache-2.0 |
| cargo | generic-array | 0.14.7 | MIT |
| cargo | getrandom | 0.2.17 | MIT OR Apache-2.0 |
| cargo | getrandom | 0.3.4 | MIT OR Apache-2.0 |
| cargo | getrandom | 0.4.4 | MIT OR Apache-2.0 |
| cargo | ghash | 0.5.1 | Apache-2.0 OR MIT |
| cargo | glob | 0.3.4 | MIT OR Apache-2.0 |
| cargo | global-hotkey | 0.8.0 | Apache-2.0 OR MIT |
| cargo | half | 2.7.1 | MIT OR Apache-2.0 |
| cargo | hashbrown | 0.12.3 | MIT OR Apache-2.0 |
| cargo | hashbrown | 0.17.2 | MIT OR Apache-2.0 |
| cargo | heck | 0.5.0 | MIT OR Apache-2.0 |
| cargo | hmac | 0.13.0 | MIT OR Apache-2.0 |
| cargo | html5ever | 0.40.1 | MIT OR Apache-2.0 |
| cargo | http | 1.6.0 | MIT OR Apache-2.0 |
| cargo | hybrid-array | 0.4.16 | MIT OR Apache-2.0 |
| cargo | ico | 0.6.0 | MIT |
| cargo | icu_collections | 2.4.0 | Unicode-3.0 |
| cargo | icu_locale_core | 2.4.0 | Unicode-3.0 |
| cargo | icu_normalizer | 2.4.0 | Unicode-3.0 |
| cargo | icu_normalizer_data | 2.4.0 | Unicode-3.0 |
| cargo | icu_properties | 2.4.0 | Unicode-3.0 |
| cargo | icu_properties_data | 2.4.0 | Unicode-3.0 |
| cargo | icu_provider | 2.4.0 | Unicode-3.0 |
| cargo | ident_case | 1.0.1 | MIT/Apache-2.0 |
| cargo | idna | 1.1.0 | MIT OR Apache-2.0 |
| cargo | idna_adapter | 1.2.2 | Apache-2.0 OR MIT |
| cargo | image | 0.25.10 | MIT OR Apache-2.0 |
| cargo | indexmap | 1.9.3 | Apache-2.0 OR MIT |
| cargo | indexmap | 2.15.0 | Apache-2.0 OR MIT |
| cargo | infer | 0.22.0 | MIT |
| cargo | inout | 0.1.4 | MIT OR Apache-2.0 |
| cargo | inout | 0.2.6 | MIT OR Apache-2.0 |
| cargo | itoa | 1.0.19 | MIT OR Apache-2.0 |
| cargo | json-patch | 5.0.0 | MIT/Apache-2.0 |
| cargo | jsonptr | 0.8.2 | MIT OR Apache-2.0 |
| cargo | keyboard-types | 0.7.0 | MIT OR Apache-2.0 |
| cargo | keyboard-types | 0.8.3 | MIT OR Apache-2.0 |
| cargo | libc | 0.2.191 | MIT OR Apache-2.0 |
| cargo | litemap | 0.8.3 | Unicode-3.0 |
| cargo | lock_api | 0.4.14 | MIT OR Apache-2.0 |
| cargo | log | 0.4.35 | MIT OR Apache-2.0 |
| cargo | markup5ever | 0.40.0 | MIT OR Apache-2.0 |
| cargo | md-5 | 0.11.0 | MIT OR Apache-2.0 |
| cargo | memchr | 2.8.4 | Unlicense OR MIT |
| cargo | mime | 0.3.18 | MIT OR Apache-2.0 |
| cargo | miniz_oxide | 0.8.9 | MIT OR Zlib OR Apache-2.0 |
| cargo | miniz_oxide | 0.9.1 | MIT OR Zlib OR Apache-2.0 |
| cargo | moxcms | 0.8.2 | BSD-3-Clause OR Apache-2.0 |
| cargo | muda | 0.22.2 | Apache-2.0 OR MIT |
| cargo | new_debug_unreachable | 1.0.6 | MIT |
| cargo | num-conv | 0.2.2 | MIT OR Apache-2.0 |
| cargo | num-traits | 0.2.19 | MIT OR Apache-2.0 |
| cargo | objc2-app-kit | 0.3.2 | Zlib OR Apache-2.0 OR MIT |
| cargo | objc2-core-foundation | 0.3.2 | Zlib OR Apache-2.0 OR MIT |
| cargo | objc2-core-graphics | 0.3.2 | Zlib OR Apache-2.0 OR MIT |
| cargo | objc2-encode | 4.1.0 | MIT |
| cargo | objc2-exception-helper | 0.1.1 | Zlib OR Apache-2.0 OR MIT |
| cargo | objc2-foundation | 0.3.2 | MIT |
| cargo | objc2-quartz-core | 0.3.2 | Zlib OR Apache-2.0 OR MIT |
| cargo | objc2-uniform-type-identifiers | 0.3.2 | Zlib OR Apache-2.0 OR MIT |
| cargo | objc2-web-kit | 0.3.2 | Zlib OR Apache-2.0 OR MIT |
| cargo | objc2 | 0.6.5 | MIT |
| cargo | once_cell | 1.21.4 | MIT OR Apache-2.0 |
| cargo | opaque-debug | 0.3.1 | MIT OR Apache-2.0 |
| cargo | option-ext | 0.2.0 | MPL-2.0 |
| cargo | parking_lot | 0.12.5 | MIT OR Apache-2.0 |
| cargo | parking_lot_core | 0.9.12 | MIT OR Apache-2.0 |
| cargo | password-hash | 0.6.1 | MIT OR Apache-2.0 |
| cargo | pbkdf2 | 0.13.0 | MIT OR Apache-2.0 |
| cargo | percent-encoding | 2.3.2 | MIT OR Apache-2.0 |
| cargo | phc | 0.6.1 | Apache-2.0 OR MIT |
| cargo | phf | 0.14.0 | MIT |
| cargo | phf_generator | 0.14.0 | MIT |
| cargo | phf_macros | 0.14.0 | MIT |
| cargo | phf_shared | 0.14.0 | MIT |
| cargo | pin-project-lite | 0.2.19 | Apache-2.0 OR MIT |
| cargo | plist | 1.10.5 | MIT |
| cargo | png | 0.18.1 | MIT OR Apache-2.0 |
| cargo | poly1305 | 0.8.0 | Apache-2.0 OR MIT |
| cargo | polyval | 0.6.2 | Apache-2.0 OR MIT |
| cargo | potential_utf | 0.1.6 | Unicode-3.0 |
| cargo | powerfmt | 0.2.1 | MIT OR Apache-2.0 |
| cargo | precomputed-hash | 0.1.1 | MIT |
| cargo | proc-macro2 | 1.0.107 | MIT OR Apache-2.0 |
| cargo | pxfm | 0.2.2 | BSD-3-Clause OR Apache-2.0 |
| cargo | quick-error | 2.0.1 | MIT/Apache-2.0 |
| cargo | quick-xml | 0.42.0 | MIT |
| cargo | quote | 1.0.47 | MIT OR Apache-2.0 |
| cargo | rand_core | 0.6.4 | MIT OR Apache-2.0 |
| cargo | raw-window-handle | 0.6.2 | MIT OR Apache-2.0 OR Zlib |
| cargo | regex-automata | 0.4.19 | MIT OR Apache-2.0 |
| cargo | regex-syntax | 0.8.12 | MIT OR Apache-2.0 |
| cargo | regex | 1.13.2 | MIT OR Apache-2.0 |
| cargo | rfd | 0.18.0 | MIT |
| cargo | rustc-hash | 2.1.4 | Apache-2.0 OR MIT |
| cargo | rustix | 1.1.6 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT |
| cargo | same-file | 1.0.6 | Unlicense/MIT |
| cargo | schemars | 0.8.22 | MIT |
| cargo | schemars_derive | 0.8.22 | MIT |
| cargo | scopeguard | 1.2.0 | MIT OR Apache-2.0 |
| cargo | selectors | 0.41.0 | MPL-2.0 |
| cargo | semver | 1.0.28 | MIT OR Apache-2.0 |
| cargo | serde-untagged | 0.1.9 | MIT OR Apache-2.0 |
| cargo | serde | 1.0.230 | MIT OR Apache-2.0 |
| cargo | serde_core | 1.0.230 | MIT OR Apache-2.0 |
| cargo | serde_derive | 1.0.230 | MIT OR Apache-2.0 |
| cargo | serde_derive_internals | 0.29.1 | MIT OR Apache-2.0 |
| cargo | serde_json | 1.0.157 | MIT OR Apache-2.0 |
| cargo | serde_repr | 0.1.21 | MIT OR Apache-2.0 |
| cargo | serde_spanned | 1.1.3 | MIT OR Apache-2.0 |
| cargo | serde_with | 3.25.0 | MIT OR Apache-2.0 |
| cargo | serde_with_macros | 3.25.0 | MIT OR Apache-2.0 |
| cargo | serialize-to-javascript-impl | 0.1.2 | MIT OR Apache-2.0 |
| cargo | serialize-to-javascript | 0.1.2 | MIT OR Apache-2.0 |
| cargo | servo_arc | 0.5.0 | MIT OR Apache-2.0 |
| cargo | sha1 | 0.11.0 | MIT OR Apache-2.0 |
| cargo | sha2 | 0.11.3 | MIT OR Apache-2.0 |
| cargo | signature | 3.0.0 | Apache-2.0 OR MIT |
| cargo | simd-adler32 | 0.3.10 | MIT |
| cargo | siphasher | 1.0.5 | MIT OR Apache-2.0 |
| cargo | smallvec | 1.16.6 | MIT OR Apache-2.0 |
| cargo | stable_deref_trait | 1.2.1 | MIT OR Apache-2.0 |
| cargo | string_cache | 0.11.0 | MIT OR Apache-2.0 |
| cargo | strsim | 0.11.1 | MIT |
| cargo | subtle | 2.6.1 | BSD-3-Clause |
| cargo | syn | 2.0.119 | MIT OR Apache-2.0 |
| cargo | syn | 3.0.10 | MIT OR Apache-2.0 |
| cargo | synstructure | 0.14.0 | MIT |
| cargo | tao | 0.38.0 | Apache-2.0 |
| cargo | tauri-codegen | 2.8.1 | Apache-2.0 OR MIT |
| cargo | tauri-macros | 2.8.1 | Apache-2.0 OR MIT |
| cargo | tauri-plugin-clipboard-manager | 2.5.0 | Apache-2.0 OR MIT |
| cargo | tauri-plugin-dialog | 2.9.0 | Apache-2.0 OR MIT |
| cargo | tauri-plugin-fs | 2.8.0 | Apache-2.0 OR MIT |
| cargo | tauri-plugin-global-shortcut | 2.4.1 | Apache-2.0 OR MIT |
| cargo | tauri-runtime-wry | 2.14.0 | Apache-2.0 OR MIT |
| cargo | tauri-runtime | 2.13.1 | Apache-2.0 OR MIT |
| cargo | tauri-utils | 2.11.1 | Apache-2.0 OR MIT |
| cargo | tauri | 2.13.1 | Apache-2.0 OR MIT |
| cargo | tempfile | 3.27.0 | MIT OR Apache-2.0 |
| cargo | tendril | 0.5.1 | MIT OR Apache-2.0 |
| cargo | thiserror-impl | 2.0.21 | MIT OR Apache-2.0 |
| cargo | thiserror | 2.0.21 | MIT OR Apache-2.0 |
| cargo | tiff | 0.11.3 | MIT |
| cargo | time-core | 0.1.9 | MIT OR Apache-2.0 |
| cargo | time-macros | 0.2.32 | MIT OR Apache-2.0 |
| cargo | time | 0.3.55 | MIT OR Apache-2.0 |
| cargo | tinystr | 0.8.5 | Unicode-3.0 |
| cargo | tokio | 1.54.2 | MIT |
| cargo | toml | 1.2.3+spec-1.1.0 | MIT OR Apache-2.0 |
| cargo | toml_datetime | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 |
| cargo | toml_parser | 1.1.7+spec-1.1.0 | MIT OR Apache-2.0 |
| cargo | toml_writer | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 |
| cargo | typeid | 1.0.3 | MIT OR Apache-2.0 |
| cargo | typenum | 1.20.1 | MIT OR Apache-2.0 |
| cargo | unicode-ident | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 |
| cargo | unicode-segmentation | 1.14.0 | MIT OR Apache-2.0 |
| cargo | universal-hash | 0.5.1 | MIT OR Apache-2.0 |
| cargo | url | 2.5.9 | MIT OR Apache-2.0 |
| cargo | urlpattern | 0.6.0 | MIT |
| cargo | utf8_iter | 1.1.0 | Apache-2.0 OR MIT |
| cargo | utf_types | 1.0.0 | Apache-2.0 OR MIT |
| cargo | uuid | 1.29.3 | Apache-2.0 OR MIT |
| cargo | walkdir | 2.5.1 | Unlicense/MIT |
| cargo | web-time | 1.1.0 | MIT OR Apache-2.0 |
| cargo | web_atoms | 0.3.0 | MIT OR Apache-2.0 |
| cargo | webview2-com-macros | 0.8.1 | MIT |
| cargo | webview2-com-sys | 0.39.1 | MIT |
| cargo | webview2-com | 0.39.1 | MIT |
| cargo | weezl | 0.1.12 | MIT OR Apache-2.0 |
| cargo | winapi-util | 0.1.11 | Unlicense OR MIT |
| cargo | window-vibrancy | 0.8.1 | Apache-2.0 OR MIT |
| cargo | windows-collections | 0.3.2 | MIT OR Apache-2.0 |
| cargo | windows-core | 0.62.2 | MIT OR Apache-2.0 |
| cargo | windows-future | 0.3.2 | MIT OR Apache-2.0 |
| cargo | windows-implement | 0.60.2 | MIT OR Apache-2.0 |
| cargo | windows-interface | 0.59.3 | MIT OR Apache-2.0 |
| cargo | windows-link | 0.101.0 | MIT OR Apache-2.0 |
| cargo | windows-link | 0.2.1 | MIT OR Apache-2.0 |
| cargo | windows-numerics | 0.3.1 | MIT OR Apache-2.0 |
| cargo | windows-result | 0.4.1 | MIT OR Apache-2.0 |
| cargo | windows-strings | 0.5.1 | MIT OR Apache-2.0 |
| cargo | windows-sys | 0.101.0 | MIT OR Apache-2.0 |
| cargo | windows-sys | 0.59.0 | MIT OR Apache-2.0 |
| cargo | windows-sys | 0.61.2 | MIT OR Apache-2.0 |
| cargo | windows-targets | 0.52.6 | MIT OR Apache-2.0 |
| cargo | windows-threading | 0.2.1 | MIT OR Apache-2.0 |
| cargo | windows-version | 0.1.7 | MIT OR Apache-2.0 |
| cargo | windows | 0.62.2 | MIT OR Apache-2.0 |
| cargo | windows_x86_64_msvc | 0.52.6 | MIT OR Apache-2.0 |
| cargo | winnow | 1.0.5 | MIT |
| cargo | writeable | 0.6.4 | Unicode-3.0 |
| cargo | wry | 0.58.2 | Apache-2.0 OR MIT |
| cargo | yoke-derive | 0.8.4 | Unicode-3.0 |
| cargo | yoke | 0.8.4 | Unicode-3.0 |
| cargo | zerocopy-derive | 0.8.66 | BSD-2-Clause OR Apache-2.0 OR MIT |
| cargo | zerocopy | 0.8.66 | BSD-2-Clause OR Apache-2.0 OR MIT |
| cargo | zerofrom-derive | 0.1.8 | Unicode-3.0 |
| cargo | zerofrom | 0.1.8 | Unicode-3.0 |
| cargo | zeroize | 1.9.2 | Apache-2.0 OR MIT |
| cargo | zeroize_derive | 1.5.0 | Apache-2.0 OR MIT |
| cargo | zerotrie | 0.2.5 | Unicode-3.0 |
| cargo | zerovec-derive | 0.11.7 | Unicode-3.0 |
| cargo | zerovec | 0.11.9 | Unicode-3.0 |
| cargo | zmij | 1.0.23 | MIT |
| cargo | zune-core | 0.5.4 | MIT OR Apache-2.0 OR Zlib |
| cargo | zune-jpeg | 0.5.15 | MIT OR Apache-2.0 OR Zlib |
| npm | @codemirror/autocomplete | 6.20.4 | MIT |
| npm | @codemirror/commands | 6.11.2 | MIT |
| npm | @codemirror/lang-css | 6.3.1 | MIT |
| npm | @codemirror/lang-html | 6.4.12 | MIT |
| npm | @codemirror/lang-javascript | 6.2.5 | MIT |
| npm | @codemirror/lang-json | 6.0.2 | MIT |
| npm | @codemirror/lang-markdown | 6.5.3 | MIT |
| npm | @codemirror/lang-sass | 6.0.2 | MIT |
| npm | @codemirror/lang-sql | 6.10.0 | MIT |
| npm | @codemirror/lang-xml | 6.1.0 | MIT |
| npm | @codemirror/lang-yaml | 6.1.4 | MIT |
| npm | @codemirror/language | 6.13.1 | MIT |
| npm | @codemirror/lint | 6.9.8 | MIT |
| npm | @codemirror/state | 6.7.6 | MIT |
| npm | @codemirror/streamparser | 6.0.0 | MIT |
| npm | @codemirror/view | 6.44.3 | MIT |
| npm | @dmsnell/diff-match-patch | 1.1.0 | Apache-2.0 |
| npm | @faker-js/faker | 10.6.0 | MIT |
| npm | @lezer/common | 1.5.7 | MIT |
| npm | @lezer/css | 1.3.9 | MIT |
| npm | @lezer/highlight | 1.2.5 | MIT |
| npm | @lezer/html | 1.3.14 | MIT |
| npm | @lezer/javascript | 1.5.8 | MIT |
| npm | @lezer/json | 1.0.3 | MIT |
| npm | @lezer/lr | 1.4.13 | MIT |
| npm | @lezer/markdown | 1.8.3 | MIT |
| npm | @lezer/sass | 1.1.0 | MIT |
| npm | @lezer/xml | 1.0.7 | MIT |
| npm | @lezer/yaml | 1.1.0 | MIT |
| npm | @marijn/find-cluster-break | 1.0.4 | MIT |
| npm | @noble/hashes | 2.5.0 | MIT |
| npm | @nodable/entities | 3.1.0 | MIT |
| npm | @radix-ui/react-compose-refs | 1.1.7 | MIT |
| npm | @radix-ui/react-context | 1.3.2 | MIT |
| npm | @radix-ui/react-dialog | 1.3.4 | MIT |
| npm | @radix-ui/react-dismissable-layer | 1.2.4 | MIT |
| npm | @radix-ui/react-focus-guards | 1.2.2 | MIT |
| npm | @radix-ui/react-focus-scope | 1.3.4 | MIT |
| npm | @radix-ui/react-id | 1.1.6 | MIT |
| npm | @radix-ui/react-portal | 1.2.3 | MIT |
| npm | @radix-ui/react-presence | 1.1.13 | MIT |
| npm | @radix-ui/react-primitive | 2.2.3 | MIT |
| npm | @radix-ui/react-slot | 1.5.3 | MIT |
| npm | @radix-ui/react-use-callback-ref | 1.1.7 | MIT |
| npm | @radix-ui/react-use-controllable-state | 1.3.3 | MIT |
| npm | @radix-ui/react-use-effect-event | 0.0.7 | MIT |
| npm | @radix-ui/react-use-layout-effect | 1.1.6 | MIT |
| npm | @radix-ui/utils | 0.0.5 | MIT |
| npm | @tauri-apps/api | 2.13.0 | Apache-2.0 OR MIT |
| npm | @tauri-apps/plugin-clipboard-manager | 2.5.0 | MIT OR Apache-2.0 |
| npm | @tauri-apps/plugin-global-shortcut | 2.4.1 | MIT OR Apache-2.0 |
| npm | @types/react-dom | 19.3.0 | MIT |
| npm | @types/react | 19.3.3 | MIT |
| npm | @types/trusted-types | 2.0.7 | MIT |
| npm | @zxcvbn-ts/core | 4.3.0 | MIT |
| npm | @zxcvbn-ts/dictionary-compression | 3.0.1 | MIT |
| npm | @zxcvbn-ts/language-common | 4.2.0 | MIT |
| npm | @zxcvbn-ts/language-en | 4.1.2 | MIT |
| npm | ajv-formats | 3.0.1 | MIT |
| npm | ajv | 8.20.0 | MIT |
| npm | ansi-regex | 5.0.1 | MIT |
| npm | ansi-styles | 4.3.0 | MIT |
| npm | anynum | 1.0.1 | MIT |
| npm | argparse | 2.0.1 | Python-2.0 |
| npm | argparse | 3.0.4 | PSF-2.0 |
| npm | camelcase | 5.3.1 | MIT |
| npm | change-case | 5.4.4 | MIT |
| npm | class-variance-authority | 0.7.1 | Apache-2.0 |
| npm | cliui | 6.0.0 | ISC |
| npm | clsx | 2.1.1 | MIT |
| npm | color-convert | 2.0.1 | MIT |
| npm | color-name | 1.1.4 | MIT |
| npm | commander | 2.20.3 | MIT |
| npm | crelt | 1.0.7 | MIT |
| npm | croner | 11.1.0 | MIT |
| npm | cronstrue | 3.69.0 | MIT |
| npm | csstype | 3.2.4 | MIT |
| npm | culori | 4.0.2 | MIT |
| npm | decamelize | 1.2.0 | MIT |
| npm | detect-node-es | 1.1.0 | MIT |
| npm | diff | 9.0.0 | BSD-3-Clause |
| npm | dijkstrajs | 1.0.3 | MIT |
| npm | discontinuous-range | 1.0.0 | MIT |
| npm | dompurify | 3.5.1 | (MPL-2.0 OR Apache-2.0) |
| npm | emoji-regex | 8.0.0 | MIT |
| npm | entities | 8.1.0 | BSD-2-Clause |
| npm | entities | 9.0.0 | BSD-2-Clause |
| npm | fast-deep-equal | 3.1.3 | MIT |
| npm | fast-uri | 3.1.9 | BSD-3-Clause |
| npm | fast-xml-builder | 1.3.2 | MIT |
| npm | fast-xml-parser | 5.12.1 | MIT |
| npm | fastest-levenshtein | 1.0.16 | MIT |
| npm | find-up | 4.1.0 | MIT |
| npm | fuse.js | 7.5.0 | Apache-2.0 |
| npm | get-caller-file | 2.0.5 | ISC |
| npm | get-nonce | 1.0.1 | MIT |
| npm | he | 2.0.0 | MIT |
| npm | highlight.js | 11.13.0 | BSD-3-Clause |
| npm | is-fullwidth-code-point | 3.0.0 | MIT |
| npm | is-unsafe | 2.0.3 | MIT |
| npm | jose | 6.3.1 | MIT |
| npm | js-base64 | 3.9.10 | BSD-3-Clause |
| npm | json-schema-traverse | 1.0.0 | MIT |
| npm | jsonc-parser | 3.3.1 | MIT |
| npm | jsondiffpatch | 0.7.7 | MIT |
| npm | jsonpath-rfc9535 | 1.3.0 | Apache-2.0 |
| npm | linkify-it | 6.1.2 | MIT |
| npm | locate-path | 5.0.0 | MIT |
| npm | lucide-react | 1.91.0 | ISC |
| npm | luxon | 3.7.2 | MIT |
| npm | markdown-it | 15.1.0 | MIT |
| npm | mdurl | 2.1.0 | MIT |
| npm | moo | 0.5.3 | BSD-3-Clause |
| npm | nanoid | 3.3.20 | MIT |
| npm | nearley | 2.20.1 | MIT |
| npm | p-limit | 2.3.0 | MIT |
| npm | p-locate | 4.1.0 | MIT |
| npm | p-try | 2.2.0 | MIT |
| npm | papaparse | 5.7.2 | MIT |
| npm | parse5 | 8.1.1 | MIT |
| npm | path-exists | 4.0.0 | MIT |
| npm | path-expression-matcher | 1.6.2 | MIT |
| npm | picocolors | 1.1.1 | ISC |
| npm | pngjs | 5.0.0 | MIT |
| npm | postcss-scss | 4.0.9 | MIT |
| npm | postcss | 8.5.35 | MIT |
| npm | prettier | 3.10.3 | MIT |
| npm | punycode.js | 2.3.1 | MIT |
| npm | qrcode | 1.5.4 | MIT |
| npm | railroad-diagrams | 1.0.0 | CC0-1.0 |
| npm | randexp | 0.4.6 | MIT |
| npm | react-dom | 19.3.1 | MIT |
| npm | react-remove-scroll-bar | 2.3.9 | MIT |
| npm | react-remove-scroll | 2.7.2 | MIT |
| npm | react-style-singleton | 2.2.3 | MIT |
| npm | react | 19.3.1 | MIT |
| npm | require-directory | 2.1.1 | MIT |
| npm | require-from-string | 2.0.2 | MIT |
| npm | require-main-filename | 2.0.0 | ISC |
| npm | ret | 0.1.15 | MIT |
| npm | saxes | 6.0.0 | ISC |
| npm | scheduler | 0.28.0 | MIT |
| npm | set-blocking | 2.0.0 | ISC |
| npm | source-map-js | 1.3.0 | BSD-3-Clause |
| npm | sql-formatter | 15.10.1 | MIT |
| npm | string-width | 4.2.3 | MIT |
| npm | strip-ansi | 6.0.1 | MIT |
| npm | strnum | 2.5.1 | MIT |
| npm | style-mod | 4.1.5 | MIT |
| npm | tailwind-merge | 3.7.3 | MIT |
| npm | tslib | 2.9.1 | 0BSD |
| npm | uc.micro | 3.0.0 | MIT |
| npm | ulid | 3.0.2 | MIT |
| npm | use-callback-ref | 1.3.3 | MIT |
| npm | use-sidecar | 1.1.3 | MIT |
| npm | uuid | 14.0.3 | MIT |
| npm | w3c-keyname | 2.2.8 | MIT |
| npm | which-module | 2.0.1 | ISC |
| npm | wrap-ansi | 6.2.0 | MIT |
| npm | xml-formatter | 3.7.1 | MIT |
| npm | xml-naming | 0.3.1 | MIT |
| npm | xml-parser-xo | 4.1.7 | MIT |
| npm | xmlchars | 2.2.0 | MIT |
| npm | y18n | 4.0.3 | ISC |
| npm | yaml | 2.9.1 | ISC |
| npm | yargs-parser | 18.1.3 | ISC |
| npm | yargs | 15.4.1 | MIT |
