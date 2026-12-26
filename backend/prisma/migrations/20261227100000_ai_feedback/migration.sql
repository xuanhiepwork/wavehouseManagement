-- R5.3 additive only. No modifications to inventory or earlier records.
CREATE TABLE "ai_plan_feedback" (
 "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 "branch_id" UUID NOT NULL REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
 "source_branch_id" UUID NOT NULL REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
 "business_date" DATE NOT NULL,
 "shift" VARCHAR(16) NOT NULL CHECK ("shift" IN ('MORNING','AFTERNOON','EVENING')),
 "choice" VARCHAR(16) NOT NULL CHECK ("choice" IN ('BASE','RESERVE')),
 "reason" VARCHAR(500) NOT NULL CHECK (length(btrim("reason"))>0),
 "snapshot" JSONB NOT NULL,
 "created_by_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
 "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
 "outcome" JSONB,
 "outcome_by_id" UUID REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
 "outcome_at" TIMESTAMPTZ(6),
 CONSTRAINT "ai_plan_feedback_branch_date_shift_key" UNIQUE ("branch_id","business_date","shift"),
 CHECK ("source_branch_id"<>"branch_id"),
 CHECK (("outcome" IS NULL AND "outcome_by_id" IS NULL AND "outcome_at" IS NULL) OR ("outcome" IS NOT NULL AND "outcome_by_id" IS NOT NULL AND "outcome_at" IS NOT NULL))
);
