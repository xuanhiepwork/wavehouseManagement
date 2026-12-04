-- Add optional reason and correlation ID; preserve all historical audit rows.
BEGIN;
ALTER TABLE public.schedule_change_logs ADD COLUMN reason varchar(500), ADD COLUMN amendment_id uuid;
ALTER TABLE public.operation_shift_changes ADD COLUMN reason varchar(500), ADD COLUMN amendment_id uuid;
CREATE INDEX schedule_change_logs_amendment_id_idx ON public.schedule_change_logs(amendment_id);
CREATE INDEX operation_shift_changes_amendment_id_idx ON public.operation_shift_changes(amendment_id);
COMMIT;
