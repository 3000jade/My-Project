-- Add optional branch_name column to public.profiles for brokerage branch display
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS branch_name text;
