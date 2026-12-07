-- ==============================================================================
-- DROP experience_years FROM public.profiles
-- ==============================================================================

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS experience_years;
