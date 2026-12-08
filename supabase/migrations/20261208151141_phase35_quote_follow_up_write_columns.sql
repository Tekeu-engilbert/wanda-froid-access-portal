-- Allow authorized office users to persist quote decisions and follow-up fields.
-- Row access remains restricted by the existing quotes_staff_update RLS policy.
GRANT UPDATE (decided_at, next_reminder_at, follow_up_note)
ON public.quotes TO authenticated;
