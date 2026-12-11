-- Remove unused commission columns from public.sales (deploy app changes first)
ALTER TABLE public.sales
  DROP COLUMN IF EXISTS commission_rate,
  DROP COLUMN IF EXISTS gross_commission,
  DROP COLUMN IF EXISTS agent_split_percentage,
  DROP COLUMN IF EXISTS agent_net_commission;
