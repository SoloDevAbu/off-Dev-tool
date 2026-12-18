# Security model for 1.6

These tools process local inputs on a trusted desktop. They do not establish identity, store keys, recover passwords, contact a server or protect against a compromised machine. Verify the source of a public key or expected checksum independently. A matching unkeyed checksum alone does not authenticate a file. No independent security audit or regulatory certification is claimed.

## Credentials and work limits

- Passwords are single-line UTF-8, 1–1,024 bytes without normalization. The recommended password hash is Argon2id v19 in PHC form. Defaults are 64 MiB, three passes, one lane and 32 bytes. Accepted costs are 19–128 MiB and 2–6 passes. Verification accepts 1–4 lanes and 16–64 output bytes. Imported hashes outside the supported profile are rejected before running the password function.
- bcrypt generates 2b at cost 12 by default, selectable from 10–14. Legacy verification accepts 2a, 2b and 2y at costs 4–14. Both directions reject NUL and anything longer than 72 UTF-8 bytes, including multibyte text. Hashing generates a new 16-byte OS-random salt. Verification uses library password verification functions.
- Derivation supports Argon2id with one lane or PBKDF2-HMAC with SHA-256 at 600,000–2,000,000 iterations or SHA-512 at 210,000–2,000,000. Output is 16–64 bytes, encoded in hex or standard Base64. A blank salt generates 16 random bytes. A supplied hex salt must encode 16–64 bytes. Record the returned salt and all parameters to reproduce the key. Use fresh salts for separate purposes.

## Encryption profiles

- Compact JWE follows RFC 7516 and RFC 7518. The protected header includes the required numeric version field `v` equal to 1, `alg` and `enc`. The exact encoded header is authenticated. Supported content algorithms are A256GCM, C20P and XC20P. The ChaCha identifiers use the JOSE draft conventions and have limited support in external tools. Five unpadded Base64url segments carry the message. Optional Hex or Base64 wraps the entire compact ASCII serialization. The outer encoding is not encryption.
- Password mode uses PBES2-HS512+A256KW with a fresh 16-byte p2s, p2c fixed at 210,000 and a random 256-bit content key per message. Raw mode uses dir with a 32-byte key. Use a strong password to resist offline guessing. Do not use a password as a raw key.
- Rust obtains fresh random bytes from the OS with getrandom and rejects failures. Compact IVs are 96 bits for AES-GCM and ChaCha20-Poly1305, 192 bits for XChaCha20-Poly1305. Tags are 128 bits. There is no user IV setting. Random uniqueness is probabilistic, with no persistent usage counter across installations. Never reuse a nonce with a key. Use a new key per purpose, rotate keys well before large message counts and keep raw keys separate across algorithms and formats.
- Compact text and encoded text each have a 1 MiB limit. Compact files allow 8 MiB plaintext and up to 24 MiB encoded input. For larger files select raw-key binary streaming. This uses the published [crypt-io 1.12.0 stream format](https://docs.rs/crate/crypt-io/1.12.0/source/docs/FILE_FORMAT.md), version 2 only. The crate handles the random 32-byte salt, HKDF-SHA256 file subkey and nonce prefix, frame counters, authenticated chunks and final frame. Chunk sizes over 1 MiB are rejected. The format is less widely deployed than JWE. Keep a compatible reader and test recovery. No independent review of this integration was identified.
- The picker runs in Rust. Compact plaintext is returned only on successful authentication. Streamed decryption checks the entire file including finalization before staging output, then authenticates again during the write. Use stable, trusted local directories and do not change sources during processing. Successful encryption, decryption and secret key exports publish a new file without replacing an existing name. Normal errors and cancellation drop temporary files. A crash or filesystem snapshot may retain staged data.

## Signatures and checksums

Ed25519 uses a 32-byte private seed, a 32-byte public key and detached 64-byte signatures. Key and signature encodings can be selected separately as hex or standard Base64. PEM, SSH and expanded key pairs are unsupported. Pure Ed25519 supports UTF-8 text and files up to 8 MiB. For larger files choose RFC 8032 Ed25519ph with SHA-512 and an empty context on both sides. The two signature variants are incompatible. Verification uses dalek strict APIs. Signing leaves the content readable.

Desktop BLAKE3 uses the official Rust crate in unkeyed 32-byte mode. Imported files share the streaming checksum pass. Browser preview uses the existing noble hashes worker for BLAKE3. The five Rust-only tools require the desktop app.

## Local data handling

Only preferences and tool IDs go into the store. The security forms use mounted fields, clear on exit and ignore stale responses. Private seed and raw and derived key exports require explicit confirmation. Those files are **unencrypted**. Protect the destination directory and avoid shared drives. Clipboard history, screenshots, exports and OS recent-file lists are outside the application's control. Public sample credentials must never protect actual data.

The Rust job, reply and selected key and message buffers use zeroize on drop. Webview strings, IPC serialization, allocator and library copies, OS swap and crash dumps can retain bytes. Clearing fields does not guarantee physical erasure. One crypto worker admits a job at a time. Cancellation checks run between chunks and around bounded library calls. A running primitive or modal file picker may have to finish before the slot is released. Cancellation cannot recall an already committed file.

## Review and reporting

Cargo.lock pins crate versions. The security additions use permissive redistribution options with attributions in THIRD_PARTY_NOTICES.txt. Recheck RustSec, npm advisories, maintenance and licensing on upgrades. Reference tests include NIST AES-GCM, RFC 8439, XChaCha draft A.1, RFC 8032, official BLAKE3 vectors, upstream password hashes and independent jose, Python hashlib and crypt-io Python fixtures. Test coverage cannot exclude implementation flaws or side channels.

Use private vulnerability reporting on GitHub where enabled, or contact the maintainer privately. Supply a version, platform and a minimal synthetic reproduction. Do not submit actual passwords, tokens, keys or confidential files.

## Phase 8 defensive review

The main webview has local-only capabilities for clipboard operations, global shortcut registration and the window actions needed to restore it. The generic store plugin and four store permissions were removed. No file path is accepted from the renderer for preferences, diagnostics or user-selected files. The application CSP restricts connections to the app origin and local IPC, disables frames, objects, form submission and base URL changes, and permits inline styles for the bundled UI. Markdown disables raw HTML, strips resource-bearing nodes and passes output through the same local allowlist for display and export. Schema loading remains local to its worker.

Desktop preferences retain the legacy toolbox.preferences envelope. Only bounded UI values and registered IDs are written. Malformed or oversized documents (over 64 KiB) are left untouched. Standard exports can replace a regular file chosen explicitly by the user after a complete staged write and sync. The export command rejects unknown names, payloads over 64 MiB and key exports over 1,024 bytes. Private key and encrypted file destinations remain exclusive. Atomic rename cannot guarantee durability across all filesystems or power failures.

Desktop diagnostics use diagnostics.log under the application data directory. Records contain Unix seconds and an enum value for a failed operation. There is no free-form message field. The file is capped at 32 KiB, trimmed on write and never uploaded. The frontend suppresses duplicate events for 30 seconds. Release panic handling after initialization omits the payload and backtrace. Platform crash reporting, browser internals, clipboard managers, third-party code, OS file history and swap remain outside these guarantees. The app provides no remote crash reporter. Production packages exclude the smoke feature and test adapter.

The limits of this review include OS-level traffic attribution, native dialogs, sleep/wake, malicious local filesystem races, independent cryptographic review and physical disk or power loss. Follow RELEASE_CHECKLIST.md before distribution.

## Licensing boundary

Only the system browser handles purchase keys. Desktop Rust receives a public, installation-specific signed code. The verifier bounds input, selects a pinned Ed25519 public key, checks the signature over the original bytes, validates the product, environment, device, plan, validity and tool list, and only then atomically replaces the prior record. The stored order identifier and key suffix cannot authorize account actions. Keep desktop activation and local diagnostics separate from preferences. The webview receives status and entitlement metadata only from native reads.

The external launch command accepts a boolean, with an allowlisted origin and fixed path. The development profile probes loopback only upon that explicit action. No provider SDK, HTTP privileges or arbitrary URI command are granted to the webview. No service credential belongs on the device. The mock test key has no commercial authority. See LICENSING.md for local enforcement, profile cloning, clock rollback and delayed offline revocation risks. Approve the authentication, auditing and secret custody of any future live backend separately.
