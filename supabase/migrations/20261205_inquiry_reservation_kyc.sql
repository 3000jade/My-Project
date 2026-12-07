-- ==============================================================================
-- STAGE 3: CLIENT RESERVATION & KYC (BROKER COMPLIANCE)
-- Human Shelter Realty / CP_kerby Platform
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.inquiry_reservation_kyc (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  inquiry_id UUID NOT NULL UNIQUE REFERENCES public.inquiries(id) ON DELETE CASCADE,

  -- 1. Identity & Civil Status
  legal_first_name TEXT NOT NULL,
  legal_middle_name TEXT,
  legal_last_name TEXT NOT NULL,
  suffix TEXT,
  date_of_birth DATE NOT NULL,
  place_of_birth TEXT NOT NULL,
  nationality TEXT NOT NULL DEFAULT 'Filipino',
  civil_status TEXT NOT NULL CHECK (civil_status IN ('Single', 'Married', 'Widowed', 'Separated')),
  spouse_full_name TEXT,

  -- 2. Tax & Government IDs
  tin TEXT NOT NULL,
  gov_id_type_1 TEXT NOT NULL,
  gov_id_number_1 TEXT NOT NULL,
  gov_id_type_2 TEXT,
  gov_id_number_2 TEXT,

  -- 3. Addresses & Income
  permanent_address TEXT NOT NULL,
  present_address TEXT,
  occupation TEXT NOT NULL,
  employer_name TEXT,
  employer_address TEXT,
  gross_monthly_income NUMERIC(14, 2) NOT NULL CHECK (gross_monthly_income >= 0),
  source_of_funds TEXT NOT NULL CHECK (
    source_of_funds IN ('Salary', 'Business Income', 'Remittance', 'Savings', 'Investments')
  ),

  -- 4. Authorized Representative (SPA)
  representative_name TEXT,
  representative_contact TEXT,
  representative_email TEXT,

  -- Broker Compliance Review Metadata
  review_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    review_status IN ('draft', 'pending_review', 'approved', 'needs_revision')
  ),
  broker_note TEXT,
  submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_inquiry_reservation_kyc_review_status
  ON public.inquiry_reservation_kyc (review_status);

ALTER TABLE public.inquiry_reservation_kyc ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can read assigned or supervised reservation KYC"
  ON public.inquiry_reservation_kyc;
CREATE POLICY "Staff can read assigned or supervised reservation KYC"
  ON public.inquiry_reservation_kyc FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_reservation_kyc.inquiry_id
        AND i.assigned_agent_id = (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('broker', 'admin')
    )
  );

DROP POLICY IF EXISTS "Staff can upsert assigned or supervised reservation KYC"
  ON public.inquiry_reservation_kyc;
CREATE POLICY "Staff can upsert assigned or supervised reservation KYC"
  ON public.inquiry_reservation_kyc FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_reservation_kyc.inquiry_id
        AND i.assigned_agent_id = (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('broker', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_reservation_kyc.inquiry_id
        AND i.assigned_agent_id = (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.role IN ('broker', 'admin')
    )
  );
