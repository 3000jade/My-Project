-- Dedicated Client CRM table scoped by brokerage and assigned agent
CREATE TABLE IF NOT EXISTS public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  broker_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_agent_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  email text,
  phone text,
  preferred_location text,
  budget text,
  lead_status text NOT NULL DEFAULT 'NEW'
    CHECK (lead_status IN ('NEW', 'ACTIVE', 'VIEWING', 'CLOSED', 'INACTIVE')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clients_broker_updated
  ON public.clients (broker_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_clients_assigned_agent
  ON public.clients (assigned_agent_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_broker_email_unique
  ON public.clients (
    coalesce(broker_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(trim(email))
  )
  WHERE email IS NOT NULL AND trim(email) <> '';

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "clients_select_scoped" ON public.clients;
CREATE POLICY "clients_select_scoped"
  ON public.clients
  FOR SELECT
  TO authenticated
  USING (
    broker_id = auth.uid()
    OR assigned_agent_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "clients_insert_scoped" ON public.clients;
CREATE POLICY "clients_insert_scoped"
  ON public.clients
  FOR INSERT
  TO authenticated
  WITH CHECK (
    broker_id = auth.uid()
    OR assigned_agent_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'broker', 'agent')
    )
  );

DROP POLICY IF EXISTS "clients_update_scoped" ON public.clients;
CREATE POLICY "clients_update_scoped"
  ON public.clients
  FOR UPDATE
  TO authenticated
  USING (
    broker_id = auth.uid()
    OR assigned_agent_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "clients_delete_scoped" ON public.clients;
CREATE POLICY "clients_delete_scoped"
  ON public.clients
  FOR DELETE
  TO authenticated
  USING (
    broker_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- Backfill existing leads from public.inquiries
INSERT INTO public.clients (
  broker_id,
  assigned_agent_id,
  user_id,
  full_name,
  email,
  phone,
  lead_status,
  created_at,
  updated_at
)
SELECT DISTINCT ON (
  coalesce(i.broker_id, '00000000-0000-0000-0000-000000000000'::uuid),
  lower(trim(i.email))
)
  i.broker_id,
  i.assigned_agent_id,
  i.client_id,
  coalesce(nullif(trim(i.name), ''), 'Client'),
  lower(trim(i.email)),
  nullif(trim(i.phone), ''),
  'ACTIVE',
  coalesce(i.created_at, now()),
  coalesce(i.updated_at, i.created_at, now())
FROM public.inquiries i
WHERE i.email IS NOT NULL
  AND trim(i.email) <> ''
  AND lower(trim(i.email)) <> 'confidential@client.ph'
ORDER BY
  coalesce(i.broker_id, '00000000-0000-0000-0000-000000000000'::uuid),
  lower(trim(i.email)),
  i.updated_at DESC NULLS LAST,
  i.created_at DESC NULLS LAST
ON CONFLICT DO NOTHING;

-- Backfill any remaining leads from public.appointments
INSERT INTO public.clients (
  broker_id,
  assigned_agent_id,
  user_id,
  full_name,
  email,
  phone,
  lead_status,
  created_at,
  updated_at
)
SELECT DISTINCT ON (
  coalesce(a.broker_id, '00000000-0000-0000-0000-000000000000'::uuid),
  lower(trim(a.client_email))
)
  a.broker_id,
  a.agent_id,
  a.client_id,
  coalesce(nullif(trim(a.client_name), ''), 'Client'),
  lower(trim(a.client_email)),
  nullif(trim(a.client_phone), ''),
  'VIEWING',
  coalesce(a.created_at, now()),
  coalesce(a.updated_at, a.created_at, now())
FROM public.appointments a
WHERE a.client_email IS NOT NULL
  AND trim(a.client_email) <> ''
  AND lower(trim(a.client_email)) <> 'confidential@client.ph'
ORDER BY
  coalesce(a.broker_id, '00000000-0000-0000-0000-000000000000'::uuid),
  lower(trim(a.client_email)),
  a.updated_at DESC NULLS LAST,
  a.created_at DESC NULLS LAST
ON CONFLICT DO NOTHING;
