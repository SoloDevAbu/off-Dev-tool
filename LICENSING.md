# Desktop licensing · 1.6.0 review

This release uses a local mock checkout. It cannot take money. The ordinary review installer trusts a public test identity. Anyone with the source can issue a development license. Never sell or sign this build.

## Using the desktop app

The trial starts when the desktop first opens. All 41 tools and Text Workspace work for 14 days without a network connection. The footer shows remaining days. Select it or open **Settings → License & Subscription → Manage license**.

1. Start the [mock service](BACKEND_SETUP.md) on the computer where you will open the portal. For a separate offline computer, take only its installation ID to that portal.
2. Select **Purchase license → Open hosted checkout**. Save the purchase key shown once by the mock checkout. Choose **Simulate success** and then **Manage devices**. An existing purchaser can skip checkout.
3. In the app, select **Activate license** and copy the installation ID. Enter that ID and your purchase key in the browser portal. Select **Activate**. Copy the signed response or download the file.
4. Paste the signed response into the app and select **Apply code**, or choose **Import signed file**. Verification is local. A lifetime grant has no refresh deadline.
5. For a lost file, use **Restore license**, then **Restore** in the portal. The same installation consumes no extra seat. Use **Check purchase** to list active IDs if an old computer is unavailable.
6. For transfer, open **Deactivate device**, release the previous ID in the portal, and apply the signed release receipt to the old installation. This rotates its ID and clears paid access. Activate on the new device. If a receipt is misplaced, the same release request can be repeated.

**Connectivity.** Checkout, payment confirmation, new seat allocation, server-side release, restoration and refund processing require access to a portal from some device. The development portal is loopback only. The toolbox opens the default browser only after an explicit click. It passes no key, device ID, tool state or file to the browser. There is no online status check, updater or background payment service in the desktop process. The user can move the signed response between computers. The purchase key stays with the purchaser.

## Expiry and recovery

A trial or fixed subscription ends at the stored Unix deadline. At expiry, open the recovery screen to export available in-memory input, second input, text results and decoded bytes. Save private results before leaving a sensitive form. An already mounted native security form can still export results. Rust rejects new protected operations. Recovery never persists drafts automatically and cannot resurrect a closed session. Preferences and existing files are preserved. Releasing a seat or applying a revocation leaves only any remaining original trial.

A backward clock change beyond five minutes relative to the saved high-water mark suspends time-limited access. Correct the clock and recheck. Observation is coarse to reduce disk writes. Lifetime grants remain usable without a clock refresh. A far-forward jump may consume trial time. No local clock can prove elapsed time on an untrusted computer.

If a signature is invalid, fetch a new response. If the record itself is unreadable, preserve a copy before repair. **Recover damaged record** backs up a readable damaged file of at most 64 KiB, creates a new ID and grants no new trial. For permission errors or a larger record, close the app, back up the application data folder and resolve the file issue first. Use the portal to release an inaccessible old ID and restore on the new one.

## Policy and trust

- `licensing.json` defines product, trial duration, default plan, tools and device count. Use `["*"]` or exact registry IDs. A new offer can override device count, tools and plan on the issuer. For fixed subscriptions supply a positive `termDays` up to 3650. Recurring billing and automatic renewal are outside this phase.
- Rust generates a random 128-bit install ID using OS randomness. No serial number, MAC address, user name or hardware fingerprint is read. The app data directory holds a separate, versioned `license-<mode>.json`. Writes use the existing staged replacement helper.
- Each response has the form `v1.<kid>.<base64url JSON>.<base64url signature>`. Ed25519 signs the exact ASCII first three segments. The verifier uses dalek strict verification before accepting JSON. Never reserialize before verifying. Unknown keys, environments, products, devices, plans, fields, tools and invalid time ranges fail closed. The app limits codes to 8 KiB.
- Installed data consists of public claims, an opaque order ID, a six-character suffix, a signed device-specific assertion and timing metadata. No bearer purchase key, webhook secret, provider credential or issuer private key is stored in the app. The signed statement cannot authenticate a portal request. There is no reusable credential to cache in Keychain or Credential Manager. Any future bearer-token persistence requires OS-native protected storage and a separate security review.
- Only Rust authorizes the native hash and cryptography commands. The React shell gates other tools centrally. Local UI enforcement cannot prevent binary patching. The browser development preview has no desktop identity and cannot activate licenses.
- New seats and revocations are authoritative at the server. An offline computer cannot discover a refund, release or revocation until the signed response is applied. Lost devices, restored backups, copied profiles, concurrent offline copies and trial file deletion cannot be reliably policed offline. The seat count limits issuance. It cannot guarantee concurrent offline usage limits. No periodic check is required or implied.

See [payment contracts](PAYMENT_INTEGRATION.md) and [production controls](PRODUCTION_CONFIGURATION.md).
