-- Broker Supervision & Property Isolation RLS Migration
-- 1. Adds explicit supervising_broker_id to profiles & brokerage_memberships
-- 2. Backfills from invited_by / verified_by where the actor is a broker
-- 3. Tightens RLS on public.properties & public.property_confidential so brokers
--    only view/manage their own listings and their supervised agents' listings.

-- 1. Explicit supervising_broker_id column + partial indexes
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS supervising_broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_supervising_broker_id
  ON public.profiles (supervising_broker_id)
  WHERE supervising_broker_id IS NOT NULL;

ALTER TABLE public.brokerage_memberships
  ADD COLUMN IF NOT EXISTS supervising_broker_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_brokerage_memberships_supervising_broker_id
  ON public.brokerage_memberships (supervising_broker_id)
  WHERE supervising_broker_id IS NOT NULL;

-- 2. Backfill supervising_broker_id from existing broker links
UPDATE public.brokerage_memberships bm
SET supervising_broker_id = COALESCE(
  CASE WHEN EXISTS (SELECT 1 FROM public.profiles b WHERE b.id = bm.invited_by AND b.role = 'broker') THEN bm.invited_by END,
  CASE WHEN EXISTS (SELECT 1 FROM public.profiles b WHERE b.id = bm.verified_by AND b.role = 'broker') THEN bm.verified_by END
)
WHERE bm.supervising_broker_id IS NULL
  AND (bm.invited_by IS NOT NULL OR bm.verified_by IS NOT NULL);

UPDATE public.profiles p
SET supervising_broker_id = COALESCE(
  (SELECT bm.supervising_broker_id FROM public.brokerage_memberships bm WHERE bm.agent_id = p.id AND bm.supervising_broker_id IS NOT NULL LIMIT 1),
  CASE WHEN EXISTS (SELECT 1 FROM public.profiles b WHERE b.id = p.verified_by AND b.role = 'broker') THEN p.verified_by END
)
WHERE p.role = 'agent'
  AND p.supervising_broker_id IS NULL;

-- 3. Helper function to check whether a broker supervises a given creator
CREATE OR REPLACE FUNCTION public.is_supervised_by_broker(target_user_id UUID, broker_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_user_id IS NOT NULL AND broker_id IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = target_user_id
        AND p.role = 'agent'
        AND (p.supervising_broker_id = broker_id OR p.verified_by = broker_id)
    )
    OR EXISTS (
      SELECT 1 FROM public.brokerage_memberships bm
      WHERE bm.agent_id = target_user_id
        AND (
          bm.supervising_broker_id = broker_id
          OR bm.invited_by = broker_id
          OR bm.verified_by = broker_id
        )
    )
  );
$$;

-- 4. Tighten RLS on public.properties
DROP POLICY IF EXISTS "Properties are publicly viewable by anyone." ON public.properties;
CREATE POLICY "Properties are publicly viewable by anyone."
  ON public.properties FOR SELECT
  USING (
    standard_status = 'Active'
    OR (
      (SELECT auth.uid()) IS NOT NULL
      AND (
        created_by = (SELECT auth.uid())
        OR assigned_by = (SELECT auth.uid())
        OR list_agent_key = (SELECT auth.uid())
        OR EXISTS (
          SELECT 1 FROM public.profiles
          WHERE id = (SELECT auth.uid()) AND role = 'admin'
        )
        OR (
          EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = (SELECT auth.uid()) AND role = 'broker'
          )
          AND public.is_supervised_by_broker(created_by, (SELECT auth.uid()))
        )
      )
    )
  );

DROP POLICY IF EXISTS "Property creators or admins can update properties." ON public.properties;
CREATE POLICY "Property creators or admins can update properties."
  ON public.properties FOR UPDATE
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR assigned_by = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'admin'
    )
    OR (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = (SELECT auth.uid()) AND role = 'broker'
      )
      AND public.is_supervised_by_broker(created_by, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Property creators or admins can delete properties." ON public.properties;
CREATE POLICY "Property creators or admins can delete properties."
  ON public.properties FOR DELETE
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR assigned_by = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'admin'
    )
    OR (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = (SELECT auth.uid()) AND role = 'broker'
      )
      AND public.is_supervised_by_broker(created_by, (SELECT auth.uid()))
    )
  );

-- 5. Tighten RLS on public.property_confidential (isolate confidential details per owner/supervising broker/assigned agent)
DROP POLICY IF EXISTS "Deny all public access to confidential property data" ON public.property_confidential;
DROP POLICY IF EXISTS "Agents, brokers, and admins can manage confidential property data" ON public.property_confidential;

CREATE POLICY "Authorized owners, supervising brokers, assigned agents, and admins can view confidential property data"
  ON public.property_confidential FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'admin'
    )
    OR EXISTS (
      SELECT 1 FROM public.properties prop
      WHERE prop.id = property_confidential.property_id
        AND (
          prop.created_by = (SELECT auth.uid())
          OR prop.assigned_by = (SELECT auth.uid())
          OR prop.list_agent_key = (SELECT auth.uid())
          OR (
            EXISTS (
              SELECT 1 FROM public.profiles
              WHERE id = (SELECT auth.uid()) AND role = 'broker'
            )
            AND public.is_supervised_by_broker(prop.created_by, (SELECT auth.uid()))
          )
        )
    )
  );

CREATE POLICY "Authorized owners, supervising brokers, and admins can manage confidential property data"
  ON public.property_confidential FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'admin'
    )
    OR EXISTS (
      SELECT 1 FROM public.properties prop
      WHERE prop.id = property_confidential.property_id
        AND (
          prop.created_by = (SELECT auth.uid())
          OR prop.assigned_by = (SELECT auth.uid())
          OR (
            EXISTS (
              SELECT 1 FROM public.profiles
              WHERE id = (SELECT auth.uid()) AND role = 'broker'
            )
            AND public.is_supervised_by_broker(prop.created_by, (SELECT auth.uid()))
          )
        )
    )
  );
