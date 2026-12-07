-- Link legacy agents with NULL supervising_broker_id to the primary broker workspace
-- Matches the 26 legacy properties already assigned to 787d7182-e5d8-4571-861e-05c614bf18ca.

DO $$
DECLARE
  primary_broker_id UUID := '787d7182-e5d8-4571-861e-05c614bf18ca';
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = primary_broker_id AND role = 'broker') THEN
    UPDATE public.profiles
    SET supervising_broker_id = primary_broker_id
    WHERE role = 'agent'
      AND supervising_broker_id IS NULL;
  END IF;
END $$;
