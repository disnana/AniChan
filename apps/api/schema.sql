-- Personal owner collection only. Compare-and-swap revision prevents overwriting a newer device.
CREATE TABLE IF NOT EXISTS owner_collection (
  owner_id INTEGER PRIMARY KEY CHECK (owner_id = 1),
  revision INTEGER NOT NULL CHECK (revision > 0),
  body TEXT NOT NULL
);
-- Optional Google identity device pairing. Google tokens and email are never stored.
CREATE TABLE IF NOT EXISTS owner_oauth_pairs (
  pair_id TEXT PRIMARY KEY,
  state_hash TEXT UNIQUE,
  device_hash TEXT,
  verifier TEXT,
  verification_hash TEXT,
  confirmation_hash TEXT UNIQUE,
  policy_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','processing','confirm','approved','denied','consumed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0 AND attempts <= 5),
  expires_at INTEGER NOT NULL,
  session_hash TEXT UNIQUE,
  session_expires_at INTEGER,
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS owner_oauth_pairs_expiry ON owner_oauth_pairs(expires_at);
CREATE INDEX IF NOT EXISTS owner_oauth_pairs_session_expiry ON owner_oauth_pairs(session_expires_at);
