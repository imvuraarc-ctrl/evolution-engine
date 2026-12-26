-- Phase 5, step 5: linking the engine on somebody's own computer to their account.

-- A one-time code, shown to the person and typed into their engine. One at a time; only a fingerprint is kept.
CREATE TABLE link_code (
  user_id text PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  code_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE linked_engine (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX linked_engine_user_idx ON linked_engine (user_id);
