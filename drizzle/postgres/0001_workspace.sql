-- PostgreSQL equivalent of drizzle/0001_workspace.sql.
CREATE TABLE organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended'))
);

CREATE TABLE memberships (
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('member', 'org_admin')),
  revoked_at BIGINT,
  PRIMARY KEY (organization_id, issuer, subject)
);

CREATE TABLE operators (
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  revoked_at BIGINT,
  PRIMARY KEY (issuer, subject)
);

CREATE TABLE login_attempts (
  state_hash TEXT PRIMARY KEY,
  issuer TEXT NOT NULL,
  client_id TEXT NOT NULL,
  verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en')),
  expires_at BIGINT NOT NULL
);

CREATE TABLE workspace_sessions (
  token_hash TEXT PRIMARY KEY,
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  expires_at BIGINT NOT NULL
);

CREATE INDEX memberships_subject ON memberships (issuer, subject);
CREATE INDEX workspace_sessions_expiry ON workspace_sessions (expires_at);
CREATE INDEX workspace_sessions_subject ON workspace_sessions (issuer, subject);
CREATE INDEX login_attempts_expiry ON login_attempts (expires_at);

ALTER TABLE intake ADD COLUMN status TEXT NOT NULL DEFAULT 'received'
  CHECK (status IN ('received', 'in_review', 'closed'));
CREATE INDEX intake_status_date ON intake (status, created_at DESC);
