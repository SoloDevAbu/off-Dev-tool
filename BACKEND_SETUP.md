# Running the separate local portal

Use Node 24 with node:sqlite support. From the repository root run the following.

```sh
pnpm test:backend
pnpm license:mock
```

The mock service uses Node built-ins only. Keep the process running in its own terminal. Visit http://127.0.0.1:47831/purchase or choose Purchase license in the Tauri desktop build. For offline transfer, run the portal on a connected development machine and move only the installation ID and signed file. Use the numeric loopback address. The HTTP server rejects other Host headers and cross-origin form posts. It does not run when the desktop launches. Stop it with Ctrl+C. Reserve port 47831 for automated tests and stop manual mock instances before running the suite.

The default database is `backend/.data/review.sqlite`. It is ignored by Git. Development uses restrictive process permissions where supported. The first launch runs `backend/migrations/001.sql` inside an immediate transaction. Later launches check user_version. Unknown schema versions fail. Foreign keys enforce order relationships. A single writer serializes device allocation and webhook handling. No raw webhook payloads, purchase keys or tool inputs are retained. Back up the closed database before migration. To create a clean local fixture, stop the service and move the data folder aside. Keep the previous database if restoration is needed.

The public synthetic test signing identity is deliberately reproducible in the development backend. It has no commercial authority. The mock process rejects a non-development TOOLBOX_MODE. Generated review licenses survive service restarts. The webhook verifier secret is ephemeral. Do not expose this process via a tunnel, a public Cloud preview, a proxy or an externally reachable interface.

## Deployment design

The service module accepts an environment-specific database path, explicit mode, provider, Ed25519 signing KeyObject, public key ID, server offer and policy. Only a mock HTTP transport is included. Before deployment provide an authenticated production transport, a live provider adapter and approved signing integration. Verify the origin, request size, rate limiting, event signature and authorization before mutating state. Enforce TLS, strict browser protections and redacted error handling. Use a single reliable local SQLite volume with backups for a small single-host installation. Use a transactional shared database with row locking before scaling to multiple writers.

Apply migrations against a restored test copy first. Stop writers, take an encrypted backup, apply changes transactionally, exercise activation and duplicate delivery, then resume traffic. Roll back code and database together without replaying already fulfilled payments. See [production controls](PRODUCTION_CONFIGURATION.md). No infrastructure was deployed.
