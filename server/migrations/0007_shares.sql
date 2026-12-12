-- Read-only family sharing (docs/superpowers/specs/2026-12-12-household-items-and-family-sharing-design.md,
-- part B). The owner's devices encrypt each shared record with a share key the server never
-- sees; family members read with a token that cannot write. Only ids, table names, dates,
-- public keys and ciphertext are stored.

-- One share per account.
CREATE TABLE shares (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  -- The share key in use; a revoke makes the owner's device rotate it (+1).
  key_version INTEGER NOT NULL DEFAULT 1,
  seq INTEGER NOT NULL DEFAULT 0,
  -- Size of the stored ciphertext (characters), for the quota.
  bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE share_records (
  share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  tbl TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  key_version INTEGER NOT NULL,
  -- AES-GCM with the share key, made on the owner's device; empty for deletions.
  enc TEXT NOT NULL,
  seq INTEGER NOT NULL,
  PRIMARY KEY (share_id, id)
);
CREATE INDEX share_records_seq ON share_records (share_id, seq);

-- Invite codes: single use, 7 days. Only the hash of the code is kept.
CREATE TABLE share_invites (
  id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL UNIQUE,
  share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
  -- The name the owner gave, encrypted with the owner's master key.
  label_enc TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE share_members (
  id TEXT PRIMARY KEY,
  share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
  -- 'pending' (waiting for the owner's approval) | 'active' | 'revoked'
  status TEXT NOT NULL,
  -- The member's ECDH P-256 public key (JWK).
  public_key TEXT NOT NULL,
  -- The share key wrapped for this member by the owner's device, and its version.
  wrapped_key TEXT,
  wrapped_version INTEGER,
  read_token_hash TEXT NOT NULL UNIQUE,
  label_enc TEXT,
  created_at TEXT NOT NULL,
  last_seen_at TEXT,
  revoked_at TEXT
);
CREATE INDEX share_members_share ON share_members (share_id);
