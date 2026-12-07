-- ==============================================================================
-- SALES ADMIN PORTAL: ROLE, RESERVATION REVIEW, & COMPANY-WIDE RLS
-- Human Shelter Realty / CP_kerby Platform
-- ==============================================================================

-- 1. Safely update profiles.role check constraint (if one exists) to allow 'sales_admin'
DO $$
DECLARE
  v_constraint_name TEXT;
BEGIN
  SELECT conname INTO v_constraint_name
  FROM pg_constraint
  WHERE conrelid = 'public.profiles'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%role%';

  IF v_constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', v_constraint_name);
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check
      CHECK (role IN ('client', 'agent', 'broker', 'sales_admin', 'admin'));
  END IF;
END $$;

-- 2. Helper function for Sales Admin or Super Admin RLS checks
CREATE OR REPLACE FUNCTION public.is_sales_admin_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role IN ('sales_admin', 'admin')
  );
$$;

-- 3. Expand inquiry_reservation_kyc for Sales Admin reservation review & payment proof
ALTER TABLE public.inquiry_reservation_kyc
  ADD COLUMN IF NOT EXISTS reservation_fee_amount NUMERIC(14, 2),
  ADD COLUMN IF NOT EXISTS payment_reference_no TEXT,
  ADD COLUMN IF NOT EXISTS proof_of_payment_url TEXT,
  ADD COLUMN IF NOT EXISTS proof_of_payment_name TEXT,
  ADD COLUMN IF NOT EXISTS sale_id TEXT REFERENCES public.sales(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS review_decision_reason TEXT;

DO $$
DECLARE
  v_kyc_constraint TEXT;
BEGIN
  SELECT conname INTO v_kyc_constraint
  FROM pg_constraint
  WHERE conrelid = 'public.inquiry_reservation_kyc'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%review_status%';

  IF v_kyc_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.inquiry_reservation_kyc DROP CONSTRAINT %I', v_kyc_constraint);
  END IF;

  ALTER TABLE public.inquiry_reservation_kyc
    ADD CONSTRAINT inquiry_reservation_kyc_review_status_check
    CHECK (review_status IN ('draft', 'pending_review', 'approved', 'needs_revision', 'rejected'));
END $$;

-- 4. Company-wide RLS access for sales_admin on reservation KYC, sales, sales_targets, inquiries, and messages
DROP POLICY IF EXISTS "Sales admins can read and review all reservation KYC"
  ON public.inquiry_reservation_kyc;
CREATE POLICY "Sales admins can read and review all reservation KYC"
  ON public.inquiry_reservation_kyc FOR ALL TO authenticated
  USING (public.is_sales_admin_or_admin())
  WITH CHECK (public.is_sales_admin_or_admin());

DROP POLICY IF EXISTS "Sales admins can read all sales"
  ON public.sales;
CREATE POLICY "Sales admins can read all sales"
  ON public.sales FOR SELECT TO authenticated
  USING (public.is_sales_admin_or_admin());

DROP POLICY IF EXISTS "Sales admins can update sales review status"
  ON public.sales;
CREATE POLICY "Sales admins can update sales review status"
  ON public.sales FOR UPDATE TO authenticated
  USING (public.is_sales_admin_or_admin())
  WITH CHECK (public.is_sales_admin_or_admin());

DROP POLICY IF EXISTS "Sales admins can read and manage sales targets"
  ON public.sales_targets;
CREATE POLICY "Sales admins can read and manage sales targets"
  ON public.sales_targets FOR ALL TO authenticated
  USING (public.is_sales_admin_or_admin())
  WITH CHECK (public.is_sales_admin_or_admin());

DROP POLICY IF EXISTS "Sales admins can read all inquiries"
  ON public.inquiries;
CREATE POLICY "Sales admins can read all inquiries"
  ON public.inquiries FOR SELECT TO authenticated
  USING (public.is_sales_admin_or_admin());

DROP POLICY IF EXISTS "Sales admins can read and post inquiry messages"
  ON public.inquiry_messages;
CREATE POLICY "Sales admins can read and post inquiry messages"
  ON public.inquiry_messages FOR ALL TO authenticated
  USING (public.is_sales_admin_or_admin())
  WITH CHECK (public.is_sales_admin_or_admin());
