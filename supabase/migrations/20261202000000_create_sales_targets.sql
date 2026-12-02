-- Brokerage sales targets for Broker Sales Monitoring module
-- Stores editable monthly, quarterly, and yearly PHP sales goals.

CREATE TABLE IF NOT EXISTS public.sales_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_type text NOT NULL CHECK (period_type IN ('MONTHLY', 'QUARTERLY', 'YEARLY')),
  period_key text NOT NULL,
  target_amount numeric(15, 2) NOT NULL CHECK (target_amount > 0),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_targets_period_unique UNIQUE (period_type, period_key)
);

CREATE INDEX IF NOT EXISTS idx_sales_targets_period
  ON public.sales_targets (period_type, period_key);

ALTER TABLE public.sales_targets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Brokers and admins can read sales targets" ON public.sales_targets;
CREATE POLICY "Brokers and admins can read sales targets"
  ON public.sales_targets FOR SELECT
  TO authenticated
  USING (public.is_broker_or_admin());

DROP POLICY IF EXISTS "Brokers and admins can insert sales targets" ON public.sales_targets;
CREATE POLICY "Brokers and admins can insert sales targets"
  ON public.sales_targets FOR INSERT
  TO authenticated
  WITH CHECK (public.is_broker_or_admin());

DROP POLICY IF EXISTS "Brokers and admins can update sales targets" ON public.sales_targets;
CREATE POLICY "Brokers and admins can update sales targets"
  ON public.sales_targets FOR UPDATE
  TO authenticated
  USING (public.is_broker_or_admin())
  WITH CHECK (public.is_broker_or_admin());
