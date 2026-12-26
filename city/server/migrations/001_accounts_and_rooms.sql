-- Phase 5, steps 2 to 4 (docs/social/phase-5-plan.md): accounts, invitations, Rooms and safety records.

-- The first five tables are the sign-in library's (Better Auth 1.7.32), as its own generator writes them.
CREATE TABLE "user" (
  "id" text PRIMARY KEY, "name" text NOT NULL, "email" text NOT NULL UNIQUE, "emailVerified" boolean NOT NULL, "image" text,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" text NOT NULL DEFAULT 'active' CHECK ("status" IN ('active', 'suspended')),
  -- That the person confirmed being 18 or older, and when. The date of birth and state are never stored.
  "adultConfirmedAt" timestamptz NOT NULL
);
CREATE TABLE "session" (
  "id" text PRIMARY KEY, "expiresAt" timestamptz NOT NULL, "token" text NOT NULL UNIQUE,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" timestamptz NOT NULL,
  "ipAddress" text, "userAgent" text, "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE
);
CREATE TABLE "account" (
  "id" text PRIMARY KEY, "accountId" text NOT NULL, "providerId" text NOT NULL, "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
  "scope" text, "password" text, "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" timestamptz NOT NULL
);
CREATE TABLE "verification" (
  "id" text PRIMARY KEY, "identifier" text NOT NULL, "value" text NOT NULL, "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "passkey" (
  "id" text PRIMARY KEY, "name" text, "publicKey" text NOT NULL, "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "credentialID" text NOT NULL, "counter" integer NOT NULL, "deviceType" text NOT NULL, "backedUp" boolean NOT NULL,
  "transports" text, "createdAt" timestamptz, "aaguid" text
);
CREATE INDEX "session_userId_idx" ON "session" ("userId");
CREATE INDEX "account_userId_idx" ON "account" ("userId");
CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");
CREATE INDEX "passkey_userId_idx" ON "passkey" ("userId");
CREATE UNIQUE INDEX "passkey_credentialID_idx" ON "passkey" ("credentialID");

-- One person, one use. Only a fingerprint of the link is kept.
CREATE TABLE invitation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  used_by text REFERENCES "user" (id) ON DELETE SET NULL,
  revoked_at timestamptz
);

-- Somebody part-way through joining. Gone after an hour, or once the account exists.
CREATE TABLE join_ticket (
  token_hash text PRIMARY KEY,
  invitation_id uuid NOT NULL REFERENCES invitation (id) ON DELETE CASCADE,
  adult_confirmed_at timestamptz,
  email text,
  expires_at timestamptz NOT NULL
);
CREATE INDEX join_ticket_email_idx ON join_ticket (email);

CREATE TABLE room (
  user_id text PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  handle text NOT NULL UNIQUE CHECK (handle ~ '^[a-z0-9_]{3,20}$'),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  story text NOT NULL DEFAULT '' CHECK (length(story) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- A deleted account's handle rests for 90 days, so nobody can step into it. Kept as a fingerprint, not the handle.
CREATE TABLE resting_handle (handle_hash text PRIMARY KEY, until timestamptz NOT NULL);

CREATE TABLE post (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES room (user_id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz -- by a moderator
);
CREATE INDEX post_user_idx ON post (user_id, created_at DESC);

-- "Notes on the door".
CREATE TABLE note (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id text NOT NULL REFERENCES room (user_id) ON DELETE CASCADE,
  author_id text NOT NULL REFERENCES room (user_id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  hidden_at timestamptz, -- by the Room's owner
  removed_at timestamptz -- by a moderator
);
CREATE INDEX note_room_idx ON note (room_id, created_at DESC);
CREATE INDEX note_author_idx ON note (author_id);

CREATE TABLE block (
  blocker_id text NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  blocked_id text NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX block_blocked_idx ON block (blocked_id);

-- A safety record. It keeps the reported words even if the item or the account goes, but then no longer says whose.
CREATE TABLE report (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id text REFERENCES "user" (id) ON DELETE SET NULL,
  target_kind text NOT NULL CHECK (target_kind IN ('room', 'post', 'note')),
  target_id text NOT NULL,
  target_user_id text REFERENCES "user" (id) ON DELETE SET NULL,
  target_text text NOT NULL,
  category text NOT NULL CHECK (category IN ('threat', 'personal_information', 'sexual', 'harassment', 'impersonation', 'spam', 'other')),
  details text NOT NULL DEFAULT '' CHECK (length(details) <= 500),
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'dismissed', 'actioned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE UNIQUE INDEX report_once_idx ON report (reporter_id, target_kind, target_id) WHERE state = 'open';

CREATE TABLE moderation_action (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES report (id) ON DELETE CASCADE,
  moderator_id text REFERENCES "user" (id) ON DELETE SET NULL,
  action text NOT NULL CHECK (action IN ('dismiss', 'remove', 'suspend')),
  reason text NOT NULL CHECK (length(reason) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rate_limit (key text PRIMARY KEY, count integer NOT NULL, resets_at timestamptz NOT NULL);
