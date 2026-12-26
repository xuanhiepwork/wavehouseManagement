-- Additive migration; no seed data or modification of existing evidence.
CREATE TABLE "capture_fences" (
  "branch_id" UUID PRIMARY KEY REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  "latitude" DOUBLE PRECISION NOT NULL CHECK ("latitude" BETWEEN -90 AND 90),
  "longitude" DOUBLE PRECISION NOT NULL CHECK ("longitude" BETWEEN -180 AND 180),
  "radius_meters" DOUBLE PRECISION NOT NULL CHECK ("radius_meters" BETWEEN 10 AND 500)
);
CREATE TABLE "capture_windows" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "assignment_id" UUID NOT NULL REFERENCES "shift_assignments"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  "assignment_version" INTEGER NOT NULL CHECK ("assignment_version" > 0),
  "capture_type" VARCHAR(32) NOT NULL CHECK ("capture_type" IN ('ARRIVAL','CHECK_IN','STOP_ACCEPTING_CUSTOMERS','END_SHIFT_ICE','CLEANUP','CHECK_OUT')),
  "opens_at" TIMESTAMPTZ(6) NOT NULL,
  "closes_at" TIMESTAMPTZ(6) NOT NULL CHECK ("closes_at" > "opens_at" AND "closes_at" <= "opens_at" + interval '24 hours'),
  CONSTRAINT "capture_windows_assignment_event_key" UNIQUE ("assignment_id","assignment_version","capture_type")
);
CREATE TABLE "capture_sessions" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "assignment_id" UUID NOT NULL REFERENCES "shift_assignments"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  "assignment_version" INTEGER NOT NULL CHECK ("assignment_version" > 0),
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  "branch_id" UUID NOT NULL REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  "capture_type" VARCHAR(32) NOT NULL CHECK ("capture_type" IN ('ARRIVAL','CHECK_IN','STOP_ACCEPTING_CUSTOMERS','END_SHIFT_ICE','CLEANUP','CHECK_OUT')),
  "token_hash" VARCHAR(64) NOT NULL UNIQUE,
  "issued_at" TIMESTAMPTZ(6) NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL CHECK ("expires_at" > "issued_at" AND "expires_at" <= "issued_at" + interval '120 seconds'),
  "received_at" TIMESTAMPTZ(6),
  "status" VARCHAR(24) NOT NULL DEFAULT 'ISSUED' CHECK ("status" IN ('ISSUED','PASS_CHECKS','PENDING_REVIEW','REJECTED')),
  "reasons" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "device_facts" JSONB,
  "fence_facts" JSONB NOT NULL,
  "distance_meters" DOUBLE PRECISION,
  "sha256" VARCHAR(64) UNIQUE,
  "photo_bytes" BYTEA CHECK (octet_length("photo_bytes") BETWEEN 1 AND 524288),
  CHECK (("status" = 'ISSUED' AND "received_at" IS NULL AND "sha256" IS NULL AND "photo_bytes" IS NULL) OR ("status" <> 'ISSUED' AND "received_at" IS NOT NULL AND (("status" = 'REJECTED' AND "photo_bytes" IS NULL AND "sha256" IS NULL) OR ("status" <> 'REJECTED' AND "photo_bytes" IS NOT NULL AND "sha256" IS NOT NULL))))
);
CREATE INDEX "capture_sessions_assignment_event_idx" ON "capture_sessions"("assignment_id","assignment_version","capture_type");
CREATE INDEX "capture_sessions_user_id_issued_at_idx" ON "capture_sessions"("user_id","issued_at");
CREATE UNIQUE INDEX "capture_one_accepted_per_event" ON "capture_sessions"("assignment_id","assignment_version","capture_type") WHERE "status" IN ('PASS_CHECKS','PENDING_REVIEW');
CREATE TABLE "capture_reviews" (
  "session_id" UUID PRIMARY KEY REFERENCES "capture_sessions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  "reviewer_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  "decision" VARCHAR(24) NOT NULL CHECK ("decision" IN ('ACCEPTED','DECLINED')),
  "reason" VARCHAR(500) NOT NULL CHECK (length(trim("reason")) > 0),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
