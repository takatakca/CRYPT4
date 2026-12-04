CREATE TABLE organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended'))
);
--> statement-breakpoint
CREATE TABLE memberships (
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('member', 'org_admin')),
  revoked_at INTEGER,
  PRIMARY KEY (organization_id, issuer, subject)
);
--> statement-breakpoint
CREATE TABLE operators (
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  revoked_at INTEGER,
  PRIMARY KEY (issuer, subject)
);
--> statement-breakpoint
CREATE TABLE login_attempts (
  state_hash TEXT PRIMARY KEY,
  issuer TEXT NOT NULL,
  client_id TEXT NOT NULL,
  verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'en')),
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE workspace_sessions (
  token_hash TEXT PRIMARY KEY,
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX memberships_subject ON memberships (issuer, subject);
--> statement-breakpoint
CREATE INDEX workspace_sessions_expiry ON workspace_sessions (expires_at);
--> statement-breakpoint
ALTER TABLE intake ADD COLUMN status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'in_review', 'closed'));
--> statement-breakpoint
CREATE INDEX intake_status_date ON intake (status, created_at DESC);
