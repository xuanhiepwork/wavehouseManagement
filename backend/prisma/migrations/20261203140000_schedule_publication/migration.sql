-- Additive only; existing branch types are unknown and existing shifts stay published.
BEGIN;
ALTER TABLE public.branches ADD COLUMN site_kind varchar(16) NOT NULL DEFAULT 'UNCLASSIFIED';
ALTER TABLE public.branches ADD CONSTRAINT branches_site_kind_check CHECK (site_kind IN ('UNCLASSIFIED','COUNTER','STORE'));
ALTER TABLE public.shift_assignments DROP CONSTRAINT shift_assignments_status_check;
ALTER TABLE public.shift_assignments ADD CONSTRAINT shift_assignments_status_check CHECK (status IN ('DRAFT','SCHEDULED','CANCELLED'));
ALTER TABLE public.schedule_change_logs DROP CONSTRAINT schedule_change_logs_action_check;
ALTER TABLE public.schedule_change_logs ADD CONSTRAINT schedule_change_logs_action_check CHECK (action IN ('CREATED','UPDATED','CANCELLED','REACTIVATED','PUBLISHED'));
CREATE TABLE public.schedule_slots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 business_date date NOT NULL, shift "WorkShift" NOT NULL,
 status varchar(16) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED','CANCELLED')),
 published_by_id uuid REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 published_at timestamptz(6),
 CHECK ((status = 'PUBLISHED') = (published_at IS NOT NULL AND published_by_id IS NOT NULL)),
 UNIQUE(branch_id,business_date,shift)
);
CREATE INDEX schedule_slots_business_date_shift_idx ON public.schedule_slots(business_date,shift);
CREATE TABLE public.operation_shifts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 business_date date NOT NULL, shift "WorkShift" NOT NULL,
 tasks text[] NOT NULL CHECK (cardinality(tasks) BETWEEN 1 AND 3 AND tasks <@ ARRAY['KITCHEN','WAREHOUSE','DELIVERY']::text[] AND array_position(tasks,NULL) IS NULL),
 status varchar(16) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','SCHEDULED','CANCELLED')),
 version integer NOT NULL DEFAULT 1 CHECK (version > 0),
 assigned_by_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 UNIQUE(user_id,business_date,shift)
);
CREATE INDEX operation_shifts_business_date_shift_idx ON public.operation_shifts(business_date,shift);
CREATE TABLE public.operation_shift_changes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 operation_shift_id uuid NOT NULL REFERENCES public.operation_shifts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 actor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 action varchar(32) NOT NULL CHECK (action IN ('CREATED','UPDATED','CANCELLED','PUBLISHED','REACTIVATED')),
 previous_tasks text[] NOT NULL, next_tasks text[] NOT NULL,
 created_at timestamptz(6) NOT NULL DEFAULT now()
);
CREATE INDEX operation_shift_changes_operation_shift_id_created_at_idx ON public.operation_shift_changes(operation_shift_id,created_at);
GRANT SELECT, INSERT, UPDATE ON public.schedule_slots, public.operation_shifts TO wavehouse_app;
GRANT SELECT, INSERT ON public.operation_shift_changes TO wavehouse_app;
GRANT INSERT (site_kind), UPDATE (site_kind) ON public.branches TO wavehouse_app;
COMMIT;
