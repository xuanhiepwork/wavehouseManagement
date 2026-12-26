# WaveHouse V2.1 — Day 1 implementation checkpoint

Approved by the project owner on 14/12/2026. Four-day MVP, no additional spend, keep Vercel domain. This checkpoint is based on the 09/12/2026 source archive, NOT the current local Git HEAD. No live DB migrations, deployment or employee data collection have been performed.

## Delivered

- Web entrypoint removes only `utm_source=chatgpt.com` on load with `history.replaceState`, without changing origin or unrelated query pairs/hash.
- Pure TypeScript capture policy with all six event types and conservative server-time/GPS checks. It is **not yet connected to an HTTP endpoint, persistent challenge, or Camera UI**. `PASS_CHECKS` is not `VERIFIED`.
- Isolated unit test suite; full Web/Backend/Mobile builds and login tests still required in the actual repository.
- Existing synthetic model artifact was loaded using `app.ml.training.registry_from_document` in the source snapshot: 72 models, 2 synthetic branches, 12 ingredients, 3 shifts. Not a live deployment.

## Camera integration contract (next implementation)

Preserve `EvidenceAttachment` and old routes for trip/stop/count; do not relabel old photos VERIFIED. Add a separate capture-session record (additive migration only, first test on separate DB) with references to `ShiftAssignment`, User, Branch and the assignment version, plus a branch geofence configuration with confirmed coordinates. Required fields: capture type, issued/expires/used/received timestamps, hash of random challenge token, device capture/GPS timestamps, coordinates/accuracy/mock signal, server-computed distance and image SHA-256, private photo bytes or protected storage, verification status/reasons, append-only review event with reviewer/time/reason. No fake default coordinates. No tracking in background. Retention and reviewer access must be agreed before live collection.

### Proposed HTTP contract

- `GET /api/capture-sessions?businessDate=YYYY-MM-DD&shift=MORNING&branchId=...`: scoped list/checklist, metadata only. Staff only own assignment; manager only authorized scope; reject arbitrary user/branch filters. Separate authenticated image endpoint. No public image URLs.
- `POST /api/capture-sessions` with `{assignmentId,captureType}`: verify active sales/store STAFF, actual SCHEDULED assignment and matching PUBLISHED slot, branch scope and time policy; derive date/shift/branch on Server. Generate cryptographic random single-use challenge, store token hash and timestamps, return session ID/token/expiry. Never accept client-supplied `issuedAt`, branch geofence, or user ID as authority. Limit challenge issuance and image sizes.
- `POST /api/capture-sessions/:id/complete` with token, direct-camera base64 image, mime type, capture/GPS times, coordinates, accuracy and mock signal. Authenticate BEFORE 3 MB JSON parsing (follow existing `/api/evidence` pattern). Validate image format/size, hash bytes on server. Inside transaction lock session and assignment; recheck scope/version, expiry, sequence and prior verified/reviewed state. Use `evaluateCapture` with server/persisted facts. Persist immutable result/photo and consume challenge atomically; guard one completion per session, no duplicate photos across workflow; return idempotent prior result only for identical authenticated retry. Do not mark completed if persistence fails. GPS/clock are device signals, not independent attestation.
- `GET /api/capture-sessions/:id/image`: authenticated scoped image response, no-store, nosniff; no tokens in URL or logs.
- `POST /api/capture-sessions/:id/review`: scoped manager reviews only pending evidence, reason required, append-only audit, never overwrites original facts/status. No self-review. Deny staff.

### Workflow

ARRIVAL → CHECK_IN → STOP_ACCEPTING_CUSTOMERS → END_SHIFT_ICE → CLEANUP → CHECK_OUT. This sequence is for a closing shift, not all shifts. Need confirmed per-branch shift windows and closing/handover obligations. ARRIVAL and CHECK_IN stay distinct. Time windows and coordinates not present in source `Branch`/`ScheduleSlot` models; don't invent them. For first test use an explicitly configured lab branch and synthetic test account, not real employee location. Missing geofence or unknown mock signal is PENDING_REVIEW. Device time outside server challenge window is PENDING_REVIEW; expired/used challenge or explicit mock signal rejected. Policy is conservative, not a guarantee against a modified client.

### Source-specific integration points

- `backend/src/app.ts`: mount protected route, skip default JSON parser for new path and parse after auth. Existing 3 MB evidence parser is a useful precedent.
- `backend/src/services/operational-access.service.ts`: do not use legacy staff branch fallback for this feature; require actual scheduled assignment. `workforce-policy.ts`: GM uses explicit route allowlist; add only audited read/review routes, never blanket bypass.
- `backend/prisma/schema.prisma`: Branch has no confirmed GPS config; ShiftAssignment has version/status/date/shift, ScheduleSlot has PUBLISHED state. Need current schema HEAD before migration.
- `mobile-app/src/field/timestamp/location.ts`, `stamp.model.ts`, `TimestampCameraScreen.tsx`: reuse direct Camera/GPS; capture mock signal separately (unknown if unsupported), do not break legacy upload contract that rejects unknown fields. New workflow requires online challenge before shutter; offline cases must not be VERIFIED.
- `web/src/workspace`: add scoped review/checklist UI after API is tested.

## AI / cost / external data next

Existing Ridge registry is based on synthetic UUIDs and synthetic recipe quantities (see training script). Mapping to operational branch/product IDs or recipe amounts is not implied by matching code labels. Keep synthetic forecasts clearly labeled; do not silently map into operational stock or use stale 30-day historical stock as physical stock. For MVP use synthetic planner fixture with correct series keys, actual model outputs, budget/stock inputs labeled, two options and feedback/retrain with chronological holdout. Existing three remaining branches use explicitly labeled baseline only if data appropriate. API weather fetched per confirmed store location, not staff GPS; use rule-based risk until enough paired historical data, cache/fallback. Real costs require real invoices/units; Demo rates remain estimates.

## Validation gate

1. Apply patch to clean current branch after `git apply --check`; no auto push, no DB writes.
2. Run isolated tests plus full Web typecheck/build and browser URL/login regression on actual HEAD. Capture results and HEAD.
3. Confirm a permitted lab branch's shift windows and geofence; implement route/migration and test replay, expiry, permissions, persistence and old evidence regression before production deployment.
4. Day 4 remains feature freeze and integrated QA. All unexecuted tests remain NOT_RUN.
