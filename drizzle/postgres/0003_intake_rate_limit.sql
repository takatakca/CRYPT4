-- PostgreSQL equivalent of drizzle/0003_intake_rate_limit.sql.
-- Holds only a salted SHA-256 of the client address and the idempotency key,
-- and rows are pruned once they leave the rate-limit window.
CREATE TABLE intake_attempts (
  client_hash TEXT NOT NULL,
  request_key TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (client_hash, request_key)
);
CREATE INDEX intake_attempts_client_date ON intake_attempts (client_hash, created_at);
CREATE INDEX intake_attempts_date ON intake_attempts (created_at);
