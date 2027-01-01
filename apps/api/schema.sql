-- Personal owner collection only. Compare-and-swap revision prevents overwriting a newer device.
CREATE TABLE IF NOT EXISTS owner_collection (
  owner_id INTEGER PRIMARY KEY CHECK (owner_id = 1),
  revision INTEGER NOT NULL CHECK (revision > 0),
  body TEXT NOT NULL
);
