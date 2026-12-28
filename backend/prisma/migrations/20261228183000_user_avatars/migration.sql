-- Additive: optional private account avatars, independent of authentication.
CREATE TABLE "user_avatars" (
  "user_id" UUID PRIMARY KEY REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  "image_bytes" BYTEA CHECK ("image_bytes" IS NULL OR octet_length("image_bytes") BETWEEN 1 AND 49152),
  "updated_by_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
