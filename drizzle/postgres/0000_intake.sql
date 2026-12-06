-- PostgreSQL equivalent of drizzle/0000_intake.sql.
-- Timestamps stay epoch milliseconds (Date.now()) and therefore need BIGINT.
CREATE TABLE intake (
  id TEXT PRIMARY KEY NOT NULL,
  request_key TEXT NOT NULL UNIQUE,
  fingerprint TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('demo', 'partner')),
  organization TEXT NOT NULL,
  email TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en')),
  notice_version TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
