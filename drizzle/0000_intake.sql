CREATE TABLE intake (
  id TEXT PRIMARY KEY NOT NULL,
  request_key TEXT NOT NULL UNIQUE,
  fingerprint TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('demo', 'partner')),
  organization TEXT NOT NULL,
  email TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en')),
  notice_version TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
