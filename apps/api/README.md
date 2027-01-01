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

## Optional Google login (Expo Go and other clients)

Google login is an **identity check only**. The existing dedicated read-only Sheets service account remains responsible for reading the one private anime sheet. The user's Google account is not granted Sheets/Drive scope and the clients never receive a Google access or refresh token. No embedded WebView or custom native callback is needed.

Configuration (owner-operated, not provisioned here):

1. On the Google Cloud project, configure the OAuth consent screen for the owner and create a **Web application** OAuth client. Register exactly `https://YOUR-WORKER-HOST/v1/auth/google/callback` as an authorized redirect URI. If the OAuth application is in testing mode, include the intended owner account in its approved test users. Request only `openid email`.
2. Set these four Worker secrets/private variables, never in source or chat: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_ALLOWED_EMAILS` (one owner email or a comma-separated list of explicitly trusted owner accounts), and `GOOGLE_OAUTH_REDIRECT_URI` (the exact HTTPS callback registered with Google). A missing/invalid setting disables Google login. A verified Gmail address or an address in a verified Google Workspace hosted domain is required; unverified addresses and non-authoritative third-party email identities are rejected. The single collection is shared by the explicitly allowlisted identities. Changing the client ID, redirect URI or email allowlist invalidates existing pairings and sessions.
3. Fresh databases use `schema.sql` as before. Existing databases additionally apply `migrations/0002_google_pairing.sql` (idempotent DDL). Configure production rate limits on `/v1/auth/pair`, `/v1/auth/poll` and confirmation endpoints; pairing is public by design. The implementation also caps live pending pairs and active owner sessions at 32 each and deletes expired/revoked rows on pairing start.
4. Keep Worker logging/observability disabled for this deployment, or explicitly redact request headers, bodies and callback query strings. OAuth callback state and authorization code appear in standard OAuth query parameters. The application itself emits no credential logs; device secrets and verification codes travel only in no-store JSON/form POST bodies and are never placed in URL parameters.

### Client pairing contract

All timestamps below are epoch milliseconds; the configured API URL must be its HTTPS root. The existing static `ANICHAN_API_TOKEN` remains an alternative and is not affected by OAuth session revocation.

- `POST /v1/auth/pair` (no body, or `{"version":1}`) returns:
  ```json
  {"version":1,"pairId":"<opaque>","deviceCode":"<high-entropy secret>","verificationCode":"<8 characters>","authorizationUrl":"https://accounts.google.com/...","expiresAt":1800000300000,"pollIntervalSeconds":2}
  ```
  The app keeps `deviceCode` secret and **displays only verificationCode** (eight characters). Open `authorizationUrl` in the system's external browser, not an embedded user-agent. The URL uses independent random OAuth state and a SHA-256 PKCE challenge.
- Google returns to the Worker callback. The Worker consumes state once using a database compare-and-swap, exchanges the code server-side with the client secret and PKCE verifier, and directly checks Google userinfo for a verified allowlisted identity. The callback then displays a same-origin HTML confirmation form. The owner enters the eight-character code from their own originating AniChan app; this explicit browser step prevents approval merely by clicking an unsolicited authorization URL. The code is required before session redemption; five wrong attempts deny the pairing. Do not accept verification codes sent by other people.
- `POST /v1/auth/poll` with `{"version":1,"pairId":"<opaque>","deviceCode":"<secret>"}` returns HTTP 200 `{"version":1,"status":"pending","expiresAt":...}` until browser confirmation. Poll at most every two seconds, and stop at expiry. A denied/cancelled login returns status `denied`; an expired retained pair returns HTTP 410, and an unknown/pruned/redeemed pair or a wrong device secret returns HTTP 401.
- A successful device poll returns **once**:
  ```json
  {"version":1,"status":"authorized","token":"<owner session bearer>","expiresAt":1800086400000}
  ```
  Save the API session token only in the intended device's secure session storage. Use it exactly like the static bearer for `GET /v1/catalog`, `GET /v1/collection`, and revision-checked `PUT /v1/collection`. The session expires after 24 hours and grants only this private AniChan API's single-owner endpoints. Session hashes, not plaintext, are stored in D1. If the one-time redemption response is lost, redo Google login; there is deliberately no retrieval/replay of the original session bearer.
- `POST /v1/auth/revoke` with the session's Authorization header revokes that session and returns `{"version":1,"revoked":true}`. This does not revoke the static bearer or other devices' sessions. Expired/revoked tokens cannot access data.

The browser callback has no CORS access, external resources or redirects. Native API calls may be originless; web clients retain the exact-origin CORS check. Pairing/poll responses are no-store; HTTP 409 during one-time redemption requires a fresh login if no authorized response was received.

OAuth behavior is tested locally with mocked Google responses and real SQLite compare-and-swap statements through a D1-compatible adapter. Actual Google consent/redirect, Cloudflare limits, device UI and live private Sheet access remain unverified until owner configuration and deployment.

Official guidance: [Google OAuth web server flow](https://developers.google.com/identity/protocols/oauth2/web-server), [Google OpenID Connect userinfo](https://developers.google.com/identity/openid-connect/openid-connect), [Google email authority considerations](https://developers.google.com/identity/sign-in/web/backend-auth).
