# Payment and issuance boundaries

No vendor, price or real product is configured. The app opens a fixed portal path. The hosted service owns all checkout integration. Only the development server is runnable in this repository.

## Provider contract

Implement the interface in `backend/provider.mjs` in a separate trusted backend component. Use a stable provider name. Use separate databases, credentials, webhooks and signing keys per environment. Never initialize a live adapter in desktop code or a pull request.

| Operation | Contract |
| --- | --- |
| checkout | Accept an opaque order ID and the server-selected offer. Return the hosted checkout URL. For an asynchronous SDK resolve the returned URL promise in the HTTP adapter. Only allow the provider's approved HTTPS origins. Never include a purchase key in metadata or URLs. |
| verify | Verify the exact bounded raw bytes and signature headers before returning an event. Reject stale timestamps, wrong environment, merchant, offer, amount, currency and transaction status. Use the vendor's SDK and documented replay tolerance. |
| normalized event | Supply order, offer, a stable unique event ID and one of paid, failed, refunded or revoked. Map vendor identifiers to safe, collision-resistant IDs when necessary. The core accepts 1–64 alphanumeric, underscore or dash characters. |
| confirm | Require the high-entropy purchase key. Return payment state and active installation IDs. Protect live recovery with purchaser authentication and rate limits. |
| issue | Require proof of purchase, exact installation ID and activate, restore or release. Allocate the seat and sign inside a serialized transaction. Repeated restoration is idempotent for an active ID. |

Checkout creates a pending order and displays a cryptographically random purchase key once. The database retains a SHA-256 lookup digest and masked suffix. A redirect cannot issue access. Verified payment enables signed issuance on the purchaser's activation request. The service avoids collecting email, card data and device fingerprints. Loss of the purchase key requires a separately approved customer recovery process.

SQLite records event identity by provider and event ID. Duplicate deliveries do not allocate seats or extend subscription validity. Conflicting replays fail. Success can follow a failed attempt. A late failure cannot downgrade a paid order. Refund and revocation terminate the order and disable active seats even if payment arrives later. Previously known devices can obtain a signed revocation through restore. Importing that response clears local paid access. Existing disconnected grants are subject to the limits in LICENSING.md.

## Local mock

The demo posts a synthetic checkout result through the same authenticated event handler. Its process-local HMAC-SHA256 key is randomly generated at startup. A signed timestamp and raw body are verified with Node crypto and a five-minute window. The loopback HTTP webhook endpoint also requires this signature. The demo form can simulate success and failure. For automated refunds, duplicates and revocation use the test-only simulate method in `backend/development.mjs`. There is no public refund or revocation endpoint.

Run `pnpm test:backend` to exercise verified events, invalid signatures, replay, failure, refund, revocation, device limits, transfer, subscriptions, restart and mode separation. Real webhook verification, pricing, taxes, settlement, automated subscription renewal and merchant support have not been tested. No real transactions or checkout accounts are required.
