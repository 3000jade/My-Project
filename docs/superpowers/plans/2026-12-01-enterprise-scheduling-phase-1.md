# Enterprise Scheduling Module (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a standalone, concurrency-safe Enterprise Scheduling Module (Phase 1) with PostgreSQL GiST double-booking protection, open time-slot calculation, policy enforcement, transactional outbox events, and a new Staff-only **Scheduling** sidebar section for Broker, Admin, and Agent portals.

**Architecture:** The backend adds five isolated `scheduling_*` tables with a PostgreSQL `btree_gist` exclusion constraint and atomic SQL RPC functions (`create_scheduling_allocation`, `reschedule_scheduling_allocation`, `cancel_scheduling_allocation`) called via `supabaseAdmin.rpc(...)`, paired with pure TypeScript services for policy validation and open-slot computation under `/api/scheduling`. The frontend adds a dedicated `Scheduling` group to `DashboardSidebar.jsx` for staff roles only and mounts `shadcn/ui`-based pages for slot picking, resource/working-hours management, and policy configuration.

**Tech Stack:** TypeScript 7, Express 5, Zod 4, Supabase PostgreSQL (`btree_gist`, `tstzrange`, PL/pgSQL RPCs), Vitest 5, React 19, Vite 8, Tailwind CSS v4, `shadcn/ui`, `date-fns`, `lucide-react`, Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-01-enterprise-scheduling-phase-1-design.md`

## Global Constraints

- **Separate Module Isolation:** Do not modify existing `/api/appointments` routes, `appointments` table, or `AgentScheduleCalendar.jsx`. All new tables use `scheduling_` prefix; all new endpoints live under `/api/scheduling`.
- **Staff Only (Phase 1):** Only `admin`, `broker`, and `agent` roles access `/api/scheduling/*` and see the `Scheduling` sidebar section. `client` receives `403` from API routes and sees no Scheduling sidebar links.
- **Zero Double-Bookings:** Active allocations (`CONFIRMED`, `PENDING`) enforce non-overlapping `buffered_range` per `resource_id` at the PostgreSQL level via `EXCLUDE USING gist`.
- **Idempotency & Atomic Outbox:** `POST /api/scheduling/allocations` honors `Idempotency-Key`; every create, reschedule, and cancel writes a `scheduling_outbox_events` row in the same database transaction.
- **Design System (`DESIGN.md` & `AGENTS.md`):** Use `shadcn/ui` components from `frontend/src/components/ui/`, render page titles inline via `useDashboardHeaderTitle(...)` (no subtitles under page titles), wrap pages in `PageContainer` / `SectionStack`, follow `#0F766E` / `#F8FAFC` / `#FFFFFF` / `#E2E8F0` tokens, and pass `npm run lint` in `frontend/` with zero `design-guardrails/*` warnings.

---

## File Structure Map

### Shared
- `shared/types/scheduling.ts` — Shared DTOs, enums, error codes, and policy/slot interfaces.

### Database
- `supabase/migrations/20261201000000_create_enterprise_scheduling_phase1.sql` — Tables, `btree_gist` exclusion constraint, idempotency index, default policy seed, and atomic RPCs.
- `backend/src/models/enterprise_scheduling_phase1_migration.sql` — Mirror for `backend/src/scripts/migrate.ts`.
- `backend/src/scripts/migrate.ts` — Register the new migration file.

### Backend
- `backend/src/schemas/scheduling.schema.ts` — Zod validation schemas for all `/api/scheduling/*` endpoints.
- `backend/src/services/schedulingPolicy.service.ts` — Pure rule evaluation (lead time, max advance horizon, cutoffs, working hours, blackouts, daily/weekly caps, buffer vs direct overlap).
- `backend/src/services/schedulingSlots.service.ts` — Pure open-slot generator (`FN-SCH-001`) with IANA timezone formatting.
- `backend/src/services/schedulingResource.service.ts` — Resource, availability, and policy persistence (Supabase + in-memory test fallback).
- `backend/src/services/schedulingAllocation.service.ts` — Allocation lifecycle (`FN-SCH-002`, `FN-SCH-003`, outbox recording, idempotency, `23P01` → `409 SLOT_TAKEN` mapping).
- `backend/src/controllers/scheduling.controller.ts` — Express controllers and role-scoping checks.
- `backend/src/routes/scheduling.routes.ts` — Express router mounted at `/api/scheduling`.
- `backend/src/routes/index.ts` — Mount `schedulingRoutes`.

### Frontend
- `frontend/src/services/schedulingService.js` — Axios client with `Idempotency-Key` support and structured error normalization.
- `frontend/src/components/scheduling/SchedulingErrorAlert.jsx` — Accessible `role="alert"` error translator (`FN-UI-006`).
- `frontend/src/components/scheduling/SlotPickerPanel.jsx` — Timezone-aware slot picker, capacity calendar, time pills, and idempotent submit (`FN-UI-001`).
- `frontend/src/components/scheduling/AllocationListPanel.jsx` — Bookings table with status badges, reschedule dialog, and cancel action.
- `frontend/src/components/scheduling/WorkingHoursEditor.jsx` — Weekly working-hours & blackout-date editor (`FN-UI-005`).
- `frontend/src/pages/portals/scheduling/SchedulingWorkspacePage.jsx` — Broker/Admin/Agent `Schedule & Slots` page.
- `frontend/src/pages/portals/scheduling/SchedulingResourcesPage.jsx` — Broker/Admin `Resources & Hours` page.
- `frontend/src/pages/portals/scheduling/SchedulingPoliciesPage.jsx` — Broker/Admin `Rules & Buffers` page.
- `frontend/src/pages/portals/scheduling/AgentSchedulingAvailabilityPage.jsx` — Agent `My Hours & Blackouts` page.
- `frontend/src/components/dashboard/DashboardSidebar.jsx` — Add `Scheduling` section for `admin`, `broker`, and `agent`.
- `frontend/src/App.jsx` — Register lazy-loaded routes under `/broker/scheduling*` and `/agent/scheduling*`.

---

### Task 1: Shared Types & Database Migration (GiST Exclusion Lock + Atomic RPCs)

**Files:**
- Create: `shared/types/scheduling.ts`
- Create: `supabase/migrations/20261201000000_create_enterprise_scheduling_phase1.sql`
- Create: `backend/src/models/enterprise_scheduling_phase1_migration.sql`
- Modify: `backend/src/scripts/migrate.ts:16-35`
- Test: `backend/tests/schedulingMigration.test.ts`

**Interfaces:**
- Produces: `SchedulingResourceType`, `AllocationStatus`, `SchedulingErrorCode`, `SchedulingResourceDTO`, `WeeklyHoursMap`, `BlackoutRangeDTO`, `SchedulingAvailabilityDTO`, `SchedulingPolicyDTO`, `OpenSlotDTO`, `SchedulingAllocationDTO`, `SchedulingOutboxEventDTO` in `shared/types/scheduling.ts`; SQL tables `scheduling_resources`, `scheduling_availability_rules`, `scheduling_policies`, `scheduling_allocations`, `scheduling_outbox_events` and RPCs `create_scheduling_allocation`, `reschedule_scheduling_allocation`, `cancel_scheduling_allocation`.

- [ ] **Step 1: Write the failing migration verification test**

Create `backend/tests/schedulingMigration.test.ts`:

```ts
import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';

const migrationPath = path.resolve(
  __dirname,
  '../../supabase/migrations/20261201000000_create_enterprise_scheduling_phase1.sql'
);
const modelCopyPath = path.resolve(
  __dirname,
  '../src/models/enterprise_scheduling_phase1_migration.sql'
);

describe('Enterprise Scheduling Phase 1 SQL Migration', () => {
  it('exists in supabase/migrations and backend/src/models with identical content', () => {
    expect(fs.existsSync(migrationPath)).toBe(true);
    expect(fs.existsSync(modelCopyPath)).toBe(true);
    expect(fs.readFileSync(migrationPath, 'utf8')).toBe(fs.readFileSync(modelCopyPath, 'utf8'));
  });

  it('defines btree_gist, all five tables, GiST exclusion constraint, idempotency index, and atomic RPCs', () => {
    const sql = fs.readFileSync(migrationPath, 'utf8');
    expect(sql).toMatch(/CREATE EXTENSION IF NOT EXISTS btree_gist/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS scheduling_resources/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS scheduling_availability_rules/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS scheduling_policies/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS scheduling_allocations/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS scheduling_outbox_events/i);
    expect(sql).toMatch(/EXCLUDE USING gist/i);
    expect(sql).toMatch(/scheduling_allocations_idempotency_uidx/i);
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION create_scheduling_allocation/i);
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION reschedule_scheduling_allocation/i);
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION cancel_scheduling_allocation/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/schedulingMigration.test.ts` (cwd: `backend/`)
Expected: FAIL because migration files do not exist yet.

- [ ] **Step 3: Create `shared/types/scheduling.ts`**

```ts
export type SchedulingResourceType = 'agent' | 'room' | 'property' | 'vehicle' | 'custom';
export type AllocationStatus = 'CONFIRMED' | 'PENDING' | 'CANCELLED';
export type OutboxEventType = 'AllocationCreated' | 'AllocationRescheduled' | 'AllocationCancelled';
export type OutboxEventStatus = 'PENDING' | 'DISPATCHED' | 'FAILED';

export type SchedulingErrorCode =
  | 'SLOT_TAKEN'
  | 'BUFFER_CONFLICT'
  | 'CUTOFF_VIOLATION'
  | 'OUTSIDE_WORKING_HOURS'
  | 'CAPACITY_CAP_EXCEEDED'
  | 'VERSION_CONFLICT'
  | 'RESOURCE_INACTIVE'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR';

export interface TimeWindowDTO {
  start: string; // "HH:MM" 24-hour local time
  end: string;   // "HH:MM" 24-hour local time
}

export interface DayAvailabilityDTO {
  enabled: boolean;
  windows: TimeWindowDTO[];
}

export type WeeklyHoursMap = Record<'0' | '1' | '2' | '3' | '4' | '5' | '6', DayAvailabilityDTO>;

export interface BlackoutRangeDTO {
  id: string;
  start_date: string; // "YYYY-MM-DD"
  end_date: string;   // "YYYY-MM-DD"
  reason: string;
}

export interface SchedulingResourceDTO {
  id: string;
  name: string;
  resource_type: SchedulingResourceType;
  linked_user_id: string | null;
  timezone: string;
  capacity: 1;
  is_active: boolean;
  metadata: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SchedulingAvailabilityDTO {
  resource_id: string;
  weekly_hours: WeeklyHoursMap;
  blackout_dates: BlackoutRangeDTO[];
  updated_by: string | null;
  updated_at: string;
}

export interface SchedulingPolicyDTO {
  id: string;
  resource_id: string | null;
  pre_buffer_minutes: number;
  post_buffer_minutes: number;
  min_lead_time_minutes: number;
  max_advance_days: number;
  reschedule_cutoff_minutes: number;
  cancel_cutoff_minutes: number;
  daily_cap: number | null;
  weekly_cap: number | null;
  slot_interval_minutes: 15 | 30 | 60;
  updated_by: string | null;
  updated_at: string;
}

export interface OpenSlotDTO {
  resource_id: string;
  starts_at: string;       // UTC ISO-8601
  ends_at: string;         // UTC ISO-8601
  local_date: string;      // YYYY-MM-DD in requested tz
  local_start: string;     // HH:MM in requested tz
  local_end: string;       // HH:MM in requested tz
  timezone: string;
  remaining_capacity: number;
}

export interface SchedulingAllocationDTO {
  id: string;
  resource_id: string;
  title: string;
  notes: string;
  status: AllocationStatus;
  starts_at: string;
  ends_at: string;
  buffered_starts_at: string;
  buffered_ends_at: string;
  timezone: string;
  version: number;
  idempotency_key: string | null;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SchedulingOutboxEventDTO {
  id: string;
  aggregate_id: string;
  event_type: OutboxEventType;
  payload: Record<string, unknown>;
  status: OutboxEventStatus;
  attempts: number;
  created_at: string;
  dispatched_at: string | null;
}
```

- [ ] **Step 4: Create the SQL migration and register it in `backend/src/scripts/migrate.ts`**

Write identical SQL to both `supabase/migrations/20261201000000_create_enterprise_scheduling_phase1.sql` and `backend/src/models/enterprise_scheduling_phase1_migration.sql`:

```sql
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
```

Add `'enterprise_scheduling_phase1_migration.sql'` to the `files` array in `backend/src/scripts/migrate.ts`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/schedulingMigration.test.ts` (cwd: `backend/`)
Expected: PASS (2 tests passed).

- [ ] **Step 6: Commit**

```bash
git add shared/types/scheduling.ts supabase/migrations/20261201000000_create_enterprise_scheduling_phase1.sql backend/src/models/enterprise_scheduling_phase1_migration.sql backend/src/scripts/migrate.ts backend/tests/schedulingMigration.test.ts
git commit -m "feat(scheduling): add shared types and Phase 1 Postgres schema with GiST lock"
```

---

### Task 2: Policy & Rules Validation Engine (`FN-SCH-005`)

**Files:**
- Create: `backend/src/services/schedulingPolicy.service.ts`
- Test: `backend/tests/schedulingPolicy.service.test.ts`

**Interfaces:**
- Consumes: `SchedulingPolicyDTO`, `SchedulingAvailabilityDTO`, `SchedulingAllocationDTO`, `SchedulingErrorCode` from `shared/types/scheduling.ts`.
- Produces: `DEFAULT_WEEKLY_HOURS`, `DEFAULT_SCHEDULING_POLICY`, `getLocalDateParts(date: Date, timeZone: string)`, `computeBufferedWindow(startsAt: Date, endsAt: Date, policy: SchedulingPolicyDTO)`, `validateAllocationPolicy(params)` returning `{ ok: true } | { ok: false; status: number; code: SchedulingErrorCode; message: string; details?: Record<string, unknown> }`.

- [ ] **Step 1: Write the failing unit tests**

Create `backend/tests/schedulingPolicy.service.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  DEFAULT_SCHEDULING_POLICY,
  DEFAULT_WEEKLY_HOURS,
  computeBufferedWindow,
  validateAllocationPolicy,
} from '../src/services/schedulingPolicy.service';
import type { SchedulingAllocationDTO, SchedulingAvailabilityDTO } from '../../shared/types/scheduling';

const baseAvailability: SchedulingAvailabilityDTO = {
  resource_id: 'res-1',
  weekly_hours: DEFAULT_WEEKLY_HOURS,
  blackout_dates: [{ id: 'b-1', start_date: '2026-12-10', end_date: '2026-12-11', reason: 'Holiday' }],
  updated_by: null,
  updated_at: '2026-12-01T00:00:00.000Z',
};

const existingBooking: SchedulingAllocationDTO = {
  id: 'alloc-1',
  resource_id: 'res-1',
  title: 'Site Tour',
  notes: '',
  status: 'CONFIRMED',
  starts_at: '2026-12-03T02:00:00.000Z',          // 10:00 Asia/Manila
  ends_at: '2026-12-03T03:00:00.000Z',            // 11:00 Asia/Manila
  buffered_starts_at: '2026-12-03T01:45:00.000Z', // 09:45 Asia/Manila
  buffered_ends_at: '2026-12-03T03:15:00.000Z',   // 11:15 Asia/Manila
  timezone: 'Asia/Manila',
  version: 1,
  idempotency_key: null,
  created_by: 'user-1',
  updated_by: null,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
};

describe('schedulingPolicy.service', () => {
  const now = new Date('2026-12-01T00:00:00.000Z'); // 08:00 Asia/Manila Tue

  it('computes buffered windows using pre and post buffer minutes', () => {
    const start = new Date('2026-12-03T02:00:00.000Z');
    const end = new Date('2026-12-03T03:00:00.000Z');
    const result = computeBufferedWindow(start, end, DEFAULT_SCHEDULING_POLICY);
    expect(result.bufferedStartsAt.toISOString()).toBe('2026-12-03T01:45:00.000Z');
    expect(result.bufferedEndsAt.toISOString()).toBe('2026-12-03T03:15:00.000Z');
  });

  it('rejects bookings inside minimum lead time with CUTOFF_VIOLATION', () => {
    const res = validateAllocationPolicy({
      startsAt: new Date('2026-12-01T00:30:00.000Z'), // 30m ahead (< 60m lead time)
      endsAt: new Date('2026-12-01T01:30:00.000Z'),
      resourceTimezone: 'Asia/Manila',
      availability: baseAvailability,
      policy: DEFAULT_SCHEDULING_POLICY,
      existingAllocations: [],
      now,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('CUTOFF_VIOLATION');
  });

  it('rejects bookings on a blackout date with OUTSIDE_WORKING_HOURS', () => {
    const res = validateAllocationPolicy({
      startsAt: new Date('2026-12-10T02:00:00.000Z'),
      endsAt: new Date('2026-12-10T03:00:00.000Z'),
      resourceTimezone: 'Asia/Manila',
      availability: baseAvailability,
      policy: DEFAULT_SCHEDULING_POLICY,
      existingAllocations: [],
      now,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('OUTSIDE_WORKING_HOURS');
  });

  it('classifies core overlap as 409 SLOT_TAKEN and buffer-only overlap as 422 BUFFER_CONFLICT', () => {
    const direct = validateAllocationPolicy({
      startsAt: new Date('2026-12-03T02:30:00.000Z'),
      endsAt: new Date('2026-12-03T03:30:00.000Z'),
      resourceTimezone: 'Asia/Manila',
      availability: baseAvailability,
      policy: DEFAULT_SCHEDULING_POLICY,
      existingAllocations: [existingBooking],
      now,
    });
    expect(direct.ok).toBe(false);
    if (!direct.ok) {
      expect(direct.status).toBe(409);
      expect(direct.code).toBe('SLOT_TAKEN');
    }

    const bufferOnly = validateAllocationPolicy({
      startsAt: new Date('2026-12-03T03:05:00.000Z'), // starts after 11:00 end, inside 11:15 buffer
      endsAt: new Date('2026-12-03T04:05:00.000Z'),
      resourceTimezone: 'Asia/Manila',
      availability: baseAvailability,
      policy: DEFAULT_SCHEDULING_POLICY,
      existingAllocations: [existingBooking],
      now,
    });
    expect(bufferOnly.ok).toBe(false);
    if (!bufferOnly.ok) {
      expect(bufferOnly.status).toBe(422);
      expect(bufferOnly.code).toBe('BUFFER_CONFLICT');
    }
  });

  it('rejects when daily_cap is reached with CAPACITY_CAP_EXCEEDED', () => {
    const res = validateAllocationPolicy({
      startsAt: new Date('2026-12-03T05:00:00.000Z'), // 13:00 Asia/Manila
      endsAt: new Date('2026-12-03T06:00:00.000Z'),
      resourceTimezone: 'Asia/Manila',
      availability: baseAvailability,
      policy: { ...DEFAULT_SCHEDULING_POLICY, daily_cap: 1 },
      existingAllocations: [existingBooking],
      now,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('CAPACITY_CAP_EXCEEDED');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/schedulingPolicy.service.test.ts` (cwd: `backend/`)
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `backend/src/services/schedulingPolicy.service.ts`**

```ts
import type {
  SchedulingAllocationDTO,
  SchedulingAvailabilityDTO,
  SchedulingErrorCode,
  SchedulingPolicyDTO,
  WeeklyHoursMap,
} from '../../../shared/types/scheduling';

export const DEFAULT_WEEKLY_HOURS: WeeklyHoursMap = {
  '0': { enabled: false, windows: [] },
  '1': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '2': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '3': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '4': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '5': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
  '6': { enabled: false, windows: [] },
};

export const DEFAULT_SCHEDULING_POLICY: SchedulingPolicyDTO = {
  id: 'default-policy',
  resource_id: null,
  pre_buffer_minutes: 15,
  post_buffer_minutes: 15,
  min_lead_time_minutes: 60,
  max_advance_days: 60,
  reschedule_cutoff_minutes: 120,
  cancel_cutoff_minutes: 120,
  daily_cap: null,
  weekly_cap: null,
  slot_interval_minutes: 30,
  updated_by: null,
  updated_at: new Date(0).toISOString(),
};

export interface LocalDateParts {
  dateStr: string;      // YYYY-MM-DD
  weekday: '0' | '1' | '2' | '3' | '4' | '5' | '6';
  minutesFromMidnight: number;
  timeStr: string;      // HH:MM
}

const WEEKDAY_MAP: Record<string, LocalDateParts['weekday']> = {
  Sun: '0',
  Mon: '1',
  Tue: '2',
  Wed: '3',
  Thu: '4',
  Fri: '5',
  Sat: '6',
};

export function getLocalDateParts(date: Date, timeZone: string): LocalDateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const year = pick('year');
  const month = pick('month');
  const day = pick('day');
  const rawHour = Number(pick('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(pick('minute'));
  const weekday = WEEKDAY_MAP[pick('weekday')] ?? '1';

  return {
    dateStr: `${year}-${month}-${day}`,
    weekday,
    minutesFromMidnight: hour * 60 + minute,
    timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

export function parseHhMmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function computeBufferedWindow(
  startsAt: Date,
  endsAt: Date,
  policy: Pick<SchedulingPolicyDTO, 'pre_buffer_minutes' | 'post_buffer_minutes'>
): { bufferedStartsAt: Date; bufferedEndsAt: Date } {
  const preMs = (policy.pre_buffer_minutes || 0) * 60_000;
  const postMs = (policy.post_buffer_minutes || 0) * 60_000;
  return {
    bufferedStartsAt: new Date(startsAt.getTime() - preMs),
    bufferedEndsAt: new Date(endsAt.getTime() + postMs),
  };
}

export type PolicyValidationResult =
  | { ok: true }
  | {
      ok: false;
      status: number;
      code: SchedulingErrorCode;
      message: string;
      details?: Record<string, unknown>;
    };

export interface ValidateAllocationPolicyInput {
  startsAt: Date;
  endsAt: Date;
  resourceTimezone: string;
  availability: SchedulingAvailabilityDTO;
  policy: SchedulingPolicyDTO;
  existingAllocations: SchedulingAllocationDTO[];
  excludeAllocationId?: string;
  originalStartsAt?: Date;
  action?: 'create' | 'reschedule' | 'cancel';
  now?: Date;
}

function getIsoWeekKey(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function validateAllocationPolicy(input: ValidateAllocationPolicyInput): PolicyValidationResult {
  const now = input.now ?? new Date();
  const action = input.action ?? 'create';
  const { startsAt, endsAt, resourceTimezone, availability, policy } = input;

  if (action === 'cancel' && input.originalStartsAt) {
    const minutesUntilStart = (input.originalStartsAt.getTime() - now.getTime()) / 60_000;
    if (minutesUntilStart < policy.cancel_cutoff_minutes) {
      return {
        ok: false,
        status: 422,
        code: 'CUTOFF_VIOLATION',
        message: `Bookings must be cancelled at least ${policy.cancel_cutoff_minutes} minutes before start time.`,
        details: { cancel_cutoff_minutes: policy.cancel_cutoff_minutes },
      };
    }
    return { ok: true };
  }

  if (action === 'reschedule' && input.originalStartsAt) {
    const minutesUntilOriginal = (input.originalStartsAt.getTime() - now.getTime()) / 60_000;
    if (minutesUntilOriginal < policy.reschedule_cutoff_minutes) {
      return {
        ok: false,
        status: 422,
        code: 'CUTOFF_VIOLATION',
        message: `Bookings must be rescheduled at least ${policy.reschedule_cutoff_minutes} minutes before start time.`,
        details: { reschedule_cutoff_minutes: policy.reschedule_cutoff_minutes },
      };
    }
  }

  if (endsAt.getTime() <= startsAt.getTime()) {
    return {
      ok: false,
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'End time must be after start time.',
    };
  }

  const leadMinutes = (startsAt.getTime() - now.getTime()) / 60_000;
  if (leadMinutes < policy.min_lead_time_minutes) {
    return {
      ok: false,
      status: 422,
      code: 'CUTOFF_VIOLATION',
      message: `Bookings require at least ${policy.min_lead_time_minutes} minutes advance notice.`,
      details: { min_lead_time_minutes: policy.min_lead_time_minutes },
    };
  }

  const maxAdvanceMs = policy.max_advance_days * 86_400_000;
  if (startsAt.getTime() - now.getTime() > maxAdvanceMs) {
    return {
      ok: false,
      status: 422,
      code: 'CUTOFF_VIOLATION',
      message: `Bookings cannot be scheduled more than ${policy.max_advance_days} days in advance.`,
      details: { max_advance_days: policy.max_advance_days },
    };
  }

  const startLocal = getLocalDateParts(startsAt, resourceTimezone);
  const endLocal = getLocalDateParts(endsAt, resourceTimezone);

  if (startLocal.dateStr !== endLocal.dateStr) {
    return {
      ok: false,
      status: 422,
      code: 'OUTSIDE_WORKING_HOURS',
      message: 'Bookings must start and end on the same local day.',
    };
  }

  const blackout = availability.blackout_dates.find(
    (b) => startLocal.dateStr >= b.start_date && startLocal.dateStr <= b.end_date
  );
  if (blackout) {
    return {
      ok: false,
      status: 422,
      code: 'OUTSIDE_WORKING_HOURS',
      message: `This date is blocked off (${blackout.reason || 'Unavailable'}).`,
      details: { blackout },
    };
  }

  const daySchedule = availability.weekly_hours[startLocal.weekday];
  const fitsWindow =
    Boolean(daySchedule?.enabled) &&
    daySchedule.windows.some((w) => {
      const winStart = parseHhMmToMinutes(w.start);
      const winEnd = parseHhMmToMinutes(w.end);
      return startLocal.minutesFromMidnight >= winStart && endLocal.minutesFromMidnight <= winEnd;
    });

  if (!fitsWindow) {
    return {
      ok: false,
      status: 422,
      code: 'OUTSIDE_WORKING_HOURS',
      message: 'Selected time falls outside the resource working hours.',
      details: { date: startLocal.dateStr, timezone: resourceTimezone },
    };
  }

  const activeOthers = input.existingAllocations.filter(
    (a) =>
      a.id !== input.excludeAllocationId &&
      (a.status === 'CONFIRMED' || a.status === 'PENDING')
  );

  const { bufferedStartsAt, bufferedEndsAt } = computeBufferedWindow(startsAt, endsAt, policy);

  for (const other of activeOthers) {
    const otherStart = new Date(other.starts_at).getTime();
    const otherEnd = new Date(other.ends_at).getTime();
    if (startsAt.getTime() < otherEnd && endsAt.getTime() > otherStart) {
      return {
        ok: false,
        status: 409,
        code: 'SLOT_TAKEN',
        message: 'This time slot is already booked.',
        details: { conflicting_allocation_id: other.id },
      };
    }

    const otherBufStart = new Date(other.buffered_starts_at).getTime();
    const otherBufEnd = new Date(other.buffered_ends_at).getTime();
    if (bufferedStartsAt.getTime() < otherBufEnd && bufferedEndsAt.getTime() > otherBufStart) {
      return {
        ok: false,
        status: 422,
        code: 'BUFFER_CONFLICT',
        message: 'This slot violates required pre- or post-booking buffer time.',
        details: {
          conflicting_allocation_id: other.id,
          pre_buffer_minutes: policy.pre_buffer_minutes,
          post_buffer_minutes: policy.post_buffer_minutes,
        },
      };
    }
  }

  if (policy.daily_cap !== null) {
    const sameDayCount = activeOthers.filter(
      (a) => getLocalDateParts(new Date(a.starts_at), resourceTimezone).dateStr === startLocal.dateStr
    ).length;
    if (sameDayCount >= policy.daily_cap) {
      return {
        ok: false,
        status: 422,
        code: 'CAPACITY_CAP_EXCEEDED',
        message: `Daily booking limit (${policy.daily_cap}) reached for this resource.`,
        details: { daily_cap: policy.daily_cap },
      };
    }
  }

  if (policy.weekly_cap !== null) {
    const targetWeek = getIsoWeekKey(startLocal.dateStr);
    const sameWeekCount = activeOthers.filter(
      (a) => getIsoWeekKey(getLocalDateParts(new Date(a.starts_at), resourceTimezone).dateStr) === targetWeek
    ).length;
    if (sameWeekCount >= policy.weekly_cap) {
      return {
        ok: false,
        status: 422,
        code: 'CAPACITY_CAP_EXCEEDED',
        message: `Weekly booking limit (${policy.weekly_cap}) reached for this resource.`,
        details: { weekly_cap: policy.weekly_cap },
      };
    }
  }

  return { ok: true };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/schedulingPolicy.service.test.ts` (cwd: `backend/`)
Expected: PASS (5 tests passed).

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/schedulingPolicy.service.ts backend/tests/schedulingPolicy.service.test.ts
git commit -m "feat(scheduling): add policy and rules validation engine"
```

---

### Task 3: Open Time-Slot Computation Engine (`FN-SCH-001`)

**Files:**
- Create: `backend/src/services/schedulingSlots.service.ts`
- Test: `backend/tests/schedulingSlots.service.test.ts`

**Interfaces:**
- Consumes: `getLocalDateParts`, `validateAllocationPolicy` from `backend/src/services/schedulingPolicy.service.ts`; `OpenSlotDTO`, `SchedulingResourceDTO`, `SchedulingAvailabilityDTO`, `SchedulingPolicyDTO`, `SchedulingAllocationDTO` from `shared/types/scheduling.ts`.
- Produces: `computeOpenSlotsForResource(params): OpenSlotDTO[]`.

- [ ] **Step 1: Write the failing unit tests**

Create `backend/tests/schedulingSlots.service.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { computeOpenSlotsForResource } from '../src/services/schedulingSlots.service';
import {
  DEFAULT_SCHEDULING_POLICY,
  DEFAULT_WEEKLY_HOURS,
} from '../src/services/schedulingPolicy.service';
import type { SchedulingAllocationDTO, SchedulingResourceDTO } from '../../shared/types/scheduling';

const resource: SchedulingResourceDTO = {
  id: 'res-1',
  name: 'Elena Rossi',
  resource_type: 'agent',
  linked_user_id: 'user-1',
  timezone: 'Asia/Manila',
  capacity: 1,
  is_active: true,
  metadata: {},
  created_by: null,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
};

describe('schedulingSlots.service', () => {
  const now = new Date('2026-12-01T00:00:00.000Z');

  it('generates open slots within working hours and excludes existing bookings plus buffers', () => {
    const existing: SchedulingAllocationDTO = {
      id: 'alloc-1',
      resource_id: 'res-1',
      title: 'Viewing',
      notes: '',
      status: 'CONFIRMED',
      starts_at: '2026-12-03T02:00:00.000Z',          // 10:00 Manila
      ends_at: '2026-12-03T03:00:00.000Z',            // 11:00 Manila
      buffered_starts_at: '2026-12-03T01:45:00.000Z', // 09:45 Manila
      buffered_ends_at: '2026-12-03T03:15:00.000Z',   // 11:15 Manila
      timezone: 'Asia/Manila',
      version: 1,
      idempotency_key: null,
      created_by: 'user-1',
      updated_by: null,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    };

    const slots = computeOpenSlotsForResource({
      resource,
      availability: {
        resource_id: 'res-1',
        weekly_hours: DEFAULT_WEEKLY_HOURS,
        blackout_dates: [],
        updated_by: null,
        updated_at: '2026-12-01T00:00:00.000Z',
      },
      policy: { ...DEFAULT_SCHEDULING_POLICY, slot_interval_minutes: 60 },
      existingAllocations: [existing],
      rangeStart: new Date('2026-12-03T00:00:00.000Z'),
      rangeEnd: new Date('2026-12-03T12:00:00.000Z'),
      durationMinutes: 60,
      viewerTimezone: 'Asia/Manila',
      now,
    });

    const localStarts = slots.map((s) => s.local_start);
    expect(localStarts).not.toContain('09:00'); // 09:00-10:00 buffered to 10:15 overlaps 09:45 buffer
    expect(localStarts).not.toContain('10:00');
    expect(localStarts).not.toContain('11:00'); // 11:00 buffered to 10:45 overlaps 11:15 buffer
    expect(localStarts).toContain('12:00');
    expect(localStarts).toContain('16:00');
  });

  it('formats local_date and local_start in the requested viewer timezone', () => {
    const slots = computeOpenSlotsForResource({
      resource,
      availability: {
        resource_id: 'res-1',
        weekly_hours: DEFAULT_WEEKLY_HOURS,
        blackout_dates: [],
        updated_by: null,
        updated_at: '2026-12-01T00:00:00.000Z',
      },
      policy: { ...DEFAULT_SCHEDULING_POLICY, slot_interval_minutes: 60 },
      existingAllocations: [],
      rangeStart: new Date('2026-12-03T00:00:00.000Z'),
      rangeEnd: new Date('2026-12-03T12:00:00.000Z'),
      durationMinutes: 60,
      viewerTimezone: 'UTC',
      now,
    });

    expect(slots[0].timezone).toBe('UTC');
    expect(slots[0].local_start).toBe('01:00'); // 09:00 Asia/Manila == 01:00 UTC
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/schedulingSlots.service.test.ts` (cwd: `backend/`)
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `backend/src/services/schedulingSlots.service.ts`**

```ts
import type {
  OpenSlotDTO,
  SchedulingAllocationDTO,
  SchedulingAvailabilityDTO,
  SchedulingPolicyDTO,
  SchedulingResourceDTO,
} from '../../../shared/types/scheduling';
import { getLocalDateParts, validateAllocationPolicy } from './schedulingPolicy.service';

export interface ComputeOpenSlotsInput {
  resource: SchedulingResourceDTO;
  availability: SchedulingAvailabilityDTO;
  policy: SchedulingPolicyDTO;
  existingAllocations: SchedulingAllocationDTO[];
  rangeStart: Date;
  rangeEnd: Date;
  durationMinutes: number;
  viewerTimezone: string;
  now?: Date;
}

export function computeOpenSlotsForResource(input: ComputeOpenSlotsInput): OpenSlotDTO[] {
  const {
    resource,
    availability,
    policy,
    existingAllocations,
    rangeStart,
    rangeEnd,
    durationMinutes,
    viewerTimezone,
    now = new Date(),
  } = input;

  if (!resource.is_active) return [];

  const stepMs = policy.slot_interval_minutes * 60_000;
  const durationMs = durationMinutes * 60_000;
  const slots: OpenSlotDTO[] = [];

  // Align cursor up to the nearest slot interval boundary
  const alignedStartMs = Math.ceil(rangeStart.getTime() / stepMs) * stepMs;

  for (let cursorMs = alignedStartMs; cursorMs + durationMs <= rangeEnd.getTime(); cursorMs += stepMs) {
    const startsAt = new Date(cursorMs);
    const endsAt = new Date(cursorMs + durationMs);

    const check = validateAllocationPolicy({
      startsAt,
      endsAt,
      resourceTimezone: resource.timezone,
      availability,
      policy,
      existingAllocations,
      action: 'create',
      now,
    });

    if (check.ok) {
      const startViewer = getLocalDateParts(startsAt, viewerTimezone);
      const endViewer = getLocalDateParts(endsAt, viewerTimezone);
      slots.push({
        resource_id: resource.id,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        local_date: startViewer.dateStr,
        local_start: startViewer.timeStr,
        local_end: endViewer.timeStr,
        timezone: viewerTimezone,
        remaining_capacity: 1,
      });
    }
  }

  return slots;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/schedulingSlots.service.test.ts` (cwd: `backend/`)
Expected: PASS (2 tests passed).

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/schedulingSlots.service.ts backend/tests/schedulingSlots.service.test.ts
git commit -m "feat(scheduling): add open time-slot computation engine"
```

---

### Task 4: Zod Schemas & Resource / Availability / Policy Service

**Files:**
- Create: `backend/src/schemas/scheduling.schema.ts`
- Create: `backend/src/services/schedulingResource.service.ts`
- Test: `backend/tests/schedulingResource.service.test.ts`

**Interfaces:**
- Consumes: `supabaseAdmin`, `isSupabaseConfigured` from `backend/src/config/supabase.ts`; `DEFAULT_WEEKLY_HOURS`, `DEFAULT_SCHEDULING_POLICY` from `backend/src/services/schedulingPolicy.service.ts`.
- Produces: Zod schemas (`createResourceSchema`, `updateResourceSchema`, `updateAvailabilitySchema`, `updatePolicySchema`, `querySlotsSchema`, `createAllocationSchema`, `rescheduleAllocationSchema`, `queryAllocationsSchema`) and `SchedulingResourceService` methods (`listResources`, `getResourceById`, `createResource`, `updateResource`, `getAvailability`, `upsertAvailability`, `listPolicies`, `getEffectivePolicy`, `upsertPolicy`, `resetInMemoryStoreForTests`).

- [ ] **Step 1: Write the failing unit tests**

Create `backend/tests/schedulingResource.service.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { SchedulingResourceService } from '../src/services/schedulingResource.service';
import { DEFAULT_WEEKLY_HOURS } from '../src/services/schedulingPolicy.service';

describe('SchedulingResourceService', () => {
  beforeEach(() => {
    SchedulingResourceService.resetInMemoryStoreForTests();
  });

  it('creates a flexible resource and returns default weekly availability', async () => {
    const created = await SchedulingResourceService.createResource(
      {
        name: 'Conference Room A',
        resource_type: 'room',
        timezone: 'Asia/Manila',
      },
      'broker-1'
    );
    expect(created.id).toBeTruthy();
    expect(created.resource_type).toBe('room');

    const availability = await SchedulingResourceService.getAvailability(created.id);
    expect(availability.weekly_hours['1'].enabled).toBe(true);
    expect(availability.blackout_dates).toEqual([]);
  });

  it('updates per-resource policy and falls back to default when no override exists', async () => {
    const room = await SchedulingResourceService.createResource(
      { name: 'Viewing Van 1', resource_type: 'vehicle', timezone: 'Asia/Manila' },
      'broker-1'
    );
    const defaultPolicy = await SchedulingResourceService.getEffectivePolicy(room.id);
    expect(defaultPolicy.pre_buffer_minutes).toBe(15);

    await SchedulingResourceService.upsertPolicy(
      room.id,
      { pre_buffer_minutes: 30, post_buffer_minutes: 30, daily_cap: 4 },
      'broker-1'
    );
    const overridden = await SchedulingResourceService.getEffectivePolicy(room.id);
    expect(overridden.pre_buffer_minutes).toBe(30);
    expect(overridden.daily_cap).toBe(4);
  });

  it('persists weekly hours and blackout dates for a resource', async () => {
    const room = await SchedulingResourceService.createResource(
      { name: 'Model Unit 4B', resource_type: 'property', timezone: 'Asia/Manila' },
      'broker-1'
    );
    const saved = await SchedulingResourceService.upsertAvailability(
      room.id,
      {
        weekly_hours: {
          ...DEFAULT_WEEKLY_HOURS,
          '6': { enabled: true, windows: [{ start: '10:00', end: '15:00' }] },
        },
        blackout_dates: [{ id: 'blk-1', start_date: '2026-12-25', end_date: '2026-12-26', reason: 'Christmas' }],
      },
      'broker-1'
    );
    expect(saved.weekly_hours['6'].enabled).toBe(true);
    expect(saved.blackout_dates).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/schedulingResource.service.test.ts` (cwd: `backend/`)
Expected: FAIL with module not found.

- [ ] **Step 3: Create `backend/src/schemas/scheduling.schema.ts`**

```ts
import { z } from 'zod';

const timeHhMm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM (24-hour)');
const dateYyyyMmDd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

export const createResourceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  resource_type: z.enum(['agent', 'room', 'property', 'vehicle', 'custom']),
  linked_user_id: z.string().uuid().nullable().optional(),
  timezone: z.string().trim().min(2).max(80).default('Asia/Manila'),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const updateResourceSchema = createResourceSchema.partial().extend({
  is_active: z.boolean().optional(),
});

const dayAvailabilitySchema = z.object({
  enabled: z.boolean(),
  windows: z.array(
    z.object({
      start: timeHhMm,
      end: timeHhMm,
    })
  ),
});

export const updateAvailabilitySchema = z.object({
  weekly_hours: z.object({
    '0': dayAvailabilitySchema,
    '1': dayAvailabilitySchema,
    '2': dayAvailabilitySchema,
    '3': dayAvailabilitySchema,
    '4': dayAvailabilitySchema,
    '5': dayAvailabilitySchema,
    '6': dayAvailabilitySchema,
  }),
  blackout_dates: z
    .array(
      z.object({
        id: z.string().min(1),
        start_date: dateYyyyMmDd,
        end_date: dateYyyyMmDd,
        reason: z.string().max(160).default(''),
      })
    )
    .default([]),
});

export const updatePolicySchema = z.object({
  pre_buffer_minutes: z.number().int().min(0).max(240).optional(),
  post_buffer_minutes: z.number().int().min(0).max(240).optional(),
  min_lead_time_minutes: z.number().int().min(0).max(43_200).optional(),
  max_advance_days: z.number().int().min(1).max(365).optional(),
  reschedule_cutoff_minutes: z.number().int().min(0).max(43_200).optional(),
  cancel_cutoff_minutes: z.number().int().min(0).max(43_200).optional(),
  daily_cap: z.number().int().min(1).max(100).nullable().optional(),
  weekly_cap: z.number().int().min(1).max(500).nullable().optional(),
  slot_interval_minutes: z.union([z.literal(15), z.literal(30), z.literal(60)]).optional(),
});

export const querySlotsSchema = z.object({
  resource_ids: z.string().min(1),
  start: z.string().datetime(),
  end: z.string().datetime(),
  duration: z.coerce.number().int().min(15).max(480).default(60),
  tz: z.string().trim().min(2).max(80).default('Asia/Manila'),
});

export const createAllocationSchema = z.object({
  resource_id: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  notes: z.string().max(1000).optional().default(''),
  status: z.enum(['CONFIRMED', 'PENDING']).optional().default('CONFIRMED'),
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
  timezone: z.string().trim().min(2).max(80).optional().default('Asia/Manila'),
});

export const rescheduleAllocationSchema = z.object({
  starts_at: z.string().datetime().optional(),
  ends_at: z.string().datetime().optional(),
  status: z.enum(['CONFIRMED', 'PENDING', 'CANCELLED']).optional(),
  title: z.string().trim().min(2).max(160).optional(),
  notes: z.string().max(1000).optional(),
  expected_version: z.number().int().min(1).optional(),
});

export const queryAllocationsSchema = z.object({
  resource_id: z.string().optional(),
  status: z.enum(['CONFIRMED', 'PENDING', 'CANCELLED']).optional(),
  start: z.string().datetime().optional(),
  end: z.string().datetime().optional(),
});
```

- [ ] **Step 4: Implement `backend/src/services/schedulingResource.service.ts`**

```ts
import crypto from 'crypto';
import { isSupabaseConfigured, supabaseAdmin } from '../config/supabase';
import {
  DEFAULT_SCHEDULING_POLICY,
  DEFAULT_WEEKLY_HOURS,
} from './schedulingPolicy.service';
import type {
  BlackoutRangeDTO,
  SchedulingAvailabilityDTO,
  SchedulingPolicyDTO,
  SchedulingResourceDTO,
  SchedulingResourceType,
  WeeklyHoursMap,
} from '../../../shared/types/scheduling';

const useInMemory = () => !isSupabaseConfigured || Boolean(process.env.VITEST);

const memResources = new Map<string, SchedulingResourceDTO>();
const memAvailability = new Map<string, SchedulingAvailabilityDTO>();
const memPolicies = new Map<string, SchedulingPolicyDTO>([
  ['default', { ...DEFAULT_SCHEDULING_POLICY }],
]);

export const SchedulingResourceService = {
  resetInMemoryStoreForTests(): void {
    memResources.clear();
    memAvailability.clear();
    memPolicies.clear();
    memPolicies.set('default', { ...DEFAULT_SCHEDULING_POLICY });
  },

  async listResources(filters?: {
    type?: SchedulingResourceType;
    includeInactive?: boolean;
  }): Promise<SchedulingResourceDTO[]> {
    if (useInMemory()) {
      return Array.from(memResources.values()).filter((r) => {
        if (!filters?.includeInactive && !r.is_active) return false;
        if (filters?.type && r.resource_type !== filters.type) return false;
        return true;
      });
    }

    let query = supabaseAdmin.from('scheduling_resources').select('*').order('name', { ascending: true });
    if (!filters?.includeInactive) query = query.eq('is_active', true);
    if (filters?.type) query = query.eq('resource_type', filters.type);
    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as SchedulingResourceDTO[];
  },

  async getResourceById(id: string): Promise<SchedulingResourceDTO | null> {
    if (useInMemory()) return memResources.get(id) ?? null;
    const { data, error } = await supabaseAdmin
      .from('scheduling_resources')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return (data as SchedulingResourceDTO) ?? null;
  },

  async createResource(
    payload: {
      name: string;
      resource_type: SchedulingResourceType;
      linked_user_id?: string | null;
      timezone?: string;
      metadata?: Record<string, unknown>;
    },
    actorId: string
  ): Promise<SchedulingResourceDTO> {
    const nowIso = new Date().toISOString();
    if (useInMemory()) {
      const created: SchedulingResourceDTO = {
        id: crypto.randomUUID(),
        name: payload.name,
        resource_type: payload.resource_type,
        linked_user_id: payload.linked_user_id ?? null,
        timezone: payload.timezone || 'Asia/Manila',
        capacity: 1,
        is_active: true,
        metadata: payload.metadata ?? {},
        created_by: actorId,
        created_at: nowIso,
        updated_at: nowIso,
      };
      memResources.set(created.id, created);
      return created;
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_resources')
      .insert({
        name: payload.name,
        resource_type: payload.resource_type,
        linked_user_id: payload.linked_user_id ?? null,
        timezone: payload.timezone || 'Asia/Manila',
        metadata: payload.metadata ?? {},
        created_by: actorId,
      })
      .select('*')
      .single();
    if (error) throw error;
    return data as SchedulingResourceDTO;
  },

  async updateResource(
    id: string,
    patch: Partial<{
      name: string;
      resource_type: SchedulingResourceType;
      linked_user_id: string | null;
      timezone: string;
      is_active: boolean;
      metadata: Record<string, unknown>;
    }>
  ): Promise<SchedulingResourceDTO | null> {
    if (useInMemory()) {
      const existing = memResources.get(id);
      if (!existing) return null;
      const updated: SchedulingResourceDTO = {
        ...existing,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      memResources.set(id, updated);
      return updated;
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_resources')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return (data as SchedulingResourceDTO) ?? null;
  },

  async getAvailability(resourceId: string): Promise<SchedulingAvailabilityDTO> {
    if (useInMemory()) {
      return (
        memAvailability.get(resourceId) ?? {
          resource_id: resourceId,
          weekly_hours: DEFAULT_WEEKLY_HOURS,
          blackout_dates: [],
          updated_by: null,
          updated_at: new Date(0).toISOString(),
        }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_availability_rules')
      .select('*')
      .eq('resource_id', resourceId)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      return {
        resource_id: resourceId,
        weekly_hours: DEFAULT_WEEKLY_HOURS,
        blackout_dates: [],
        updated_by: null,
        updated_at: new Date(0).toISOString(),
      };
    }
    return data as SchedulingAvailabilityDTO;
  },

  async upsertAvailability(
    resourceId: string,
    payload: { weekly_hours: WeeklyHoursMap; blackout_dates: BlackoutRangeDTO[] },
    actorId: string
  ): Promise<SchedulingAvailabilityDTO> {
    const nowIso = new Date().toISOString();
    if (useInMemory()) {
      const saved: SchedulingAvailabilityDTO = {
        resource_id: resourceId,
        weekly_hours: payload.weekly_hours,
        blackout_dates: payload.blackout_dates,
        updated_by: actorId,
        updated_at: nowIso,
      };
      memAvailability.set(resourceId, saved);
      return saved;
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_availability_rules')
      .upsert(
        {
          resource_id: resourceId,
          weekly_hours: payload.weekly_hours,
          blackout_dates: payload.blackout_dates,
          updated_by: actorId,
          updated_at: nowIso,
        },
        { onConflict: 'resource_id' }
      )
      .select('*')
      .single();
    if (error) throw error;
    return data as SchedulingAvailabilityDTO;
  },

  async listPolicies(): Promise<SchedulingPolicyDTO[]> {
    if (useInMemory()) return Array.from(memPolicies.values());
    const { data, error } = await supabaseAdmin.from('scheduling_policies').select('*');
    if (error) throw error;
    return (data || []) as SchedulingPolicyDTO[];
  },

  async getEffectivePolicy(resourceId: string): Promise<SchedulingPolicyDTO> {
    if (useInMemory()) {
      return (
        memPolicies.get(resourceId) ??
        memPolicies.get('default') ?? { ...DEFAULT_SCHEDULING_POLICY }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_policies')
      .select('*')
      .or(`resource_id.eq.${resourceId},resource_id.is.null`);
    if (error) throw error;
    const rows = (data || []) as SchedulingPolicyDTO[];
    return (
      rows.find((r) => r.resource_id === resourceId) ??
      rows.find((r) => r.resource_id === null) ?? { ...DEFAULT_SCHEDULING_POLICY }
    );
  },

  async upsertPolicy(
    scope: string,
    patch: Partial<Omit<SchedulingPolicyDTO, 'id' | 'resource_id' | 'updated_by' | 'updated_at'>>,
    actorId: string
  ): Promise<SchedulingPolicyDTO> {
    const isDefault = scope === 'default';
    const key = isDefault ? 'default' : scope;
    const nowIso = new Date().toISOString();

    if (useInMemory()) {
      const base = memPolicies.get(key) ?? memPolicies.get('default') ?? { ...DEFAULT_SCHEDULING_POLICY };
      const saved: SchedulingPolicyDTO = {
        ...base,
        ...patch,
        id: base.id || crypto.randomUUID(),
        resource_id: isDefault ? null : scope,
        updated_by: actorId,
        updated_at: nowIso,
      };
      memPolicies.set(key, saved);
      return saved;
    }

    if (isDefault) {
      const { data: existing } = await supabaseAdmin
        .from('scheduling_policies')
        .select('*')
        .is('resource_id', null)
        .maybeSingle();

      if (existing) {
        const { data, error } = await supabaseAdmin
          .from('scheduling_policies')
          .update({ ...patch, updated_by: actorId, updated_at: nowIso })
          .eq('id', existing.id)
          .select('*')
          .single();
        if (error) throw error;
        return data as SchedulingPolicyDTO;
      }
    }

    const { data, error } = await supabaseAdmin
      .from('scheduling_policies')
      .upsert(
        {
          ...patch,
          resource_id: isDefault ? null : scope,
          updated_by: actorId,
          updated_at: nowIso,
        },
        { onConflict: 'resource_id' }
      )
      .select('*')
      .single();
    if (error) throw error;
    return data as SchedulingPolicyDTO;
  },
};
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/schedulingResource.service.test.ts` (cwd: `backend/`)
Expected: PASS (3 tests passed).

- [ ] **Step 6: Commit**

```bash
git add backend/src/schemas/scheduling.schema.ts backend/src/services/schedulingResource.service.ts backend/tests/schedulingResource.service.test.ts
git commit -m "feat(scheduling): add Zod schemas and resource/availability/policy service"
```

---

### Task 5: Atomic Allocation Service, Controller & Express Routes (`FN-SCH-002`, `FN-SCH-003`)

**Files:**
- Create: `backend/src/services/schedulingAllocation.service.ts`
- Create: `backend/src/controllers/scheduling.controller.ts`
- Create: `backend/src/routes/scheduling.routes.ts`
- Modify: `backend/src/routes/index.ts:24-54`
- Test: `backend/tests/schedulingAllocation.service.test.ts`
- Test: `backend/tests/scheduling.routes.test.ts`

**Interfaces:**
- Consumes: `SchedulingResourceService`, `validateAllocationPolicy`, `computeBufferedWindow`, `computeOpenSlotsForResource`, `requireAuth`, `requireRole`, `validateBody`, `validateQuery`.
- Produces: `SchedulingServiceError` class (with `status`, `code`, `details`), `SchedulingAllocationService` (`listAllocations`, `createAllocation`, `rescheduleAllocation`, `cancelAllocation`, `getOutboxEventsForTests`, `resetInMemoryStoreForTests`), and Express routes mounted at `/api/scheduling`.

- [ ] **Step 1: Write the failing unit & route tests**

Create `backend/tests/schedulingAllocation.service.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { SchedulingResourceService } from '../src/services/schedulingResource.service';
import {
  SchedulingAllocationService,
  SchedulingServiceError,
} from '../src/services/schedulingAllocation.service';

describe('SchedulingAllocationService', () => {
  const now = new Date('2026-12-01T00:00:00.000Z');
  let resourceId: string;

  beforeEach(async () => {
    SchedulingResourceService.resetInMemoryStoreForTests();
    SchedulingAllocationService.resetInMemoryStoreForTests();
    const res = await SchedulingResourceService.createResource(
      { name: 'Room B', resource_type: 'room', timezone: 'Asia/Manila' },
      'broker-1'
    );
    resourceId = res.id;
  });

  it('creates an allocation, emits AllocationCreated outbox event, and deduplicates by Idempotency-Key', async () => {
    const first = await SchedulingAllocationService.createAllocation(
      {
        resource_id: resourceId,
        title: 'Client Briefing',
        notes: 'Bring floor plans',
        starts_at: '2026-12-03T02:00:00.000Z',
        ends_at: '2026-12-03T03:00:00.000Z',
        timezone: 'Asia/Manila',
      },
      { actorId: 'broker-1', idempotencyKey: 'idem-abc-123', now }
    );

    const replay = await SchedulingAllocationService.createAllocation(
      {
        resource_id: resourceId,
        title: 'Client Briefing',
        notes: 'Bring floor plans',
        starts_at: '2026-12-03T02:00:00.000Z',
        ends_at: '2026-12-03T03:00:00.000Z',
        timezone: 'Asia/Manila',
      },
      { actorId: 'broker-1', idempotencyKey: 'idem-abc-123', now }
    );

    expect(replay.id).toBe(first.id);
    const outbox = SchedulingAllocationService.getOutboxEventsForTests();
    expect(outbox).toHaveLength(1);
    expect(outbox[0].event_type).toBe('AllocationCreated');
  });

  it('rejects overlapping booking with 409 SLOT_TAKEN', async () => {
    await SchedulingAllocationService.createAllocation(
      {
        resource_id: resourceId,
        title: 'First Booking',
        starts_at: '2026-12-03T02:00:00.000Z',
        ends_at: '2026-12-03T03:00:00.000Z',
      },
      { actorId: 'broker-1', now }
    );

    await expect(
      SchedulingAllocationService.createAllocation(
        {
          resource_id: resourceId,
          title: 'Competing Booking',
          starts_at: '2026-12-03T02:30:00.000Z',
          ends_at: '2026-12-03T03:30:00.000Z',
        },
        { actorId: 'agent-1', now }
      )
    ).rejects.toMatchObject({
      status: 409,
      code: 'SLOT_TAKEN',
    } satisfies Partial<SchedulingServiceError>);
  });

  it('increments version on reschedule and records AllocationRescheduled and AllocationCancelled', async () => {
    const created = await SchedulingAllocationService.createAllocation(
      {
        resource_id: resourceId,
        title: 'Initial Slot',
        starts_at: '2026-12-03T02:00:00.000Z',
        ends_at: '2026-12-03T03:00:00.000Z',
      },
      { actorId: 'broker-1', now }
    );

    const moved = await SchedulingAllocationService.rescheduleAllocation(
      created.id,
      {
        starts_at: '2026-12-03T05:00:00.000Z',
        ends_at: '2026-12-03T06:00:00.000Z',
        expected_version: 1,
      },
      { actorId: 'broker-1', now }
    );
    expect(moved.version).toBe(2);

    const cancelled = await SchedulingAllocationService.cancelAllocation(created.id, {
      actorId: 'broker-1',
      now,
    });
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.version).toBe(3);

    const events = SchedulingAllocationService.getOutboxEventsForTests().map((e) => e.event_type);
    expect(events).toEqual(['AllocationCreated', 'AllocationRescheduled', 'AllocationCancelled']);
  });
});
```

Create `backend/tests/scheduling.routes.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import schedulingRoutes from '../src/routes/scheduling.routes';

describe('scheduling.routes', () => {
  it('registers all Phase 1 scheduling endpoints on the router', () => {
    const routes = (schedulingRoutes as any).stack
      .filter((layer: any) => layer.route)
      .map((layer: any) => ({
        path: layer.route.path,
        methods: Object.keys(layer.route.methods),
      }));

    expect(routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: '/resources', methods: expect.arrayContaining(['get']) }),
        expect.objectContaining({ path: '/resources', methods: expect.arrayContaining(['post']) }),
        expect.objectContaining({ path: '/resources/:id', methods: expect.arrayContaining(['patch']) }),
        expect.objectContaining({ path: '/resources/:id/availability', methods: expect.arrayContaining(['get']) }),
        expect.objectContaining({ path: '/resources/:id/availability', methods: expect.arrayContaining(['put']) }),
        expect.objectContaining({ path: '/policies', methods: expect.arrayContaining(['get']) }),
        expect.objectContaining({ path: '/policies/:scope', methods: expect.arrayContaining(['put']) }),
        expect.objectContaining({ path: '/slots', methods: expect.arrayContaining(['get']) }),
        expect.objectContaining({ path: '/allocations', methods: expect.arrayContaining(['get']) }),
        expect.objectContaining({ path: '/allocations', methods: expect.arrayContaining(['post']) }),
        expect.objectContaining({ path: '/allocations/:id', methods: expect.arrayContaining(['patch']) }),
        expect.objectContaining({ path: '/allocations/:id', methods: expect.arrayContaining(['delete']) }),
      ])
    );
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/schedulingAllocation.service.test.ts tests/scheduling.routes.test.ts` (cwd: `backend/`)
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `backend/src/services/schedulingAllocation.service.ts`**

```ts
import crypto from 'crypto';
import { isSupabaseConfigured, supabaseAdmin } from '../config/supabase';
import { SchedulingResourceService } from './schedulingResource.service';
import {
  computeBufferedWindow,
  validateAllocationPolicy,
} from './schedulingPolicy.service';
import type {
  AllocationStatus,
  SchedulingAllocationDTO,
  SchedulingErrorCode,
  SchedulingOutboxEventDTO,
} from '../../../shared/types/scheduling';

export class SchedulingServiceError extends Error {
  status: number;
  code: SchedulingErrorCode;
  details?: Record<string, unknown>;

  constructor(
    status: number,
    code: SchedulingErrorCode,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const useInMemory = () => !isSupabaseConfigured || Boolean(process.env.VITEST);

const memAllocations = new Map<string, SchedulingAllocationDTO>();
const memOutbox: SchedulingOutboxEventDTO[] = [];

function mapPgError(error: any): SchedulingServiceError {
  if (error?.code === '23P01') {
    return new SchedulingServiceError(
      409,
      'SLOT_TAKEN',
      'This time slot was just booked by another user.'
    );
  }
  if (error?.code === '40001' || String(error?.message || '').includes('VERSION_CONFLICT')) {
    return new SchedulingServiceError(
      409,
      'VERSION_CONFLICT',
      'This booking was modified by someone else. Please refresh and try again.'
    );
  }
  if (error?.code === 'P0002' || String(error?.message || '').includes('NOT_FOUND')) {
    return new SchedulingServiceError(404, 'NOT_FOUND', 'Booking not found.');
  }
  return new SchedulingServiceError(500, 'VALIDATION_ERROR', error?.message || 'Unexpected scheduling error.');
}

export const SchedulingAllocationService = {
  resetInMemoryStoreForTests(): void {
    memAllocations.clear();
    memOutbox.length = 0;
  },

  getOutboxEventsForTests(): SchedulingOutboxEventDTO[] {
    return [...memOutbox];
  },

  async listAllocations(filters?: {
    resource_id?: string;
    status?: AllocationStatus;
    start?: string;
    end?: string;
  }): Promise<SchedulingAllocationDTO[]> {
    if (useInMemory()) {
      return Array.from(memAllocations.values())
        .filter((a) => {
          if (filters?.resource_id && a.resource_id !== filters.resource_id) return false;
          if (filters?.status && a.status !== filters.status) return false;
          if (filters?.start && new Date(a.ends_at) <= new Date(filters.start)) return false;
          if (filters?.end && new Date(a.starts_at) >= new Date(filters.end)) return false;
          return true;
        })
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    }

    let query = supabaseAdmin
      .from('scheduling_allocations')
      .select('*')
      .order('starts_at', { ascending: true });
    if (filters?.resource_id) query = query.eq('resource_id', filters.resource_id);
    if (filters?.status) query = query.eq('status', filters.status);
    if (filters?.start) query = query.gt('ends_at', filters.start);
    if (filters?.end) query = query.lt('starts_at', filters.end);

    const { data, error } = await query;
    if (error) throw mapPgError(error);
    return (data || []) as SchedulingAllocationDTO[];
  },

  async getAllocationById(id: string): Promise<SchedulingAllocationDTO | null> {
    if (useInMemory()) return memAllocations.get(id) ?? null;
    const { data, error } = await supabaseAdmin
      .from('scheduling_allocations')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw mapPgError(error);
    return (data as SchedulingAllocationDTO) ?? null;
  },

  async createAllocation(
    payload: {
      resource_id: string;
      title: string;
      notes?: string;
      status?: 'CONFIRMED' | 'PENDING';
      starts_at: string;
      ends_at: string;
      timezone?: string;
    },
    ctx: { actorId: string; idempotencyKey?: string | null; now?: Date }
  ): Promise<SchedulingAllocationDTO> {
    if (ctx.idempotencyKey && useInMemory()) {
      const existing = Array.from(memAllocations.values()).find(
        (a) => a.created_by === ctx.actorId && a.idempotency_key === ctx.idempotencyKey
      );
      if (existing) return existing;
    }

    const resource = await SchedulingResourceService.getResourceById(payload.resource_id);
    if (!resource) {
      throw new SchedulingServiceError(404, 'NOT_FOUND', 'Scheduling resource not found.');
    }
    if (!resource.is_active) {
      throw new SchedulingServiceError(422, 'RESOURCE_INACTIVE', 'This resource is currently inactive.');
    }

    const [availability, policy, existingAllocations] = await Promise.all([
      SchedulingResourceService.getAvailability(resource.id),
      SchedulingResourceService.getEffectivePolicy(resource.id),
      this.listAllocations({ resource_id: resource.id }),
    ]);

    const startsAt = new Date(payload.starts_at);
    const endsAt = new Date(payload.ends_at);
    const check = validateAllocationPolicy({
      startsAt,
      endsAt,
      resourceTimezone: resource.timezone,
      availability,
      policy,
      existingAllocations,
      action: 'create',
      now: ctx.now,
    });
    if (!check.ok) {
      throw new SchedulingServiceError(check.status, check.code, check.message, check.details);
    }

    const { bufferedStartsAt, bufferedEndsAt } = computeBufferedWindow(startsAt, endsAt, policy);

    if (useInMemory()) {
      const nowIso = (ctx.now ?? new Date()).toISOString();
      const created: SchedulingAllocationDTO = {
        id: crypto.randomUUID(),
        resource_id: resource.id,
        title: payload.title,
        notes: payload.notes ?? '',
        status: payload.status ?? 'CONFIRMED',
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        buffered_starts_at: bufferedStartsAt.toISOString(),
        buffered_ends_at: bufferedEndsAt.toISOString(),
        timezone: payload.timezone || resource.timezone,
        version: 1,
        idempotency_key: ctx.idempotencyKey ?? null,
        created_by: ctx.actorId,
        updated_by: null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      memAllocations.set(created.id, created);
      memOutbox.push({
        id: crypto.randomUUID(),
        aggregate_id: created.id,
        event_type: 'AllocationCreated',
        payload: { ...created },
        status: 'PENDING',
        attempts: 0,
        created_at: nowIso,
        dispatched_at: null,
      });
      return created;
    }

    const { data, error } = await supabaseAdmin.rpc('create_scheduling_allocation', {
      p_resource_id: resource.id,
      p_title: payload.title,
      p_notes: payload.notes ?? '',
      p_status: payload.status ?? 'CONFIRMED',
      p_starts_at: startsAt.toISOString(),
      p_ends_at: endsAt.toISOString(),
      p_buffered_starts_at: bufferedStartsAt.toISOString(),
      p_buffered_ends_at: bufferedEndsAt.toISOString(),
      p_timezone: payload.timezone || resource.timezone,
      p_idempotency_key: ctx.idempotencyKey ?? null,
      p_created_by: ctx.actorId,
    });
    if (error) throw mapPgError(error);
    return data as SchedulingAllocationDTO;
  },

  async rescheduleAllocation(
    id: string,
    patch: {
      starts_at?: string;
      ends_at?: string;
      status?: AllocationStatus;
      title?: string;
      notes?: string;
      expected_version?: number;
    },
    ctx: { actorId: string; now?: Date }
  ): Promise<SchedulingAllocationDTO> {
    const existing = await this.getAllocationById(id);
    if (!existing) {
      throw new SchedulingServiceError(404, 'NOT_FOUND', 'Booking not found.');
    }
    if (patch.expected_version !== undefined && existing.version !== patch.expected_version) {
      throw new SchedulingServiceError(
        409,
        'VERSION_CONFLICT',
        'This booking was modified by someone else. Please refresh and try again.'
      );
    }

    if (patch.status === 'CANCELLED') {
      return this.cancelAllocation(id, ctx);
    }

    const resource = await SchedulingResourceService.getResourceById(existing.resource_id);
    if (!resource) {
      throw new SchedulingServiceError(404, 'NOT_FOUND', 'Scheduling resource not found.');
    }

    const [availability, policy, allForResource] = await Promise.all([
      SchedulingResourceService.getAvailability(resource.id),
      SchedulingResourceService.getEffectivePolicy(resource.id),
      this.listAllocations({ resource_id: resource.id }),
    ]);

    const startsAt = new Date(patch.starts_at ?? existing.starts_at);
    const endsAt = new Date(patch.ends_at ?? existing.ends_at);
    const check = validateAllocationPolicy({
      startsAt,
      endsAt,
      resourceTimezone: resource.timezone,
      availability,
      policy,
      existingAllocations: allForResource,
      excludeAllocationId: existing.id,
      originalStartsAt: new Date(existing.starts_at),
      action: 'reschedule',
      now: ctx.now,
    });
    if (!check.ok) {
      throw new SchedulingServiceError(check.status, check.code, check.message, check.details);
    }

    const { bufferedStartsAt, bufferedEndsAt } = computeBufferedWindow(startsAt, endsAt, policy);

    if (useInMemory()) {
      const nowIso = (ctx.now ?? new Date()).toISOString();
      const updated: SchedulingAllocationDTO = {
        ...existing,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        buffered_starts_at: bufferedStartsAt.toISOString(),
        buffered_ends_at: bufferedEndsAt.toISOString(),
        status: patch.status ?? existing.status,
        title: patch.title ?? existing.title,
        notes: patch.notes ?? existing.notes,
        version: existing.version + 1,
        updated_by: ctx.actorId,
        updated_at: nowIso,
      };
      memAllocations.set(id, updated);
      memOutbox.push({
        id: crypto.randomUUID(),
        aggregate_id: updated.id,
        event_type: 'AllocationRescheduled',
        payload: { before: existing, after: updated },
        status: 'PENDING',
        attempts: 0,
        created_at: nowIso,
        dispatched_at: null,
      });
      return updated;
    }

    const { data, error } = await supabaseAdmin.rpc('reschedule_scheduling_allocation', {
      p_id: id,
      p_starts_at: startsAt.toISOString(),
      p_ends_at: endsAt.toISOString(),
      p_buffered_starts_at: bufferedStartsAt.toISOString(),
      p_buffered_ends_at: bufferedEndsAt.toISOString(),
      p_status: patch.status ?? null,
      p_title: patch.title ?? null,
      p_notes: patch.notes ?? null,
      p_expected_version: patch.expected_version ?? null,
      p_updated_by: ctx.actorId,
    });
    if (error) throw mapPgError(error);
    return data as SchedulingAllocationDTO;
  },

  async cancelAllocation(
    id: string,
    ctx: { actorId: string; now?: Date }
  ): Promise<SchedulingAllocationDTO> {
    const existing = await this.getAllocationById(id);
    if (!existing) {
      throw new SchedulingServiceError(404, 'NOT_FOUND', 'Booking not found.');
    }

    const [availability, policy] = await Promise.all([
      SchedulingResourceService.getAvailability(existing.resource_id),
      SchedulingResourceService.getEffectivePolicy(existing.resource_id),
    ]);

    const check = validateAllocationPolicy({
      startsAt: new Date(existing.starts_at),
      endsAt: new Date(existing.ends_at),
      resourceTimezone: existing.timezone,
      availability,
      policy,
      existingAllocations: [],
      originalStartsAt: new Date(existing.starts_at),
      action: 'cancel',
      now: ctx.now,
    });
    if (!check.ok) {
      throw new SchedulingServiceError(check.status, check.code, check.message, check.details);
    }

    if (useInMemory()) {
      const nowIso = (ctx.now ?? new Date()).toISOString();
      const updated: SchedulingAllocationDTO = {
        ...existing,
        status: 'CANCELLED',
        version: existing.version + 1,
        updated_by: ctx.actorId,
        updated_at: nowIso,
      };
      memAllocations.set(id, updated);
      memOutbox.push({
        id: crypto.randomUUID(),
        aggregate_id: updated.id,
        event_type: 'AllocationCancelled',
        payload: { before: existing, after: updated },
        status: 'PENDING',
        attempts: 0,
        created_at: nowIso,
        dispatched_at: null,
      });
      return updated;
    }

    const { data, error } = await supabaseAdmin.rpc('cancel_scheduling_allocation', {
      p_id: id,
      p_updated_by: ctx.actorId,
    });
    if (error) throw mapPgError(error);
    return data as SchedulingAllocationDTO;
  },
};
```

- [ ] **Step 4: Implement `backend/src/controllers/scheduling.controller.ts` and `backend/src/routes/scheduling.routes.ts`, and mount in `backend/src/routes/index.ts`**

Create `backend/src/controllers/scheduling.controller.ts`:

```ts
import { Request, Response } from 'express';
import { SchedulingResourceService } from '../services/schedulingResource.service';
import {
  SchedulingAllocationService,
  SchedulingServiceError,
} from '../services/schedulingAllocation.service';
import { computeOpenSlotsForResource } from '../services/schedulingSlots.service';

function handleSchedulingError(res: Response, error: unknown): void {
  if (error instanceof SchedulingServiceError) {
    res.status(error.status).json({
      success: false,
      code: error.code,
      message: error.message,
      details: error.details ?? {},
    });
    return;
  }
  res.status(500).json({
    success: false,
    code: 'VALIDATION_ERROR',
    message: error instanceof Error ? error.message : 'Unexpected scheduling error.',
    details: {},
  });
}

function getActor(req: Request) {
  const user = (req as any).user || {};
  return {
    id: String(user.id || ''),
    role: String(user.role || '').toLowerCase(),
  };
}

export const SchedulingController = {
  async listResources(req: Request, res: Response) {
    try {
      const type = req.query.type ? String(req.query.type) as any : undefined;
      const includeInactive = req.query.include_inactive === 'true';
      const data = await SchedulingResourceService.listResources({ type, includeInactive });
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async createResource(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const data = await SchedulingResourceService.createResource(req.body, actor.id);
      res.status(201).json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async updateResource(req: Request, res: Response) {
    try {
      const data = await SchedulingResourceService.updateResource(req.params.id, req.body);
      if (!data) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Resource not found.' });
        return;
      }
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async getAvailability(req: Request, res: Response) {
    try {
      const data = await SchedulingResourceService.getAvailability(req.params.id);
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async upsertAvailability(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const resource = await SchedulingResourceService.getResourceById(req.params.id);
      if (!resource) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Resource not found.' });
        return;
      }
      if (actor.role === 'agent' && resource.linked_user_id !== actor.id) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN',
          message: 'Agents can only edit availability for their own linked resource.',
        });
        return;
      }
      const data = await SchedulingResourceService.upsertAvailability(req.params.id, req.body, actor.id);
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async listPolicies(_req: Request, res: Response) {
    try {
      const data = await SchedulingResourceService.listPolicies();
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async upsertPolicy(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const data = await SchedulingResourceService.upsertPolicy(req.params.scope, req.body, actor.id);
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async querySlots(req: Request, res: Response) {
    try {
      const { resource_ids, start, end, duration, tz } = req.query as any;
      const ids = String(resource_ids)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const rangeStart = new Date(start);
      const rangeEnd = new Date(end);
      const allSlots = [];

      for (const id of ids) {
        const resource = await SchedulingResourceService.getResourceById(id);
        if (!resource || !resource.is_active) continue;
        const [availability, policy, existingAllocations] = await Promise.all([
          SchedulingResourceService.getAvailability(id),
          SchedulingResourceService.getEffectivePolicy(id),
          SchedulingAllocationService.listAllocations({ resource_id: id }),
        ]);
        const slots = computeOpenSlotsForResource({
          resource,
          availability,
          policy,
          existingAllocations,
          rangeStart,
          rangeEnd,
          durationMinutes: Number(duration) || 60,
          viewerTimezone: String(tz || 'Asia/Manila'),
        });
        allSlots.push(...slots);
      }

      res.json({ success: true, data: allSlots });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async listAllocations(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const rows = await SchedulingAllocationService.listAllocations(req.query as any);
      if (actor.role === 'agent') {
        const resources = await SchedulingResourceService.listResources({ includeInactive: true });
        const ownResourceIds = new Set(
          resources.filter((r) => r.linked_user_id === actor.id).map((r) => r.id)
        );
        const scoped = rows.filter(
          (a) => a.created_by === actor.id || ownResourceIds.has(a.resource_id)
        );
        res.json({ success: true, data: scoped });
        return;
      }
      res.json({ success: true, data: rows });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async createAllocation(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const idempotencyKey = req.header('Idempotency-Key') || null;
      const data = await SchedulingAllocationService.createAllocation(req.body, {
        actorId: actor.id,
        idempotencyKey,
      });
      res.status(201).json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async rescheduleAllocation(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const existing = await SchedulingAllocationService.getAllocationById(req.params.id);
      if (!existing) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Booking not found.' });
        return;
      }
      if (actor.role === 'agent') {
        const resource = await SchedulingResourceService.getResourceById(existing.resource_id);
        if (existing.created_by !== actor.id && resource?.linked_user_id !== actor.id) {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN',
            message: 'You can only modify your own bookings.',
          });
          return;
        }
      }
      const data = await SchedulingAllocationService.rescheduleAllocation(req.params.id, req.body, {
        actorId: actor.id,
      });
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },

  async cancelAllocation(req: Request, res: Response) {
    try {
      const actor = getActor(req);
      const existing = await SchedulingAllocationService.getAllocationById(req.params.id);
      if (!existing) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Booking not found.' });
        return;
      }
      if (actor.role === 'agent') {
        const resource = await SchedulingResourceService.getResourceById(existing.resource_id);
        if (existing.created_by !== actor.id && resource?.linked_user_id !== actor.id) {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN',
            message: 'You can only cancel your own bookings.',
          });
          return;
        }
      }
      const data = await SchedulingAllocationService.cancelAllocation(req.params.id, {
        actorId: actor.id,
      });
      res.json({ success: true, data });
    } catch (error) {
      handleSchedulingError(res, error);
    }
  },
};
```

Create `backend/src/routes/scheduling.routes.ts`:

```ts
import { Router } from 'express';
import { SchedulingController } from '../controllers/scheduling.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import {
  createAllocationSchema,
  createResourceSchema,
  queryAllocationsSchema,
  querySlotsSchema,
  rescheduleAllocationSchema,
  updateAvailabilitySchema,
  updatePolicySchema,
  updateResourceSchema,
} from '../schemas/scheduling.schema';

const router = Router();
const STAFF_ROLES = ['admin', 'broker', 'agent'];
const COORDINATOR_ROLES = ['admin', 'broker'];

router.use(requireAuth, requireRole(STAFF_ROLES));

// Resources
router.get('/resources', SchedulingController.listResources);
router.post('/resources', requireRole(COORDINATOR_ROLES), validateBody(createResourceSchema), SchedulingController.createResource);
router.patch('/resources/:id', requireRole(COORDINATOR_ROLES), validateBody(updateResourceSchema), SchedulingController.updateResource);

// Availability
router.get('/resources/:id/availability', SchedulingController.getAvailability);
router.put('/resources/:id/availability', validateBody(updateAvailabilitySchema), SchedulingController.upsertAvailability);

// Policies
router.get('/policies', SchedulingController.listPolicies);
router.put('/policies/:scope', requireRole(COORDINATOR_ROLES), validateBody(updatePolicySchema), SchedulingController.upsertPolicy);

// Open slots & Allocations
router.get('/slots', validateQuery(querySlotsSchema), SchedulingController.querySlots);
router.get('/allocations', validateQuery(queryAllocationsSchema), SchedulingController.listAllocations);
router.post('/allocations', validateBody(createAllocationSchema), SchedulingController.createAllocation);
router.patch('/allocations/:id', validateBody(rescheduleAllocationSchema), SchedulingController.rescheduleAllocation);
router.delete('/allocations/:id', SchedulingController.cancelAllocation);

export default router;
```

In `backend/src/routes/index.ts`, import `schedulingRoutes from './scheduling.routes';` and add `router.use('/scheduling', schedulingRoutes);`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run tests/schedulingAllocation.service.test.ts tests/scheduling.routes.test.ts` (cwd: `backend/`)
Expected: PASS (4 tests passed).

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/schedulingAllocation.service.ts backend/src/controllers/scheduling.controller.ts backend/src/routes/scheduling.routes.ts backend/src/routes/index.ts backend/tests/schedulingAllocation.service.test.ts backend/tests/scheduling.routes.test.ts
git commit -m "feat(scheduling): add atomic allocation service, controller, and /api/scheduling routes"
```

---

### Task 6: Frontend Scheduling API Client & Accessible Error Banner (`FN-UI-006`)

**Files:**
- Create: `frontend/src/services/schedulingService.js`
- Create: `frontend/src/components/scheduling/SchedulingErrorAlert.jsx`
- Test: `frontend/tests/SchedulingErrorAlert.test.jsx`

**Interfaces:**
- Consumes: `apiClient` from `frontend/src/services/apiClient.js`; `Alert`, `AlertTitle`, `AlertDescription` from `@/components/ui/alert`.
- Produces: `schedulingService` (`listResources`, `createResource`, `updateResource`, `getAvailability`, `saveAvailability`, `listPolicies`, `savePolicy`, `getOpenSlots`, `listAllocations`, `createAllocation`, `rescheduleAllocation`, `cancelAllocation`) and `<SchedulingErrorAlert error={error} onDismiss={fn} />`.

- [ ] **Step 1: Write the failing component test**

Create `frontend/tests/SchedulingErrorAlert.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SchedulingErrorAlert from '../src/components/scheduling/SchedulingErrorAlert';

describe('SchedulingErrorAlert', () => {
  it('renders plain-English guidance for SLOT_TAKEN with role="alert"', () => {
    render(<SchedulingErrorAlert error={{ code: 'SLOT_TAKEN', message: 'Taken' }} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/already been booked/i);
  });

  it('renders plain-English guidance for BUFFER_CONFLICT', () => {
    render(<SchedulingErrorAlert error={{ code: 'BUFFER_CONFLICT', message: 'Buffer hit' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/buffer time/i);
  });

  it('renders nothing when error is null', () => {
    const { container } = render(<SchedulingErrorAlert error={null} />);
    expect(container.firstChild).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/SchedulingErrorAlert.test.jsx` (cwd: `frontend/`)
Expected: FAIL with module not found.

- [ ] **Step 3: Create `frontend/src/services/schedulingService.js`**

```js
import apiClient from './apiClient';

function normalizeError(err) {
  const payload = err?.response?.data;
  return {
    status: err?.response?.status || 500,
    code: payload?.code || 'VALIDATION_ERROR',
    message: payload?.message || payload?.error || err?.message || 'Request failed.',
    details: payload?.details || {},
  };
}

async function unwrap(promise) {
  try {
    const res = await promise;
    return res.data?.data ?? res.data;
  } catch (err) {
    throw normalizeError(err);
  }
}

export const schedulingService = {
  listResources: (params = {}) => unwrap(apiClient.get('/scheduling/resources', { params })),
  createResource: (body) => unwrap(apiClient.post('/scheduling/resources', body)),
  updateResource: (id, body) => unwrap(apiClient.patch(`/scheduling/resources/${id}`, body)),
  getAvailability: (resourceId) => unwrap(apiClient.get(`/scheduling/resources/${resourceId}/availability`)),
  saveAvailability: (resourceId, body) =>
    unwrap(apiClient.put(`/scheduling/resources/${resourceId}/availability`, body)),
  listPolicies: () => unwrap(apiClient.get('/scheduling/policies')),
  savePolicy: (scope, body) => unwrap(apiClient.put(`/scheduling/policies/${scope}`, body)),
  getOpenSlots: (params) => unwrap(apiClient.get('/scheduling/slots', { params })),
  listAllocations: (params = {}) => unwrap(apiClient.get('/scheduling/allocations', { params })),
  createAllocation: (body, idempotencyKey) =>
    unwrap(
      apiClient.post('/scheduling/allocations', body, {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      })
    ),
  rescheduleAllocation: (id, body) => unwrap(apiClient.patch(`/scheduling/allocations/${id}`, body)),
  cancelAllocation: (id) => unwrap(apiClient.delete(`/scheduling/allocations/${id}`)),
};
```

- [ ] **Step 4: Create `frontend/src/components/scheduling/SchedulingErrorAlert.jsx`**

```jsx
import React from 'react';
import { AlertCircle, X } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

const ERROR_COPY = {
  SLOT_TAKEN: {
    title: 'Time slot unavailable',
    body: 'This time slot has already been booked by someone else. Please pick another open slot.',
  },
  BUFFER_CONFLICT: {
    title: 'Buffer time conflict',
    body: 'This slot overlaps the required prep or travel buffer time around another booking. Choose a slightly earlier or later time.',
  },
  CUTOFF_VIOLATION: {
    title: 'Outside booking window',
    body: 'This change falls outside the allowed notice or cutoff window configured by your brokerage.',
  },
  OUTSIDE_WORKING_HOURS: {
    title: 'Outside working hours',
    body: 'This resource is unavailable or blocked off during the selected date and time.',
  },
  CAPACITY_CAP_EXCEEDED: {
    title: 'Booking limit reached',
    body: 'This resource has reached its daily or weekly booking limit.',
  },
  VERSION_CONFLICT: {
    title: 'Schedule updated elsewhere',
    body: 'Another team member just changed this booking. Refresh the schedule and try again.',
  },
};

export default function SchedulingErrorAlert({ error, onDismiss }) {
  if (!error) return null;
  const copy = ERROR_COPY[error.code] || {
    title: 'Could not complete scheduling action',
    body: error.message || 'Please check your selection and try again.',
  };

  return (
    <Alert variant="destructive" role="alert" aria-live="assertive" className="relative pr-10">
      <AlertCircle className="size-4" />
      <AlertTitle>{copy.title}</AlertTitle>
      <AlertDescription>{copy.body}</AlertDescription>
      {onDismiss && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Dismiss error"
          onClick={onDismiss}
          className="absolute right-2 top-2 size-7"
        >
          <X className="size-4" />
        </Button>
      )}
    </Alert>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/SchedulingErrorAlert.test.jsx` (cwd: `frontend/`)
Expected: PASS (3 tests passed).

- [ ] **Step 6: Commit**

```bash
git add frontend/src/services/schedulingService.js frontend/src/components/scheduling/SchedulingErrorAlert.jsx frontend/tests/SchedulingErrorAlert.test.jsx
git commit -m "feat(scheduling): add frontend scheduling service and accessible error alert"
```

---

### Task 7: Interactive Slot Picker & Allocations List (`FN-UI-001`)

**Files:**
- Create: `frontend/src/components/scheduling/SlotPickerPanel.jsx`
- Create: `frontend/src/components/scheduling/AllocationListPanel.jsx`
- Test: `frontend/tests/SlotPickerPanel.test.jsx`

**Interfaces:**
- Consumes: `schedulingService`, `SchedulingErrorAlert`, shadcn `Card`, `Button`, `Calendar`, `Input`, `Label`, `Select`, `Badge`, `Table`, `Dialog`.
- Produces: `<SlotPickerPanel resources={[]} onBooked={fn} />` and `<AllocationListPanel allocations={[]} resources={[]} onChanged={fn} />`.

- [ ] **Step 1: Write the failing component test**

Create `frontend/tests/SlotPickerPanel.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SlotPickerPanel from '../src/components/scheduling/SlotPickerPanel';
import { schedulingService } from '../src/services/schedulingService';

vi.mock('../src/services/schedulingService', () => ({
  schedulingService: {
    getOpenSlots: vi.fn(),
    createAllocation: vi.fn(),
  },
}));

const resources = [
  { id: 'res-1', name: 'Conference Room A', resource_type: 'room', timezone: 'Asia/Manila' },
];

describe('SlotPickerPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    schedulingService.getOpenSlots.mockResolvedValue([
      {
        resource_id: 'res-1',
        starts_at: '2026-12-03T02:00:00.000Z',
        ends_at: '2026-12-03T03:00:00.000Z',
        local_date: '2026-12-03',
        local_start: '10:00',
        local_end: '11:00',
        timezone: 'Asia/Manila',
        remaining_capacity: 1,
      },
    ]);
    schedulingService.createAllocation.mockResolvedValue({ id: 'alloc-1', status: 'CONFIRMED' });
  });

  it('fetches open slots, lets user select a pill, and sends an Idempotency-Key on submit', async () => {
    const onBooked = vi.fn();
    render(<SlotPickerPanel resources={resources} onBooked={onBooked} />);

    const pill = await screen.findByRole('button', { name: /10:00/i });
    fireEvent.click(pill);

    fireEvent.change(screen.getByLabelText(/booking title/i), {
      target: { value: 'Client Closing Meeting' },
    });
    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => expect(schedulingService.createAllocation).toHaveBeenCalledTimes(1));
    const [payload, idempotencyKey] = schedulingService.createAllocation.mock.calls[0];
    expect(payload.title).toBe('Client Closing Meeting');
    expect(typeof idempotencyKey).toBe('string');
    expect(idempotencyKey.length).toBeGreaterThan(8);
    expect(onBooked).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/SlotPickerPanel.test.jsx` (cwd: `frontend/`)
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `frontend/src/components/scheduling/SlotPickerPanel.jsx` and `AllocationListPanel.jsx`**

Create `frontend/src/components/scheduling/SlotPickerPanel.jsx`:

```jsx
import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, Globe } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { schedulingService } from '@/services/schedulingService';
import SchedulingErrorAlert from './SchedulingErrorAlert';

const TIMEZONES = [
  { value: 'Asia/Manila', label: 'Asia/Manila (UTC+8)' },
  { value: 'UTC', label: 'UTC (UTC+0)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (UTC+8)' },
  { value: 'America/New_York', label: 'America/New_York' },
];

const DURATIONS = [30, 60, 90, 120];

function makeIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function SlotPickerPanel({ resources = [], onBooked }) {
  const [resourceId, setResourceId] = useState(resources[0]?.id || '');
  const [timezone, setTimezone] = useState('Asia/Manila');
  const [duration, setDuration] = useState(60);
  const [selectedDate, setSelectedDate] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!resourceId && resources[0]?.id) {
      setResourceId(resources[0].id);
    }
  }, [resources, resourceId]);

  useEffect(() => {
    if (!resourceId) return;
    let active = true;
    setLoadingSlots(true);
    setError(null);

    const start = new Date();
    const end = new Date(start.getTime() + 14 * 86_400_000);

    schedulingService
      .getOpenSlots({
        resource_ids: resourceId,
        start: start.toISOString(),
        end: end.toISOString(),
        duration,
        tz: timezone,
      })
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setSlots(list);
        setSelectedSlot(null);
        if (list.length > 0) {
          setSelectedDate(list[0].local_date);
        }
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [resourceId, duration, timezone]);

  const availableDates = useMemo(() => new Set(slots.map((s) => s.local_date)), [slots]);
  const daySlots = useMemo(
    () => (selectedDate ? slots.filter((s) => s.local_date === selectedDate) : slots),
    [slots, selectedDate]
  );

  const selectedResource = resources.find((r) => r.id === resourceId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSlot || !title.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    const idempotencyKey = makeIdempotencyKey();

    try {
      const created = await schedulingService.createAllocation(
        {
          resource_id: resourceId,
          title: title.trim(),
          notes: notes.trim(),
          starts_at: selectedSlot.starts_at,
          ends_at: selectedSlot.ends_at,
          timezone,
        },
        idempotencyKey
      );
      setTitle('');
      setNotes('');
      setSelectedSlot(null);
      if (onBooked) onBooked(created);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="border-outline bg-surface">
      <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-outline">
        <CardTitle className="text-base font-semibold text-on-surface flex items-center gap-2">
          <CalendarDays className="size-4 text-primary" />
          Book an Open Slot
        </CardTitle>
        <Badge variant="outline" className="gap-1 font-normal text-on-surface-variant">
          <Globe className="size-3.5" />
          {timezone}
        </Badge>
      </CardHeader>

      <CardContent className="p-6 flex flex-col gap-6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="sched-resource">Resource</Label>
            <select
              id="sched-resource"
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              className="h-10 rounded-md border border-outline bg-surface px-3 text-sm text-on-surface"
            >
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.resource_type})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="sched-duration">Duration</Label>
            <select
              id="sched-duration"
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="h-10 rounded-md border border-outline bg-surface px-3 text-sm text-on-surface"
            >
              {DURATIONS.map((mins) => (
                <option key={mins} value={mins}>
                  {mins} minutes
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="sched-timezone">Viewing Timezone</Label>
            <select
              id="sched-timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="h-10 rounded-md border border-outline bg-surface px-3 text-sm text-on-surface"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedResource && selectedResource.timezone !== timezone && (
          <p className="text-xs text-on-surface-variant">
            Resource local timezone: {selectedResource.timezone}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 border border-outline rounded-lg p-2 bg-surface">
            <Calendar
              mode="single"
              selected={selectedDate ? new Date(`${selectedDate}T00:00:00`) : undefined}
              onSelect={(day) => {
                if (!day) return;
                const y = day.getFullYear();
                const m = String(day.getMonth() + 1).padStart(2, '0');
                const d = String(day.getDate()).padStart(2, '0');
                setSelectedDate(`${y}-${m}-${d}`);
                setSelectedSlot(null);
              }}
              disabled={(day) => {
                const y = day.getFullYear();
                const m = String(day.getMonth() + 1).padStart(2, '0');
                const d = String(day.getDate()).padStart(2, '0');
                return !availableDates.has(`${y}-${m}-${d}`);
              }}
            />
          </div>

          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-on-surface flex items-center gap-2">
                <Clock className="size-4 text-primary" />
                Available Times {selectedDate ? `(${selectedDate})` : ''}
              </span>
              <span className="text-xs text-on-surface-variant">
                {loadingSlots ? 'Loading...' : `${daySlots.length} open`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {daySlots.map((slot) => {
                const isSelected = selectedSlot?.starts_at === slot.starts_at;
                return (
                  <Button
                    key={slot.starts_at}
                    type="button"
                    variant={isSelected ? 'default' : 'outline'}
                    onClick={() => setSelectedSlot(slot)}
                    className="justify-center tabular-nums"
                  >
                    {slot.local_start} – {slot.local_end}
                  </Button>
                );
              })}
              {!loadingSlots && daySlots.length === 0 && (
                <p className="col-span-full text-sm text-on-surface-variant py-4">
                  No open slots available for this date.
                </p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 border-t border-outline pt-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="booking-title">Booking Title</Label>
                <Input
                  id="booking-title"
                  placeholder="e.g., Property Site Tour — Unit 4B"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="booking-notes">Notes (optional)</Label>
                <Input
                  id="booking-notes"
                  placeholder="Meeting details or preparation notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                disabled={!selectedSlot || !title.trim() || submitting}
                className="w-full sm:w-auto self-end"
              >
                {submitting ? 'Booking...' : 'Confirm Booking'}
              </Button>
            </form>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
```

Create `frontend/src/components/scheduling/AllocationListPanel.jsx`:

```jsx
import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { schedulingService } from '@/services/schedulingService';
import SchedulingErrorAlert from './SchedulingErrorAlert';

const STATUS_CLASS = {
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200 line-through',
};

export default function AllocationListPanel({ allocations = [], resources = [], onChanged }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  const resourceMap = Object.fromEntries(resources.map((r) => [r.id, r]));

  const handleCancel = async (id) => {
    setBusyId(id);
    setError(null);
    try {
      await schedulingService.cancelAllocation(id);
      if (onChanged) onChanged();
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="border-outline bg-surface">
      <CardHeader className="border-b border-outline">
        <CardTitle className="text-base font-semibold text-on-surface">
          Scheduled Allocations
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 flex flex-col gap-4">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />
        {allocations.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No allocations scheduled yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {allocations.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-outline p-4 bg-surface"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-on-surface">{item.title}</span>
                    <Badge variant="outline" className={STATUS_CLASS[item.status] || ''}>
                      {item.status}
                    </Badge>
                  </div>
                  <span className="text-xs text-on-surface-variant">
                    {resourceMap[item.resource_id]?.name || item.resource_id} ·{' '}
                    {new Date(item.starts_at).toLocaleString('en-PH', {
                      timeZone: item.timezone || 'Asia/Manila',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    ({item.timezone || 'Asia/Manila'})
                  </span>
                </div>
                {item.status !== 'CANCELLED' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyId === item.id}
                    onClick={() => handleCancel(item.id)}
                  >
                    {busyId === item.id ? 'Cancelling...' : 'Cancel'}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/SlotPickerPanel.test.jsx` (cwd: `frontend/`)
Expected: PASS (1 test passed).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/scheduling/SlotPickerPanel.jsx frontend/src/components/scheduling/AllocationListPanel.jsx frontend/tests/SlotPickerPanel.test.jsx
git commit -m "feat(scheduling): add SlotPickerPanel and AllocationListPanel components"
```

---

### Task 8: Working Hours & Blackout Dates Editor (`FN-UI-005`)

**Files:**
- Create: `frontend/src/components/scheduling/WorkingHoursEditor.jsx`
- Test: `frontend/tests/WorkingHoursEditor.test.jsx`

**Interfaces:**
- Consumes: `schedulingService`, `SchedulingErrorAlert`, shadcn `Card`, `Button`, `Input`, `Label`, `Switch`.
- Produces: `<WorkingHoursEditor resourceId={string} resourceName={string} />`.

- [ ] **Step 1: Write the failing component test**

Create `frontend/tests/WorkingHoursEditor.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import WorkingHoursEditor from '../src/components/scheduling/WorkingHoursEditor';
import { schedulingService } from '../src/services/schedulingService';

vi.mock('../src/services/schedulingService', () => ({
  schedulingService: {
    getAvailability: vi.fn(),
    saveAvailability: vi.fn(),
  },
}));

describe('WorkingHoursEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    schedulingService.getAvailability.mockResolvedValue({
      resource_id: 'res-1',
      weekly_hours: {
        '0': { enabled: false, windows: [] },
        '1': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
        '2': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
        '3': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
        '4': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
        '5': { enabled: true, windows: [{ start: '09:00', end: '17:00' }] },
        '6': { enabled: false, windows: [] },
      },
      blackout_dates: [],
    });
    schedulingService.saveAvailability.mockResolvedValue({});
  });

  it('loads weekly hours and saves updated availability', async () => {
    render(<WorkingHoursEditor resourceId="res-1" resourceName="Conference Room A" />);
    await screen.findByText(/Monday/i);
    fireEvent.click(screen.getByRole('button', { name: /save availability/i }));
    await waitFor(() => expect(schedulingService.saveAvailability).toHaveBeenCalledTimes(1));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/WorkingHoursEditor.test.jsx` (cwd: `frontend/`)
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `frontend/src/components/scheduling/WorkingHoursEditor.jsx`**

```jsx
import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { schedulingService } from '@/services/schedulingService';
import SchedulingErrorAlert from './SchedulingErrorAlert';

const DAYS = [
  { key: '1', label: 'Monday' },
  { key: '2', label: 'Tuesday' },
  { key: '3', label: 'Wednesday' },
  { key: '4', label: 'Thursday' },
  { key: '5', label: 'Friday' },
  { key: '6', label: 'Saturday' },
  { key: '0', label: 'Sunday' },
];

export default function WorkingHoursEditor({ resourceId, resourceName }) {
  const [weeklyHours, setWeeklyHours] = useState(null);
  const [blackouts, setBlackouts] = useState([]);
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');
  const [newReason, setNewReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!resourceId) return;
    let active = true;
    schedulingService
      .getAvailability(resourceId)
      .then((data) => {
        if (!active) return;
        setWeeklyHours(data.weekly_hours);
        setBlackouts(Array.isArray(data.blackout_dates) ? data.blackout_dates : []);
      })
      .catch((err) => {
        if (active) setError(err);
      });
    return () => {
      active = false;
    };
  }, [resourceId]);

  const toggleDay = (dayKey, enabled) => {
    setWeeklyHours((prev) => ({
      ...prev,
      [dayKey]: {
        enabled,
        windows: enabled && !(prev[dayKey]?.windows?.length)
          ? [{ start: '09:00', end: '17:00' }]
          : prev[dayKey]?.windows || [],
      },
    }));
  };

  const updateWindow = (dayKey, field, value) => {
    setWeeklyHours((prev) => {
      const current = prev[dayKey]?.windows?.[0] || { start: '09:00', end: '17:00' };
      return {
        ...prev,
        [dayKey]: {
          ...prev[dayKey],
          windows: [{ ...current, [field]: value }],
        },
      };
    });
  };

  const addBlackout = () => {
    if (!newStart || !newEnd) return;
    setBlackouts((prev) => [
      ...prev,
      { id: `blk-${Date.now()}`, start_date: newStart, end_date: newEnd, reason: newReason.trim() || 'Blocked' },
    ]);
    setNewStart('');
    setNewEnd('');
    setNewReason('');
  };

  const handleSave = async () => {
    if (!resourceId || !weeklyHours) return;
    setSaving(true);
    setSavedMsg('');
    setError(null);
    try {
      await schedulingService.saveAvailability(resourceId, {
        weekly_hours: weeklyHours,
        blackout_dates: blackouts,
      });
      setSavedMsg('Availability saved.');
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  if (!weeklyHours) {
    return <p className="text-sm text-on-surface-variant">Loading availability...</p>;
  }

  return (
    <Card className="border-outline bg-surface">
      <CardHeader className="border-b border-outline">
        <CardTitle className="text-base font-semibold text-on-surface">
          Working Hours & Blackouts{resourceName ? ` — ${resourceName}` : ''}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 flex flex-col gap-6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />

        <div className="flex flex-col gap-2">
          {DAYS.map(({ key, label }) => {
            const cfg = weeklyHours[key] || { enabled: false, windows: [] };
            const win = cfg.windows?.[0] || { start: '09:00', end: '17:00' };
            return (
              <div
                key={key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-outline p-4"
              >
                <div className="flex items-center gap-4 min-w-36">
                  <Switch checked={cfg.enabled} onCheckedChange={(v) => toggleDay(key, v)} />
                  <span className="text-sm font-medium text-on-surface">{label}</span>
                </div>
                {cfg.enabled ? (
                  <div className="flex items-center gap-2">
                    <Input
                      type="time"
                      value={win.start}
                      onChange={(e) => updateWindow(key, 'start', e.target.value)}
                      className="w-32"
                    />
                    <span className="text-xs text-on-surface-variant">to</span>
                    <Input
                      type="time"
                      value={win.end}
                      onChange={(e) => updateWindow(key, 'end', e.target.value)}
                      className="w-32"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-on-surface-variant">Unavailable</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-4 border-t border-outline pt-4">
          <Label className="text-sm font-semibold">Blackout Dates</Label>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <Input type="date" value={newStart} onChange={(e) => setNewStart(e.target.value)} aria-label="Blackout start date" />
            <Input type="date" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} aria-label="Blackout end date" />
            <Input placeholder="Reason" value={newReason} onChange={(e) => setNewReason(e.target.value)} aria-label="Blackout reason" />
            <Button type="button" variant="outline" onClick={addBlackout} className="gap-1">
              <Plus className="size-4" /> Add Blackout
            </Button>
          </div>
          {blackouts.map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-md border border-outline px-4 py-2 text-sm">
              <span>{b.start_date} to {b.end_date} — {b.reason}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove blackout"
                onClick={() => setBlackouts((prev) => prev.filter((item) => item.id !== b.id))}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-emerald-700" role="status">{savedMsg}</span>
          <Button type="button" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Availability'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/WorkingHoursEditor.test.jsx` (cwd: `frontend/`)
Expected: PASS (1 test passed).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/scheduling/WorkingHoursEditor.jsx frontend/tests/WorkingHoursEditor.test.jsx
git commit -m "feat(scheduling): add WorkingHoursEditor component for weekly hours and blackouts"
```

---

### Task 9: Staff Scheduling Pages, Sidebar Section & App Routes

**Files:**
- Create: `frontend/src/pages/portals/scheduling/SchedulingWorkspacePage.jsx`
- Create: `frontend/src/pages/portals/scheduling/SchedulingResourcesPage.jsx`
- Create: `frontend/src/pages/portals/scheduling/SchedulingPoliciesPage.jsx`
- Create: `frontend/src/pages/portals/scheduling/AgentSchedulingAvailabilityPage.jsx`
- Modify: `frontend/src/components/dashboard/DashboardSidebar.jsx:78-140`
- Modify: `frontend/src/App.jsx:110-165,300-375`
- Test: `frontend/tests/DashboardSidebar.scheduling.test.jsx`

**Interfaces:**
- Consumes: `useDashboardHeaderTitle`, `PageContainer`, `SectionStack`, `SlotPickerPanel`, `AllocationListPanel`, `WorkingHoursEditor`, `schedulingService`, `SchedulingErrorAlert`.
- Produces: New `Scheduling` sidebar section for `admin`, `broker`, and `agent` (hidden for `client`) and routes `/broker/scheduling`, `/broker/scheduling/resources`, `/broker/scheduling/policies`, `/agent/scheduling`, `/agent/scheduling/availability`.

- [ ] **Step 1: Write the failing sidebar role-visibility test**

Create `frontend/tests/DashboardSidebar.scheduling.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SidebarProvider } from '../src/components/ui/sidebar';
import DashboardSidebar from '../src/components/dashboard/DashboardSidebar';
import AuthContext from '../src/context/AuthContext';

vi.mock('../src/services/inquiryService', () => ({
  inquiryService: { getInquiries: vi.fn().mockResolvedValue([]) },
}));
vi.mock('../src/services/clientUserService', () => ({
  clientUserService: { getClientInquiries: vi.fn().mockResolvedValue([]) },
}));

function renderSidebar(role) {
  return render(
    <AuthContext.Provider value={{ user: { id: 'u-1', role, email: 'test@hs.ph' } }}>
      <MemoryRouter>
        <SidebarProvider>
          <DashboardSidebar role={role} />
        </SidebarProvider>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('DashboardSidebar Scheduling section', () => {
  it('shows Scheduling section with 3 links for broker and admin', () => {
    renderSidebar('broker');
    expect(screen.getByText('Scheduling')).toBeInTheDocument();
    expect(screen.getByText('Schedule & Slots')).toBeInTheDocument();
    expect(screen.getByText('Resources & Hours')).toBeInTheDocument();
    expect(screen.getByText('Rules & Buffers')).toBeInTheDocument();
  });

  it('shows Scheduling section with 2 links for agent', () => {
    renderSidebar('agent');
    expect(screen.getByText('Scheduling')).toBeInTheDocument();
    expect(screen.getByText('Schedule & Slots')).toBeInTheDocument();
    expect(screen.getByText('My Hours & Blackouts')).toBeInTheDocument();
  });

  it('does NOT show Scheduling section for client', () => {
    renderSidebar('client');
    expect(screen.queryByText('Scheduling')).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/DashboardSidebar.scheduling.test.jsx` (cwd: `frontend/`)
Expected: FAIL because `Scheduling` section is not yet in `DashboardSidebar.jsx`.

- [ ] **Step 3: Create the four portal pages**

Create `frontend/src/pages/portals/scheduling/SchedulingWorkspacePage.jsx`:

```jsx
import React, { useCallback, useEffect, useState } from 'react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import SlotPickerPanel from '@/components/scheduling/SlotPickerPanel';
import AllocationListPanel from '@/components/scheduling/AllocationListPanel';
import SchedulingErrorAlert from '@/components/scheduling/SchedulingErrorAlert';
import { schedulingService } from '@/services/schedulingService';

export default function SchedulingWorkspacePage() {
  useDashboardHeaderTitle('Schedule & Slots');

  const [resources, setResources] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [resList, allocList] = await Promise.all([
        schedulingService.listResources(),
        schedulingService.listAllocations(),
      ]);
      setResources(Array.isArray(resList) ? resList : []);
      setAllocations(Array.isArray(allocList) ? allocList : []);
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />
        <SlotPickerPanel resources={resources} onBooked={loadData} />
        <AllocationListPanel allocations={allocations} resources={resources} onChanged={loadData} />
      </SectionStack>
    </PageContainer>
  );
}
```

Create `frontend/src/pages/portals/scheduling/SchedulingResourcesPage.jsx`:

```jsx
import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import WorkingHoursEditor from '@/components/scheduling/WorkingHoursEditor';
import SchedulingErrorAlert from '@/components/scheduling/SchedulingErrorAlert';
import { schedulingService } from '@/services/schedulingService';

const RESOURCE_TYPES = ['agent', 'room', 'property', 'vehicle', 'custom'];

export default function SchedulingResourcesPage() {
  useDashboardHeaderTitle('Resources & Hours');

  const [resources, setResources] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [name, setName] = useState('');
  const [resourceType, setResourceType] = useState('room');
  const [timezone, setTimezone] = useState('Asia/Manila');
  const [error, setError] = useState(null);

  const loadResources = useCallback(async () => {
    try {
      const list = await schedulingService.listResources({ include_inactive: true });
      setResources(list);
      if (!selectedId && list[0]?.id) setSelectedId(list[0].id);
    } catch (err) {
      setError(err);
    }
  }, [selectedId]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    try {
      const created = await schedulingService.createResource({
        name: name.trim(),
        resource_type: resourceType,
        timezone,
      });
      setName('');
      setSelectedId(created.id);
      await loadResources();
    } catch (err) {
      setError(err);
    }
  };

  const selected = resources.find((r) => r.id === selectedId);

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />

        <Card className="border-outline bg-surface">
          <CardHeader className="border-b border-outline">
            <CardTitle className="text-base font-semibold">Add Bookable Resource</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div className="flex flex-col gap-2">
                <Label htmlFor="res-name">Resource Name</Label>
                <Input id="res-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Boardroom B" required />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="res-type">Type</Label>
                <select
                  id="res-type"
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value)}
                  className="h-10 rounded-md border border-outline bg-surface px-3 text-sm"
                >
                  {RESOURCE_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="res-tz">Timezone</Label>
                <Input id="res-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
              </div>
              <Button type="submit" className="gap-1">
                <Plus className="size-4" /> Add Resource
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Card className="lg:col-span-4 border-outline bg-surface">
            <CardHeader className="border-b border-outline">
              <CardTitle className="text-base font-semibold">Resources</CardTitle>
            </CardHeader>
            <CardContent className="p-4 flex flex-col gap-2">
              {resources.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`flex items-center justify-between rounded-lg border p-4 text-left transition-colors ${
                    r.id === selectedId ? 'border-primary bg-tertiary-container/40' : 'border-outline bg-surface'
                  }`}
                >
                  <span className="text-sm font-medium text-on-surface">{r.name}</span>
                  <Badge variant="outline">{r.resource_type}</Badge>
                </button>
              ))}
            </CardContent>
          </Card>

          <div className="lg:col-span-8">
            {selected ? (
              <WorkingHoursEditor resourceId={selected.id} resourceName={selected.name} />
            ) : (
              <p className="text-sm text-on-surface-variant">Select a resource to configure its hours.</p>
            )}
          </div>
        </div>
      </SectionStack>
    </PageContainer>
  );
}
```

Create `frontend/src/pages/portals/scheduling/SchedulingPoliciesPage.jsx`:

```jsx
import React, { useEffect, useState } from 'react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SchedulingErrorAlert from '@/components/scheduling/SchedulingErrorAlert';
import { schedulingService } from '@/services/schedulingService';

export default function SchedulingPoliciesPage() {
  useDashboardHeaderTitle('Rules & Buffers');

  const [form, setForm] = useState({
    pre_buffer_minutes: 15,
    post_buffer_minutes: 15,
    min_lead_time_minutes: 60,
    max_advance_days: 60,
    reschedule_cutoff_minutes: 120,
    cancel_cutoff_minutes: 120,
    daily_cap: '',
    weekly_cap: '',
    slot_interval_minutes: 30,
  });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    schedulingService
      .listPolicies()
      .then((list) => {
        const def = (list || []).find((p) => p.resource_id === null);
        if (def) {
          setForm({
            pre_buffer_minutes: def.pre_buffer_minutes,
            post_buffer_minutes: def.post_buffer_minutes,
            min_lead_time_minutes: def.min_lead_time_minutes,
            max_advance_days: def.max_advance_days,
            reschedule_cutoff_minutes: def.reschedule_cutoff_minutes,
            cancel_cutoff_minutes: def.cancel_cutoff_minutes,
            daily_cap: def.daily_cap ?? '',
            weekly_cap: def.weekly_cap ?? '',
            slot_interval_minutes: def.slot_interval_minutes,
          });
        }
      })
      .catch(setError);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setError(null);
    try {
      await schedulingService.savePolicy('default', {
        pre_buffer_minutes: Number(form.pre_buffer_minutes),
        post_buffer_minutes: Number(form.post_buffer_minutes),
        min_lead_time_minutes: Number(form.min_lead_time_minutes),
        max_advance_days: Number(form.max_advance_days),
        reschedule_cutoff_minutes: Number(form.reschedule_cutoff_minutes),
        cancel_cutoff_minutes: Number(form.cancel_cutoff_minutes),
        daily_cap: form.daily_cap === '' ? null : Number(form.daily_cap),
        weekly_cap: form.weekly_cap === '' ? null : Number(form.weekly_cap),
        slot_interval_minutes: Number(form.slot_interval_minutes),
      });
      setSavedMsg('Default scheduling rules saved.');
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />
        <Card className="border-outline bg-surface">
          <CardHeader className="border-b border-outline">
            <CardTitle className="text-base font-semibold">Brokerage Default Scheduling Policy</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                ['pre_buffer_minutes', 'Pre-Buffer (minutes)'],
                ['post_buffer_minutes', 'Post-Buffer (minutes)'],
                ['min_lead_time_minutes', 'Min Lead Time (minutes)'],
                ['max_advance_days', 'Max Advance Horizon (days)'],
                ['reschedule_cutoff_minutes', 'Reschedule Cutoff (minutes)'],
                ['cancel_cutoff_minutes', 'Cancel Cutoff (minutes)'],
                ['daily_cap', 'Daily Cap (blank = unlimited)'],
                ['weekly_cap', 'Weekly Cap (blank = unlimited)'],
              ].map(([key, label]) => (
                <div key={key} className="flex flex-col gap-2">
                  <Label htmlFor={`pol-${key}`}>{label}</Label>
                  <Input
                    id={`pol-${key}`}
                    type="number"
                    min="0"
                    value={form[key]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                  />
                </div>
              ))}
              <div className="flex flex-col gap-2">
                <Label htmlFor="pol-interval">Slot Interval (minutes)</Label>
                <select
                  id="pol-interval"
                  value={form.slot_interval_minutes}
                  onChange={(e) => setForm((prev) => ({ ...prev, slot_interval_minutes: Number(e.target.value) }))}
                  className="h-10 rounded-md border border-outline bg-surface px-3 text-sm"
                >
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>
              <div className="md:col-span-3 flex items-center justify-between pt-4 border-t border-outline">
                <span className="text-sm text-emerald-700" role="status">{savedMsg}</span>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Policy'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </SectionStack>
    </PageContainer>
  );
}
```

Create `frontend/src/pages/portals/scheduling/AgentSchedulingAvailabilityPage.jsx`:

```jsx
import React, { useContext, useEffect, useState } from 'react';
import AuthContext from '@/context/AuthContext';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import WorkingHoursEditor from '@/components/scheduling/WorkingHoursEditor';
import SchedulingErrorAlert from '@/components/scheduling/SchedulingErrorAlert';
import { schedulingService } from '@/services/schedulingService';

export default function AgentSchedulingAvailabilityPage() {
  useDashboardHeaderTitle('My Hours & Blackouts');
  const auth = useContext(AuthContext);
  const userId = auth?.user?.id;

  const [ownResource, setOwnResource] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    schedulingService
      .listResources({ include_inactive: true })
      .then((list) => {
        const match = (list || []).find((r) => r.linked_user_id === userId);
        setOwnResource(match || null);
      })
      .catch(setError)
      .finally(() => setLoaded(true));
  }, [userId]);

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <SchedulingErrorAlert error={error} onDismiss={() => setError(null)} />
        {loaded && ownResource ? (
          <WorkingHoursEditor resourceId={ownResource.id} resourceName={ownResource.name} />
        ) : loaded ? (
          <p className="text-sm text-on-surface-variant">
            No scheduling resource is linked to your account yet. Ask your broker to link your profile under Resources & Hours.
          </p>
        ) : null}
      </SectionStack>
    </PageContainer>
  );
}
```

- [ ] **Step 4: Add the `Scheduling` section to `DashboardSidebar.jsx` and wire routes in `App.jsx`**

In `frontend/src/components/dashboard/DashboardSidebar.jsx`:
- Import `CalendarClock`, `Boxes`, `SlidersHorizontal`, `Clock` from `lucide-react`.
- Add the `Scheduling` group to `adminSections` and `brokerSections`:
  ```js
  {
    title: 'Scheduling',
    items: [
      { to: '/broker/scheduling', label: 'Schedule & Slots', icon: CalendarClock },
      { to: '/broker/scheduling/resources', label: 'Resources & Hours', icon: Boxes },
      { to: '/broker/scheduling/policies', label: 'Rules & Buffers', icon: SlidersHorizontal },
    ],
  },
  ```
- For `role === 'agent'`, replace the single-group array with:
  ```js
  [
    { title: 'Workspace', items: agentLinks },
    {
      title: 'Scheduling',
      items: [
        { to: '/agent/scheduling', label: 'Schedule & Slots', icon: CalendarClock },
        { to: '/agent/scheduling/availability', label: 'My Hours & Blackouts', icon: Clock },
      ],
    },
  ]
  ```
- Leave `clientLinks` untouched.

In `frontend/src/App.jsx`:
- Lazy-import `SchedulingWorkspacePage`, `SchedulingResourcesPage`, `SchedulingPoliciesPage`, and `AgentSchedulingAvailabilityPage`.
- Under `/broker`, add:
  ```jsx
  <Route path="scheduling" element={<SchedulingWorkspacePage />} />
  <Route path="scheduling/resources" element={<SchedulingResourcesPage />} />
  <Route path="scheduling/policies" element={<SchedulingPoliciesPage />} />
  ```
- Under `/agent`, add:
  ```jsx
  <Route path="scheduling" element={<SchedulingWorkspacePage />} />
  <Route path="scheduling/availability" element={<AgentSchedulingAvailabilityPage />} />
  ```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/DashboardSidebar.scheduling.test.jsx` (cwd: `frontend/`)
Expected: PASS (3 tests passed).

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/portals/scheduling frontend/src/components/dashboard/DashboardSidebar.jsx frontend/src/App.jsx frontend/tests/DashboardSidebar.scheduling.test.jsx
git commit -m "feat(scheduling): add Staff Scheduling sidebar section, pages, and routes"
```

---

### Task 10: Full Verification (Tests, Design Guardrails Lint, Builds & Knowledge Graph)

**Files:**
- Verify all created and modified files across `backend/`, `frontend/`, and `shared/`.

- [ ] **Step 1: Run full backend test suite and TypeScript build**

Run: `npm test && npm run build` (cwd: `backend/`)
Expected: All Vitest suites PASS, `tsc` exits 0.

- [ ] **Step 2: Run full frontend test suite, lint (including `design-guardrails/*`), and Vite build**

Run: `npm test && npm run lint && npm run build` (cwd: `frontend/`)
Expected: All Vitest suites PASS, zero `design-guardrails/*` warnings, Vite build exits 0.

- [ ] **Step 3: Refresh the project knowledge graph**

Run: `graphify update .` (cwd: repo root)
Expected: Graph updated cleanly with zero errors.
