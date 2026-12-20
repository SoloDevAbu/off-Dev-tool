# Commercial deployment remains blocked

The 1.6.0 candidate is an unsigned local mock build. Do not distribute it as a commercial license issuer or use a synthetic key for real purchases.

## Public desktop settings

Review the defaults in `licensing.json`. The build consumes the public JSON string `TOOLBOX_LICENSE_PUBLIC` at Rust compile time. Omitting it selects `src-tauri/license.dev.json`. A malformed override fails closed. The protected signing workflow requires the production profile in a GitHub environment variable and checks it before signing. Supply only public data.

```json
{
  "mode": "production",
  "origin": "https://licenses.example.invalid",
  "keys": {"issuer-001": "REPLACE_WITH_32_BYTE_PUBLIC_KEY_IN_UNPADDED_BASE64URL"}
}
```

The example is intentionally unusable. Set mode to sandbox for staging. Use a dedicated HTTPS hostname without path, port or credentials. The browser launch command appends only / or /purchase. Run `node scripts/check-license.mjs sandbox` or `node scripts/check-license.mjs production` before building. Never put private configuration in this variable, in VITE variables, or anywhere in an installer. Confirm a startup and an activated profile on the exact built artifact. Test that the deployment rejects the other environments' grants.

For key rotation, add a new public key under a new ID, distribute updated clients while retaining the old public key, then rotate issuance. Do not reuse IDs. Removing an old key in an upgrade invalidates grants verified by that key. Plan reissuance and recovery before removal. Previously disconnected installations cannot learn about key compromise.

## Production identity approval

The protected environment must supply the exact UTF-8 JSON string in TOOLBOX_LICENSE_PUBLIC. Hash that public string, without reformatting or adding a newline, with SHA-256 and review its lowercase hex digest in scripts/production-policy.json. The current null pin is a hard stop. Confirm ownership, key custody, valid Ed25519 public keys, separate environments and a working portal independently. No automatic trust on first use. Rotate via explicit review and test existing grants. Never place private material in this file. See the [production hold](RELEASE_CHECKLIST.md#automated-production-hold).

## Private service requirements

- Select the provider and approved offer, price, currency and supported countries. Provision distinct sandbox and production merchant IDs, API credentials, webhook verification materials and event endpoints. Use the vendor SDK and independently match purchased items.
- Generate distinct Ed25519 signing identities using an approved custody system. Keep private keys in a restricted secret manager or hardware-backed signer. Configure an explicit key ID and supply only the corresponding public key to desktop builds. The current service accepts a Node private KeyObject. A managed remote signer requires a reviewed adapter and transactional issuance design.
- Supply an authenticated customer portal, HTTPS certificates, redacted operational logging, abuse controls, lost-key recovery, retention policies, secure database storage, migrations and tested rollback. Avoid sending license keys to support logs. Require explicit approval for refunds, license administration and deployment.
- Complete legal review of redistribution, taxes, privacy, retention, product terms, refund rights and offline limitations. Validate the mock-to-sandbox boundary and exercise payment replay and recovery before any live integration.
- Follow RELEASE_CHECKLIST.md for the separate Windows publisher credentials, Apple Developer ID, notarization and protected workflow requirements. License signatures do not replace OS code signing.

No production or sandbox provider is connected. No pricing has been selected. No payment, deployment, signing, publication or merge is authorized by these instructions.
