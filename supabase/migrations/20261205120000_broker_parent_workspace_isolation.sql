-- ==============================================================================
-- Broker Account as Direct Parent Entity & Workspace Isolation Migration
-- 1. Adds broker_id UUID REFERENCES public.profiles(id) across all workspace tables
-- 2. Adds missing foreign keys (properties, sales, appointments, notifications, etc.)
-- 3. Creates sales_targets (broker_id scoped) & inquiry_reservation_kyc
-- 4. Backfills existing legacy records to the primary broker (787d7182-e5d8-4571-861e-05c614bf18ca)
-- 5. Replaces broad RLS policies with strict broker_id workspace isolation
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Add broker_id parent column + indexes to all workspace-owned tables
-- ------------------------------------------------------------------------------
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_properties_broker_id ON public.properties (broker_id);

ALTER TABLE public.subdivision_projects
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_subdivision_projects_broker_id ON public.subdivision_projects (broker_id);

ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_inquiries_broker_id ON public.inquiries (broker_id);

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_appointments_broker_id ON public.appointments (broker_id);
CREATE INDEX IF NOT EXISTS idx_appointments_client_id ON public.appointments (client_id);

ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_sales_broker_id ON public.sales (broker_id);

ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_teams_broker_id ON public.teams (broker_id);

ALTER TABLE public.agent_invitations
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_agent_invitations_broker_id ON public.agent_invitations (broker_id);

ALTER TABLE public.agent_permission_grants
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_agent_permission_grants_broker_id ON public.agent_permission_grants (broker_id);

ALTER TABLE public.agent_availability_schedules
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_agent_availability_schedules_broker_id ON public.agent_availability_schedules (broker_id);

ALTER TABLE public.agent_responsibility_transfers
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_agent_responsibility_transfers_broker_id ON public.agent_responsibility_transfers (broker_id);

ALTER TABLE public.audit_events
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_audit_events_broker_id ON public.audit_events (broker_id);

ALTER TABLE public.agent_audit_events
  ADD COLUMN IF NOT EXISTS broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_agent_audit_events_broker_id ON public.agent_audit_events (broker_id);

-- ------------------------------------------------------------------------------
-- 2. Drop old permissive policies before altering column types / adding FKs
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
  pol RECORD;
  target_tables TEXT[] := ARRAY[
    'properties', 'property_confidential', 'property_media', 'property_images',
    'property_rooms', 'property_edit_requests', 'property_audit_log',
    'subdivision_projects', 'subdivision_plans', 'subdivision_lots', 'subdivision_map_versions',
    'inquiries', 'inquiry_messages', 'inquiry_internal_notes', 'inquiry_follow_up_tasks',
    'inquiry_ai_summaries', 'inquiry_chat_sessions', 'inquiry_assignment_audit', 'inquiry_reservation_kyc',
    'appointments', 'sales', 'sales_targets',
    'teams', 'agent_invitations', 'agent_credential_documents', 'agent_permission_grants',
    'agent_availability_schedules', 'agent_responsibility_transfers', 'brokerage_memberships',
    'audit_events', 'agent_audit_events', 'notifications', 'notification_jobs', 'notification_delivery_attempts'
  ];
BEGIN
  FOREACH t IN ARRAY target_tables LOOP
    FOR pol IN
      SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
    END LOOP;
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 3. Fix/add missing foreign keys on existing tables
-- ------------------------------------------------------------------------------
-- sales.property_id and sales.agent_id were TEXT with 0 rows; cast to UUID + add FKs
DO $$
BEGIN
  IF (SELECT count(*) FROM public.sales) = 0 THEN
    ALTER TABLE public.sales ALTER COLUMN property_id DROP NOT NULL;
    ALTER TABLE public.sales ALTER COLUMN agent_id DROP NOT NULL;
    ALTER TABLE public.sales ALTER COLUMN property_id TYPE UUID USING NULLIF(property_id, '')::uuid;
    ALTER TABLE public.sales ALTER COLUMN agent_id TYPE UUID USING NULLIF(agent_id, '')::uuid;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_property_id_fkey') THEN
    ALTER TABLE public.sales
      ADD CONSTRAINT sales_property_id_fkey FOREIGN KEY (property_id) REFERENCES public.properties(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_agent_id_fkey') THEN
    ALTER TABLE public.sales
      ADD CONSTRAINT sales_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'properties_created_by_fkey') THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_user_id_fkey') THEN
    ALTER TABLE public.notifications
      ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_credential_documents_owner_id_fkey') THEN
    ALTER TABLE public.agent_credential_documents
      ADD CONSTRAINT agent_credential_documents_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_invitations_invited_by_fkey') THEN
    ALTER TABLE public.agent_invitations
      ADD CONSTRAINT agent_invitations_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Change properties.list_agent_key from ON DELETE NO ACTION to ON DELETE SET NULL
ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS properties_list_agent_key_fkey;
ALTER TABLE public.properties
  ADD CONSTRAINT properties_list_agent_key_fkey FOREIGN KEY (list_agent_key) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- ------------------------------------------------------------------------------
-- 3. Ensure sales_targets (broker_id scoped) and inquiry_reservation_kyc exist
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sales_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  broker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_type text NOT NULL CHECK (period_type IN ('MONTHLY', 'QUARTERLY', 'YEARLY')),
  period_key text NOT NULL,
  target_amount numeric(15, 2) NOT NULL CHECK (target_amount > 0),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sales_targets_broker_period_unique UNIQUE (broker_id, period_type, period_key)
);

CREATE INDEX IF NOT EXISTS idx_sales_targets_broker_period
  ON public.sales_targets (broker_id, period_type, period_key);

ALTER TABLE public.sales_targets ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.inquiry_reservation_kyc (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  inquiry_id UUID NOT NULL UNIQUE REFERENCES public.inquiries(id) ON DELETE CASCADE,
  legal_first_name TEXT NOT NULL,
  legal_middle_name TEXT,
  legal_last_name TEXT NOT NULL,
  suffix TEXT,
  date_of_birth DATE NOT NULL,
  place_of_birth TEXT NOT NULL,
  nationality TEXT NOT NULL DEFAULT 'Filipino',
  civil_status TEXT NOT NULL CHECK (civil_status IN ('Single', 'Married', 'Widowed', 'Separated')),
  spouse_full_name TEXT,
  tin TEXT NOT NULL,
  gov_id_type_1 TEXT NOT NULL,
  gov_id_number_1 TEXT NOT NULL,
  gov_id_type_2 TEXT,
  gov_id_number_2 TEXT,
  permanent_address TEXT NOT NULL,
  present_address TEXT,
  occupation TEXT NOT NULL,
  employer_name TEXT,
  employer_address TEXT,
  gross_monthly_income NUMERIC(14, 2) NOT NULL CHECK (gross_monthly_income >= 0),
  source_of_funds TEXT NOT NULL CHECK (
    source_of_funds IN ('Salary', 'Business Income', 'Remittance', 'Savings', 'Investments')
  ),
  representative_name TEXT,
  representative_contact TEXT,
  representative_email TEXT,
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

-- ------------------------------------------------------------------------------
-- 4. Backfill existing live data to the primary broker & clean client profiles
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  primary_broker_id UUID := '787d7182-e5d8-4571-861e-05c614bf18ca';
BEGIN
  -- Ensure primary broker exists before backfilling
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = primary_broker_id AND role = 'broker') THEN
    -- Clients are global; clear workspace links on client profiles
    UPDATE public.profiles
    SET supervising_broker_id = NULL, brokerage_id = NULL
    WHERE role = 'client';

    -- Properties: resolve from creator/assigned_by/list_agent_key, fallback to primary broker for legacy NULLs
    UPDATE public.properties p
    SET broker_id = COALESCE(
      (SELECT CASE WHEN pr.role = 'broker' THEN pr.id ELSE pr.supervising_broker_id END
       FROM public.profiles pr WHERE pr.id = p.created_by),
      (SELECT CASE WHEN pr.role = 'broker' THEN pr.id ELSE pr.supervising_broker_id END
       FROM public.profiles pr WHERE pr.id = p.assigned_by),
      (SELECT CASE WHEN pr.role = 'broker' THEN pr.id ELSE pr.supervising_broker_id END
       FROM public.profiles pr WHERE pr.id = p.list_agent_key),
      primary_broker_id
    )
    WHERE p.broker_id IS NULL;

    -- Subdivision projects
    UPDATE public.subdivision_projects sp
    SET broker_id = COALESCE(
      (SELECT CASE WHEN pr.role = 'broker' THEN pr.id ELSE pr.supervising_broker_id END
       FROM public.profiles pr WHERE pr.id = sp.created_by),
      primary_broker_id
    )
    WHERE sp.broker_id IS NULL;

    -- Inquiries: inherit from property, else assigned agent's broker, else primary broker for legacy rows
    UPDATE public.inquiries i
    SET broker_id = COALESCE(
      (SELECT p.broker_id FROM public.properties p WHERE p.id = i.property_id),
      (SELECT pr.supervising_broker_id FROM public.profiles pr WHERE pr.id = i.assigned_agent_id),
      primary_broker_id
    )
    WHERE i.broker_id IS NULL;

    -- Appointments: inherit from property/inquiry/agent, else primary broker; also link client_id by email
    UPDATE public.appointments a
    SET
      broker_id = COALESCE(
        a.broker_id,
        (SELECT p.broker_id FROM public.properties p WHERE p.id = a.property_id),
        (SELECT i.broker_id FROM public.inquiries i WHERE i.id = a.inquiry_id),
        (SELECT pr.supervising_broker_id FROM public.profiles pr WHERE pr.id = a.agent_id),
        primary_broker_id
      ),
      client_id = COALESCE(
        a.client_id,
        (SELECT pr.id FROM public.profiles pr WHERE lower(pr.email) = lower(a.client_email) AND pr.role = 'client' LIMIT 1)
      );

    -- Teams, invitations, grants, availability, transfers, audit
    UPDATE public.teams SET broker_id = COALESCE(
      (SELECT CASE WHEN pr.role = 'broker' THEN pr.id ELSE pr.supervising_broker_id END FROM public.profiles pr WHERE pr.id = lead_agent_id),
      primary_broker_id
    ) WHERE broker_id IS NULL;

    UPDATE public.agent_invitations SET broker_id = COALESCE(
      (SELECT CASE WHEN pr.role = 'broker' THEN pr.id ELSE pr.supervising_broker_id END FROM public.profiles pr WHERE pr.id = invited_by),
      primary_broker_id
    ) WHERE broker_id IS NULL;

    UPDATE public.agent_permission_grants SET broker_id = COALESCE(
      (SELECT pr.supervising_broker_id FROM public.profiles pr WHERE pr.id = agent_id),
      primary_broker_id
    ) WHERE broker_id IS NULL;

    UPDATE public.agent_availability_schedules SET broker_id = COALESCE(
      (SELECT pr.supervising_broker_id FROM public.profiles pr WHERE pr.id = agent_id),
      primary_broker_id
    ) WHERE broker_id IS NULL;

    UPDATE public.agent_responsibility_transfers SET broker_id = COALESCE(
      (SELECT CASE WHEN pr.role = 'broker' THEN pr.id ELSE pr.supervising_broker_id END FROM public.profiles pr WHERE pr.id = initiated_by),
      primary_broker_id
    ) WHERE broker_id IS NULL;

    UPDATE public.audit_events ae SET broker_id = COALESCE(
      (SELECT i.broker_id FROM public.inquiries i WHERE i.id = ae.inquiry_id),
      primary_broker_id
    ) WHERE ae.broker_id IS NULL;

    UPDATE public.agent_audit_events SET broker_id = primary_broker_id WHERE broker_id IS NULL;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. Workspace Helper Functions (SECURITY DEFINER)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_workspace_broker_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN p.role = 'broker' THEN p.id
    WHEN p.role = 'agent' THEN p.supervising_broker_id
    ELSE NULL
  END
  FROM public.profiles p
  WHERE p.id = (SELECT auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  );
$$;

-- ------------------------------------------------------------------------------
-- 6. Apply strict broker_id RLS policies
-- ------------------------------------------------------------------------------

-- PROPERTIES
CREATE POLICY "properties_select_workspace"
  ON public.properties FOR SELECT
  USING (
    standard_status = 'Active'
    OR (
      (SELECT auth.uid()) IS NOT NULL AND (
        public.is_admin_user()
        OR broker_id = (SELECT auth.uid())
        OR created_by = (SELECT auth.uid())
        OR list_agent_key = (SELECT auth.uid())
        OR assigned_by = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY "properties_insert_workspace"
  ON public.properties FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin_user()
    OR broker_id = public.current_workspace_broker_id()
  );

CREATE POLICY "properties_update_workspace"
  ON public.properties FOR UPDATE TO authenticated
  USING (
    public.is_admin_user()
    OR broker_id = (SELECT auth.uid())
    OR (created_by = (SELECT auth.uid()) AND broker_id = public.current_workspace_broker_id())
    OR (list_agent_key = (SELECT auth.uid()) AND broker_id = public.current_workspace_broker_id())
  )
  WITH CHECK (
    public.is_admin_user()
    OR broker_id = public.current_workspace_broker_id()
  );

CREATE POLICY "properties_delete_workspace"
  ON public.properties FOR DELETE TO authenticated
  USING (
    public.is_admin_user()
    OR broker_id = (SELECT auth.uid())
    OR (created_by = (SELECT auth.uid()) AND broker_id = public.current_workspace_broker_id())
  );

-- PROPERTY CONFIDENTIAL
CREATE POLICY "property_confidential_workspace"
  ON public.property_confidential FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_confidential.property_id
        AND (p.broker_id = (SELECT auth.uid()) OR p.list_agent_key = (SELECT auth.uid()) OR p.created_by = (SELECT auth.uid()))
    )
  )
  WITH CHECK (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_confidential.property_id
        AND (p.broker_id = (SELECT auth.uid()) OR p.created_by = (SELECT auth.uid()))
    )
  );

-- PROPERTY MEDIA / IMAGES / ROOMS
CREATE POLICY "property_media_select_public" ON public.property_media FOR SELECT USING (true);
CREATE POLICY "property_media_manage_workspace"
  ON public.property_media FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_media.property_id
        AND (p.broker_id = (SELECT auth.uid()) OR p.list_agent_key = (SELECT auth.uid()) OR p.created_by = (SELECT auth.uid()))
    )
  );

CREATE POLICY "property_images_select_public" ON public.property_images FOR SELECT USING (true);
CREATE POLICY "property_images_manage_workspace"
  ON public.property_images FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_images.property_id
        AND (p.broker_id = (SELECT auth.uid()) OR p.list_agent_key = (SELECT auth.uid()) OR p.created_by = (SELECT auth.uid()))
    )
  );

CREATE POLICY "property_rooms_select_public" ON public.property_rooms FOR SELECT USING (true);
CREATE POLICY "property_rooms_manage_workspace"
  ON public.property_rooms FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_rooms.property_id
        AND (p.broker_id = (SELECT auth.uid()) OR p.list_agent_key = (SELECT auth.uid()) OR p.created_by = (SELECT auth.uid()))
    )
  );

-- PROPERTY EDIT REQUESTS & AUDIT LOG
CREATE POLICY "property_edit_requests_workspace"
  ON public.property_edit_requests FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR agent_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_edit_requests.property_id AND p.broker_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "property_audit_log_workspace"
  ON public.property_audit_log FOR SELECT TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_audit_log.property_id
        AND (p.broker_id = (SELECT auth.uid()) OR p.list_agent_key = (SELECT auth.uid()) OR p.created_by = (SELECT auth.uid()))
    )
  );

-- SUBDIVISIONS (fix JWT_ROLE_BUG + isolate by broker_id)
CREATE POLICY "subdivision_projects_public_select"
  ON public.subdivision_projects FOR SELECT
  USING (status <> 'Archived' OR public.is_admin_user() OR broker_id = (SELECT auth.uid()));

CREATE POLICY "subdivision_projects_workspace_manage"
  ON public.subdivision_projects FOR ALL TO authenticated
  USING (public.is_admin_user() OR broker_id = (SELECT auth.uid()))
  WITH CHECK (public.is_admin_user() OR broker_id = (SELECT auth.uid()));

CREATE POLICY "subdivision_plans_public_select" ON public.subdivision_plans FOR SELECT USING (true);
CREATE POLICY "subdivision_plans_workspace_manage"
  ON public.subdivision_plans FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (SELECT 1 FROM public.subdivision_projects sp WHERE sp.id = subdivision_plans.project_id AND sp.broker_id = (SELECT auth.uid()))
  )
  WITH CHECK (
    public.is_admin_user()
    OR EXISTS (SELECT 1 FROM public.subdivision_projects sp WHERE sp.id = subdivision_plans.project_id AND sp.broker_id = (SELECT auth.uid()))
  );

CREATE POLICY "subdivision_lots_public_select" ON public.subdivision_lots FOR SELECT USING (true);
CREATE POLICY "subdivision_lots_workspace_manage"
  ON public.subdivision_lots FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (SELECT 1 FROM public.subdivision_projects sp WHERE sp.id = subdivision_lots.project_id AND sp.broker_id = (SELECT auth.uid()))
  )
  WITH CHECK (
    public.is_admin_user()
    OR EXISTS (SELECT 1 FROM public.subdivision_projects sp WHERE sp.id = subdivision_lots.project_id AND sp.broker_id = (SELECT auth.uid()))
  );

CREATE POLICY "subdivision_map_versions_public_select" ON public.subdivision_map_versions FOR SELECT USING (true);
CREATE POLICY "subdivision_map_versions_workspace_manage"
  ON public.subdivision_map_versions FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (SELECT 1 FROM public.subdivision_projects sp WHERE sp.id = subdivision_map_versions.project_id AND sp.broker_id = (SELECT auth.uid()))
  );

-- INQUIRIES & CHILD TABLES
CREATE POLICY "inquiries_public_insert" ON public.inquiries FOR INSERT WITH CHECK (true);

CREATE POLICY "inquiries_workspace_select"
  ON public.inquiries FOR SELECT TO authenticated
  USING (
    public.is_admin_user()
    OR broker_id = (SELECT auth.uid())
    OR assigned_agent_id = (SELECT auth.uid())
    OR client_id = (SELECT auth.uid())
  );

CREATE POLICY "inquiries_workspace_update"
  ON public.inquiries FOR UPDATE TO authenticated
  USING (
    public.is_admin_user()
    OR broker_id = (SELECT auth.uid())
    OR assigned_agent_id = (SELECT auth.uid())
  );

CREATE POLICY "inquiry_messages_workspace"
  ON public.inquiry_messages FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_messages.inquiry_id
        AND (i.broker_id = (SELECT auth.uid()) OR i.assigned_agent_id = (SELECT auth.uid()) OR i.client_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY "inquiry_internal_notes_workspace"
  ON public.inquiry_internal_notes FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_internal_notes.inquiry_id
        AND (i.broker_id = (SELECT auth.uid()) OR i.assigned_agent_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY "inquiry_follow_up_tasks_workspace"
  ON public.inquiry_follow_up_tasks FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR assigned_to = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_follow_up_tasks.inquiry_id
        AND (i.broker_id = (SELECT auth.uid()) OR i.assigned_agent_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY "inquiry_ai_summaries_workspace"
  ON public.inquiry_ai_summaries FOR SELECT TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_ai_summaries.inquiry_id
        AND (i.broker_id = (SELECT auth.uid()) OR i.assigned_agent_id = (SELECT auth.uid()))
    )
  );

CREATE POLICY "inquiry_chat_sessions_workspace"
  ON public.inquiry_chat_sessions FOR SELECT TO authenticated
  USING (
    public.is_admin_user()
    OR client_id = (SELECT auth.uid())
    OR agent_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_chat_sessions.inquiry_id AND i.broker_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "inquiry_assignment_audit_workspace"
  ON public.inquiry_assignment_audit FOR SELECT TO authenticated
  USING (
    public.is_admin_user()
    OR assigned_to = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_assignment_audit.inquiry_id AND i.broker_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "inquiry_reservation_kyc_workspace"
  ON public.inquiry_reservation_kyc FOR ALL TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_reservation_kyc.inquiry_id
        AND (i.broker_id = (SELECT auth.uid()) OR i.assigned_agent_id = (SELECT auth.uid()))
    )
  )
  WITH CHECK (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.inquiries i
      WHERE i.id = inquiry_reservation_kyc.inquiry_id
        AND (i.broker_id = (SELECT auth.uid()) OR i.assigned_agent_id = (SELECT auth.uid()))
    )
  );

-- APPOINTMENTS
CREATE POLICY "appointments_public_insert" ON public.appointments FOR INSERT WITH CHECK (true);

CREATE POLICY "appointments_workspace_select"
  ON public.appointments FOR SELECT TO authenticated
  USING (
    public.is_admin_user()
    OR broker_id = (SELECT auth.uid())
    OR agent_id = (SELECT auth.uid())
    OR client_id = (SELECT auth.uid())
  );

CREATE POLICY "appointments_workspace_update"
  ON public.appointments FOR UPDATE TO authenticated
  USING (
    public.is_admin_user()
    OR broker_id = (SELECT auth.uid())
    OR agent_id = (SELECT auth.uid())
  );

-- SALES & SALES TARGETS
CREATE POLICY "sales_workspace_select"
  ON public.sales FOR SELECT TO authenticated
  USING (
    public.is_admin_user()
    OR broker_id = (SELECT auth.uid())
    OR agent_id = (SELECT auth.uid())
  );

CREATE POLICY "sales_workspace_insert"
  ON public.sales FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin_user()
    OR broker_id = public.current_workspace_broker_id()
  );

CREATE POLICY "sales_workspace_update"
  ON public.sales FOR UPDATE TO authenticated
  USING (
    public.is_admin_user()
    OR broker_id = (SELECT auth.uid())
  );

CREATE POLICY "sales_targets_workspace"
  ON public.sales_targets FOR ALL TO authenticated
  USING (public.is_admin_user() OR broker_id = (SELECT auth.uid()))
  WITH CHECK (public.is_admin_user() OR broker_id = (SELECT auth.uid()));

-- AGENT WORKSPACE MANAGEMENT TABLES
CREATE POLICY "teams_workspace_manage"
  ON public.teams FOR ALL TO authenticated
  USING (public.is_admin_user() OR broker_id = public.current_workspace_broker_id())
  WITH CHECK (public.is_admin_user() OR broker_id = (SELECT auth.uid()));

CREATE POLICY "agent_invitations_public_token"
  ON public.agent_invitations FOR SELECT TO anon
  USING (status = 'pending' AND expires_at > now());

CREATE POLICY "agent_invitations_workspace_manage"
  ON public.agent_invitations FOR ALL TO authenticated
  USING (public.is_admin_user() OR broker_id = (SELECT auth.uid()) OR invited_by = (SELECT auth.uid()))
  WITH CHECK (public.is_admin_user() OR broker_id = (SELECT auth.uid()));

CREATE POLICY "agent_credential_documents_workspace"
  ON public.agent_credential_documents FOR SELECT TO authenticated
  USING (
    public.is_admin_user()
    OR owner_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = agent_credential_documents.owner_id AND p.supervising_broker_id = (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.agent_invitations ai
      WHERE ai.id = agent_credential_documents.invitation_id AND ai.broker_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "agent_permission_grants_workspace"
  ON public.agent_permission_grants FOR ALL TO authenticated
  USING (public.is_admin_user() OR broker_id = (SELECT auth.uid()) OR agent_id = (SELECT auth.uid()))
  WITH CHECK (public.is_admin_user() OR broker_id = (SELECT auth.uid()));

CREATE POLICY "agent_availability_schedules_workspace"
  ON public.agent_availability_schedules FOR ALL TO authenticated
  USING (public.is_admin_user() OR broker_id = (SELECT auth.uid()) OR agent_id = (SELECT auth.uid()))
  WITH CHECK (public.is_admin_user() OR broker_id = (SELECT auth.uid()) OR agent_id = (SELECT auth.uid()));

CREATE POLICY "agent_responsibility_transfers_workspace"
  ON public.agent_responsibility_transfers FOR ALL TO authenticated
  USING (public.is_admin_user() OR broker_id = (SELECT auth.uid()))
  WITH CHECK (public.is_admin_user() OR broker_id = (SELECT auth.uid()));

CREATE POLICY "brokerage_memberships_workspace"
  ON public.brokerage_memberships FOR ALL TO authenticated
  USING (public.is_admin_user() OR supervising_broker_id = (SELECT auth.uid()) OR agent_id = (SELECT auth.uid()))
  WITH CHECK (public.is_admin_user() OR supervising_broker_id = (SELECT auth.uid()));

-- AUDIT & NOTIFICATIONS
CREATE POLICY "audit_events_workspace_select"
  ON public.audit_events FOR SELECT TO authenticated
  USING (public.is_admin_user() OR broker_id = (SELECT auth.uid()));

CREATE POLICY "agent_audit_events_workspace_select"
  ON public.agent_audit_events FOR SELECT TO authenticated
  USING (public.is_admin_user() OR broker_id = (SELECT auth.uid()));

CREATE POLICY "notifications_own_only"
  ON public.notifications FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "notification_jobs_own_only"
  ON public.notification_jobs FOR SELECT TO authenticated
  USING (public.is_admin_user() OR recipient_id = (SELECT auth.uid())::text);

CREATE POLICY "notification_delivery_attempts_admin_only"
  ON public.notification_delivery_attempts FOR SELECT TO authenticated
  USING (
    public.is_admin_user()
    OR EXISTS (
      SELECT 1 FROM public.notification_jobs nj
      WHERE nj.id = notification_delivery_attempts.job_id AND nj.recipient_id = (SELECT auth.uid())::text
    )
  );
