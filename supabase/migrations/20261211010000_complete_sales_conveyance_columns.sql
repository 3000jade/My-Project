-- Complete conveyance columns on public.sales and backfill already-sold properties
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS deal_stage text NOT NULL DEFAULT 'COMPLETED',
  ADD COLUMN IF NOT EXISTS commission_rate numeric NOT NULL DEFAULT 5.0,
  ADD COLUMN IF NOT EXISTS gross_commission numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS agent_split_percentage numeric NOT NULL DEFAULT 60.0,
  ADD COLUMN IF NOT EXISTS agent_net_commission numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payout_status text NOT NULL DEFAULT 'UNPAID',
  ADD COLUMN IF NOT EXISTS developer_name text,
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS inquiry_id uuid,
  ADD COLUMN IF NOT EXISTS proof_of_transaction_url text,
  ADD COLUMN IF NOT EXISTS proof_of_transaction_name text;

CREATE INDEX IF NOT EXISTS idx_sales_broker_sale_date
  ON public.sales (broker_id, sale_date DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_inquiry_id_unique
  ON public.sales (inquiry_id)
  WHERE inquiry_id IS NOT NULL;

-- Backfill any properties already marked Sold / Closed that have no row in public.sales
INSERT INTO public.sales (
  id,
  property_id,
  property_title,
  property_location,
  client_name,
  agent_id,
  agent_name,
  broker_id,
  sale_date,
  property_value,
  status,
  deal_stage,
  commission_rate,
  gross_commission,
  agent_split_percentage,
  agent_net_commission,
  payout_status,
  developer_name,
  payment_method,
  notes,
  created_at
)
SELECT
  'sale-backfill-' || replace(p.id::text, '-', ''),
  p.id,
  coalesce(nullif(trim(p.title), ''), 'Untitled Property'),
  coalesce(nullif(trim(p.city), ''), nullif(trim(p.address), ''), 'Metro Manila'),
  'Recorded Buyer',
  p.list_agent_key,
  coalesce(nullif(trim(prof.full_name), ''), 'Assigned Consultant'),
  p.broker_id,
  coalesce(to_char(p.updated_at AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD'), to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD')),
  coalesce(p.price, 0),
  'COMPLETED',
  'COMPLETED',
  5.0,
  round(coalesce(p.price, 0) * 0.05, 2),
  60.0,
  round(coalesce(p.price, 0) * 0.05 * 0.60, 2),
  'UNPAID',
  coalesce(nullif(trim(p.developer_name), ''), ''),
  'Cash',
  'Backfilled from Sold property record.',
  coalesce(p.updated_at, now())
FROM public.properties p
LEFT JOIN public.profiles prof ON prof.id = p.list_agent_key
WHERE (lower(coalesce(p.status, '')) = 'sold' OR lower(coalesce(p.standard_status, '')) = 'closed')
  AND NOT EXISTS (
    SELECT 1 FROM public.sales s WHERE s.property_id = p.id
  );
