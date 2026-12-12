-- PostgreSQL equivalent of drizzle/0005_org_alerts.sql (epoch-ms timestamps as BIGINT).
CREATE TABLE org_alerts (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'urgent')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_by_issuer TEXT NOT NULL,
  created_by_subject TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  withdrawn_at BIGINT
);
CREATE INDEX org_alerts_org_active ON org_alerts (organization_id, expires_at);
ALTER TABLE org_audit DROP CONSTRAINT org_audit_action_check;
ALTER TABLE org_audit ADD CONSTRAINT org_audit_action_check CHECK (action IN (
  'invitation_created', 'invitation_revoked', 'invitation_redeemed', 'member_revoked',
  'alert_published', 'alert_withdrawn'));
