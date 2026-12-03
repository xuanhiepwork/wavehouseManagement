-- Add profiles without changing any existing user or UserRole value.
BEGIN;
ALTER TABLE public.users DROP CONSTRAINT users_work_kind_check;
ALTER TABLE public.users ADD CONSTRAINT users_work_kind_check CHECK (
  work_kind IN ('SALES', 'KITCHEN_DELIVERY', 'STORE', 'GENERAL_MANAGER')
  AND (work_kind <> 'STORE' OR (role = 'STAFF' AND branch_id IS NOT NULL AND area_id IS NULL))
  AND (work_kind <> 'GENERAL_MANAGER' OR (role = 'BRANCH_MANAGER' AND branch_id IS NULL AND area_id IS NULL))
);
GRANT INSERT (area_id, work_kind) ON public.users TO wavehouse_app;
COMMIT;
