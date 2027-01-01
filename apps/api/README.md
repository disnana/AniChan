# AniChan personal data API (optional)

A Cloudflare Worker with a single-owner bearer token and D1 storage. The code and mock tests are ready; cloud resources, service credentials, CORS and an actual API URL must still be configured by the owner before use. It never asks for or stores DMM/ABEMA credentials. Public repository builds use demo catalog only.

## API v1

- `GET /v1/catalog` — reads the private Google Sheet directly, normalizes public work metadata, excludes private interest/notes and credentials. Header names in the current `作品一覧` tab are used; optional `作品ID` and `公式PV` columns are supported. Absent immutable ID, key is SHA-256(title) first 16 hex with `work-` prefix; renaming a title may change its key until an explicit ID is supplied.
- `GET /v1/collection` — returns `{version: 1, collection, revision}`. Initially empty, revision 0.
- `PUT /v1/collection` — replaces the owner's collection only when supplied revision matches the current D1 revision; increment on success, HTTP 409 on conflict. Clients must preview/merge before sending. No silent overwrite.
- All data responses are no-store; browser origins must match exact allowed origins. Native requests can be originless, but still require the bearer.
- Limit: portable 1,000,000 characters, 3,000 works, 8,000 history entries, 200 categories. No API key in a URL, source, exported backup or log.

## Owner-operated setup (not executed)

1. Choose a Cloudflare account/Worker and D1 database, run `schema.sql` to initialize the table. Copy `wrangler.example.toml` to ignored local `wrangler.toml`; replace example IDs and allowed origins.
2. Use a **dedicated** Google Cloud service account with Sheets API enabled and viewer permission on **only the private anime archive sheet**. Do not grant Drive-wide access or share the sheet publicly. When feasible, use workload identity federation instead of long-lived keys; this starter implements Google's standard JWT assertion with a read-only scope.
3. Set the service account JSON as Worker secret `GOOGLE_SERVICE_ACCOUNT_JSON`, not source, and locally generate a new high-entropy random bearer token (at least 32 characters) as Worker secret `ANICHAN_API_TOKEN`. Do not send tokens in chat. Set the actual sheet ID in non-public Worker config. 
4. Deploy the Worker over HTTPS and run an authenticated test from the owner device. CORS must allow exactly the owner's web app origin. Store the API URL and token only in the owner-operated client sync UI. Rotate the bearer and Google key if compromised.
5. Preserve personal local state or JSON backups before syncing the first time. The endpoint is optional; the app remains usable offline with locally stored data.

A deployable example configuration is included; no third-party account or storage was provisioned. Real Sheets, OAuth, D1, CORS and device integration remain unverified until configured.

## Local tests

```sh
npm --prefix apps/api test
```

The tests mock Google network responses and D1 revision operations; the JWT signature is verified with a temporary test key. No user data or cloud credentials are required.

Official guidance: [Google server-to-server OAuth](https://developers.google.com/identity/protocols/oauth2/service-account), [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Cloudflare D1](https://developers.cloudflare.com/d1/).
