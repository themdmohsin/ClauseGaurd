CREATE TABLE negotiation_rooms (id TEXT PRIMARY KEY NOT NULL, initiator_hash TEXT NOT NULL, counterparty_hash TEXT NOT NULL, ciphertext TEXT NOT NULL, version INTEGER NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX negotiation_rooms_expiry ON negotiation_rooms (expires_at);
--> statement-breakpoint
CREATE TABLE negotiation_limits (key TEXT PRIMARY KEY NOT NULL, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX negotiation_limits_expiry ON negotiation_limits (expires_at);
