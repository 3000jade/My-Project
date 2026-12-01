-- Enterprise Scheduling Module (Phase 1)
-- Standalone tables, GiST overlap exclusion constraint, idempotency index, and atomic RPCs.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS scheduling_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  resource_type text NOT NULL CHECK (resource_type IN ('agent', 'room', 'property', 'vehicle', 'custom')),
  linked_user_id uuid NULL,
  timezone text NOT NULL DEFAULT 'Asia/Manila',
  capacity integer NOT NULL DEFAULT 1 CHECK (capacity = 1),
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS scheduling_resources_linked_user_uidx
  ON scheduling_resources (linked_user_id)
  WHERE linked_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS scheduling_availability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL UNIQUE REFERENCES scheduling_resources(id) ON DELETE CASCADE,
  weekly_hours jsonb NOT NULL,
  blackout_dates jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_by uuid NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scheduling_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NULL UNIQUE REFERENCES scheduling_resources(id) ON DELETE CASCADE,
  pre_buffer_minutes integer NOT NULL DEFAULT 15 CHECK (pre_buffer_minutes >= 0 AND pre_buffer_minutes <= 240),
  post_buffer_minutes integer NOT NULL DEFAULT 15 CHECK (post_buffer_minutes >= 0 AND post_buffer_minutes <= 240),
  min_lead_time_minutes integer NOT NULL DEFAULT 60 CHECK (min_lead_time_minutes >= 0),
  max_advance_days integer NOT NULL DEFAULT 60 CHECK (max_advance_days >= 1 AND max_advance_days <= 365),
  reschedule_cutoff_minutes integer NOT NULL DEFAULT 120 CHECK (reschedule_cutoff_minutes >= 0),
  cancel_cutoff_minutes integer NOT NULL DEFAULT 120 CHECK (cancel_cutoff_minutes >= 0),
  daily_cap integer NULL CHECK (daily_cap IS NULL OR daily_cap >= 1),
  weekly_cap integer NULL CHECK (weekly_cap IS NULL OR weekly_cap >= 1),
  slot_interval_minutes integer NOT NULL DEFAULT 30 CHECK (slot_interval_minutes IN (15, 30, 60)),
  updated_by uuid NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS scheduling_policies_default_uidx
  ON scheduling_policies ((resource_id IS NULL))
  WHERE resource_id IS NULL;

INSERT INTO scheduling_policies (resource_id)
SELECT NULL
WHERE NOT EXISTS (SELECT 1 FROM scheduling_policies WHERE resource_id IS NULL);

CREATE TABLE IF NOT EXISTS scheduling_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES scheduling_resources(id) ON DELETE RESTRICT,
  title text NOT NULL,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'PENDING', 'CANCELLED')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  time_range tstzrange GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)')) STORED,
  buffered_starts_at timestamptz NOT NULL,
  buffered_ends_at timestamptz NOT NULL,
  buffered_range tstzrange GENERATED ALWAYS AS (tstzrange(buffered_starts_at, buffered_ends_at, '[)')) STORED,
  timezone text NOT NULL DEFAULT 'Asia/Manila',
  version integer NOT NULL DEFAULT 1,
  idempotency_key text NULL,
  created_by uuid NOT NULL,
  updated_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scheduling_allocations_valid_window CHECK (
    ends_at > starts_at
    AND buffered_starts_at <= starts_at
    AND buffered_ends_at >= ends_at
  )
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'scheduling_allocations_no_overlap'
  ) THEN
    ALTER TABLE scheduling_allocations
      ADD CONSTRAINT scheduling_allocations_no_overlap
      EXCLUDE USING gist (
        resource_id WITH =,
        buffered_range WITH &&
      ) WHERE (status IN ('CONFIRMED', 'PENDING'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS scheduling_allocations_idempotency_uidx
  ON scheduling_allocations (created_by, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS scheduling_allocations_resource_starts_idx
  ON scheduling_allocations (resource_id, starts_at)
  WHERE status IN ('CONFIRMED', 'PENDING');

CREATE TABLE IF NOT EXISTS scheduling_outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('AllocationCreated', 'AllocationRescheduled', 'AllocationCancelled')),
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'DISPATCHED', 'FAILED')),
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  dispatched_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS scheduling_outbox_pending_idx
  ON scheduling_outbox_events (status, created_at)
  WHERE status = 'PENDING';

CREATE OR REPLACE FUNCTION create_scheduling_allocation(
  p_resource_id uuid,
  p_title text,
  p_notes text,
  p_status text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_buffered_starts_at timestamptz,
  p_buffered_ends_at timestamptz,
  p_timezone text,
  p_idempotency_key text,
  p_created_by uuid
) RETURNS scheduling_allocations
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_existing scheduling_allocations;
  v_created scheduling_allocations;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM scheduling_allocations
    WHERE created_by = p_created_by AND idempotency_key = p_idempotency_key
    LIMIT 1;

    IF FOUND THEN
      RETURN v_existing;
    END IF;
  END IF;

  INSERT INTO scheduling_allocations (
    resource_id, title, notes, status,
    starts_at, ends_at, buffered_starts_at, buffered_ends_at,
    timezone, idempotency_key, created_by
  )
  VALUES (
    p_resource_id, p_title, COALESCE(p_notes, ''), COALESCE(p_status, 'CONFIRMED'),
    p_starts_at, p_ends_at, p_buffered_starts_at, p_buffered_ends_at,
    COALESCE(p_timezone, 'Asia/Manila'), p_idempotency_key, p_created_by
  )
  RETURNING * INTO v_created;

  INSERT INTO scheduling_outbox_events (aggregate_id, event_type, payload)
  VALUES (
    v_created.id,
    'AllocationCreated',
    to_jsonb(v_created)
  );

  RETURN v_created;
END;
$$;

CREATE OR REPLACE FUNCTION reschedule_scheduling_allocation(
  p_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_buffered_starts_at timestamptz,
  p_buffered_ends_at timestamptz,
  p_status text,
  p_title text,
  p_notes text,
  p_expected_version integer,
  p_updated_by uuid
) RETURNS scheduling_allocations
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current scheduling_allocations;
  v_updated scheduling_allocations;
BEGIN
  SELECT * INTO v_current
  FROM scheduling_allocations
  WHERE id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF p_expected_version IS NOT NULL AND v_current.version <> p_expected_version THEN
    RAISE EXCEPTION 'VERSION_CONFLICT' USING ERRCODE = '40001';
  END IF;

  UPDATE scheduling_allocations
  SET
    starts_at = COALESCE(p_starts_at, starts_at),
    ends_at = COALESCE(p_ends_at, ends_at),
    buffered_starts_at = COALESCE(p_buffered_starts_at, buffered_starts_at),
    buffered_ends_at = COALESCE(p_buffered_ends_at, buffered_ends_at),
    status = COALESCE(p_status, status),
    title = COALESCE(p_title, title),
    notes = COALESCE(p_notes, notes),
    version = version + 1,
    updated_by = p_updated_by,
    updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_updated;

  INSERT INTO scheduling_outbox_events (aggregate_id, event_type, payload)
  VALUES (
    v_updated.id,
    CASE WHEN v_updated.status = 'CANCELLED' THEN 'AllocationCancelled' ELSE 'AllocationRescheduled' END,
    jsonb_build_object('before', to_jsonb(v_current), 'after', to_jsonb(v_updated))
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION cancel_scheduling_allocation(
  p_id uuid,
  p_updated_by uuid
) RETURNS scheduling_allocations
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current scheduling_allocations;
  v_updated scheduling_allocations;
BEGIN
  SELECT * INTO v_current
  FROM scheduling_allocations
  WHERE id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  UPDATE scheduling_allocations
  SET
    status = 'CANCELLED',
    version = version + 1,
    updated_by = p_updated_by,
    updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_updated;

  INSERT INTO scheduling_outbox_events (aggregate_id, event_type, payload)
  VALUES (
    v_updated.id,
    'AllocationCancelled',
    jsonb_build_object('before', to_jsonb(v_current), 'after', to_jsonb(v_updated))
  );

  RETURN v_updated;
END;
$$;
