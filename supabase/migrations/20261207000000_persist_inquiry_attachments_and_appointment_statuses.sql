-- Persist inquiry message attachments (forms, submissions, files)
-- and support PENDING_APPROVAL / REJECTED appointment statuses + linkage columns

ALTER TABLE IF EXISTS public.inquiry_messages
  ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE IF EXISTS public.appointments
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS inquiry_id UUID REFERENCES public.inquiries(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.appointments
  DROP CONSTRAINT IF EXISTS appointments_status_check;

ALTER TABLE IF EXISTS public.appointments
  ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('requested', 'pending_approval', 'confirmed', 'completed', 'cancelled', 'rejected'));

CREATE INDEX IF NOT EXISTS idx_inquiry_messages_inquiry_created
  ON public.inquiry_messages (inquiry_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_appointments_inquiry_id
  ON public.appointments (inquiry_id)
  WHERE inquiry_id IS NOT NULL;
