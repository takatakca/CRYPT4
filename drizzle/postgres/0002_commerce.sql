-- PostgreSQL equivalent of drizzle/0002_commerce.sql.
-- Timestamps stay epoch milliseconds (Date.now()) and therefore need BIGINT.
-- The data-subject right is stored in request_right (plain identifier, no reserved word).
CREATE TABLE contact_requests (
  id TEXT PRIMARY KEY NOT NULL,
  request_key TEXT NOT NULL UNIQUE,
  fingerprint TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('demo', 'consultation', 'partner', 'newsletter')),
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  secure_contact TEXT NOT NULL DEFAULT '',
  services TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en', 'es')),
  notice_version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'in_review', 'closed')),
  created_at BIGINT NOT NULL
);

CREATE INDEX contact_requests_status_date ON contact_requests (status, created_at DESC);

CREATE TABLE privacy_requests (
  id TEXT PRIMARY KEY NOT NULL,
  request_key TEXT NOT NULL UNIQUE,
  fingerprint TEXT NOT NULL,
  request_right TEXT NOT NULL CHECK (request_right IN ('access', 'rectification', 'deletion')),
  email TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en', 'es')),
  notice_version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'in_review', 'closed')),
  created_at BIGINT NOT NULL
);

CREATE INDEX privacy_requests_status_date ON privacy_requests (status, created_at DESC);
