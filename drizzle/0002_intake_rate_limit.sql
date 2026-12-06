CREATE TABLE intake_attempts (
  client_hash TEXT NOT NULL,
  request_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (client_hash, request_key)
);
--> statement-breakpoint
CREATE INDEX intake_attempts_client_date ON intake_attempts (client_hash, created_at);
--> statement-breakpoint
CREATE INDEX intake_attempts_date ON intake_attempts (created_at);
