CREATE TABLE org_alerts (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'urgent')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_by_issuer TEXT NOT NULL,
  created_by_subject TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  withdrawn_at INTEGER
);
--> statement-breakpoint
CREATE INDEX org_alerts_org_active ON org_alerts (organization_id, expires_at);
--> statement-breakpoint
-- SQLite cannot alter a CHECK constraint: rebuild org_audit to allow alert actions.
CREATE TABLE org_audit_next (
  id TEXT PRIMARY KEY NOT NULL,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  actor_issuer TEXT NOT NULL,
  actor_subject TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('invitation_created', 'invitation_revoked', 'invitation_redeemed', 'member_revoked', 'alert_published', 'alert_withdrawn')),
  target TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
INSERT INTO org_audit_next (id, organization_id, actor_issuer, actor_subject, action, target, created_at)
  SELECT id, organization_id, actor_issuer, actor_subject, action, target, created_at FROM org_audit;
--> statement-breakpoint
DROP TABLE org_audit;
--> statement-breakpoint
ALTER TABLE org_audit_next RENAME TO org_audit;
--> statement-breakpoint
CREATE INDEX org_audit_org_date ON org_audit (organization_id, created_at DESC);
