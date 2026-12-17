-- PostgreSQL equivalent of drizzle/0004_org_admin.sql (epoch-ms timestamps as BIGINT).
CREATE TABLE invitations (
  token_hash TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  role TEXT NOT NULL CHECK (role IN ('member', 'org_admin')),
  created_by_issuer TEXT NOT NULL,
  created_by_subject TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  redeemed_at BIGINT,
  redeemed_issuer TEXT,
  redeemed_subject TEXT,
  revoked_at BIGINT
);
CREATE INDEX invitations_org ON invitations (organization_id, created_at);
CREATE TABLE org_audit (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  actor_issuer TEXT NOT NULL,
  actor_subject TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('invitation_created', 'invitation_revoked', 'invitation_redeemed', 'member_revoked')),
  target TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX org_audit_org_date ON org_audit (organization_id, created_at DESC);
