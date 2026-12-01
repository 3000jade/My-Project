# Enterprise Scheduling Module (Phase 1) — Design Specification

**Date:** 2026-12-01
**Status:** Approved for Implementation Planning
**Scope:** Phase 1 of 3 — Core Scheduling Engine, Database Concurrency Safety, Staff Sidebar Section, Slot Picker, and Availability/Policy Management
**Future Phases (Out of Scope for Phase 1):**
- Phase 2: Virtualized multi-resource timeline/Gantt grid, drag-and-drop reschedule/resize with optimistic rollback, hatched buffer visualization, keyboard move modal.
- Phase 3: RFC 5545 recurrence rules & single/following/all edit prompts, Server-Sent Events (`/events/stream`) live delta sync, stale-state reconnect banner, and external calendar sync adapters.

---

## 1. Purpose & Architectural Boundaries

Build a brand-new, standalone **Enterprise Scheduling Module** alongside (and completely decoupled from) the existing `appointments` system in Human Shelter Realty (`CP_kerby`).

- **Audience (Phase 1):** Staff portals only — **Broker**, **Admin**, and **Agent**. The **Client** portal and sidebar are not modified in Phase 1.
- **Resource Model:** Flexible `scheduling_resources` table supporting staff agents (optionally linked to `profiles.id` / `users.id`) as well as non-human shared brokerage resources (`room`, `property`, `vehicle`, `custom`).
- **Concurrency & Atomicity Strategy:** Database-enforced concurrency safety via PostgreSQL `btree_gist` exclusion constraints and atomic SQL RPC functions called through `supabaseAdmin.rpc(...)`, guaranteeing zero double-bookings and transactional outbox event creation without introducing new database connection environment variables.
- **Canonical Timezone Handling:** Store all instants in UTC (`timestamptz` / `tstzrange`), store each resource's IANA timezone identifier (default `Asia/Manila`), and accept/return ISO 8601 intervals formatted for the caller's requested IANA timezone.

---

## 2. Global Constraints

- **Separate Module Isolation:** Do not alter existing `/api/appointments` routes, `appointments` table, or `AgentScheduleCalendar.jsx`. All new backend endpoints live under `/api/scheduling/*` and all new database tables use the `scheduling_` prefix.
- **Zero Double-Bookings:** Active allocations (`CONFIRMED`, `PENDING`) for the same resource must never overlap, including pre/post buffers, enforced at the PostgreSQL level via `EXCLUDE USING gist`.
- **Idempotent Creation:** `POST /api/scheduling/allocations` honors the `Idempotency-Key` request header so duplicate submissions return the original allocation instead of creating a second record.
- **Atomic Outbox Emission:** Every allocation state transition (`create`, `reschedule`, `cancel`) inserts a row into `scheduling_outbox_events` inside the same database transaction.
- **Design System (`DESIGN.md` & `AGENTS.md`):**
  - Use `shadcn/ui` components from `frontend/src/components/ui/` first.
  - Render page titles inline inside `DashboardHeader` — no descriptive subtitles under page titles.
  - Use `PageContainer` and `SectionStack` from `@/components/ui/layout/LayoutPrimitives`.
  - Use `DESIGN.md` tokens (`#0F766E` primary teal, `#F8FAFC` canvas, `#FFFFFF` surface, `#E2E8F0` hairline borders, WCAG 2.2 AA contrast, `role="alert"` live regions for validation errors).
  - Pass `npm run lint` in `frontend/` with zero `design-guardrails/*` warnings.

---

## 3. Database Schema & Concurrency Safety

Migration file: `supabase/migrations/20261201000000_create_enterprise_scheduling_phase1.sql` (mirrored to `backend/src/models/enterprise_scheduling_phase1_migration.sql` for `npm run db:push`).

### 3.1 Extension
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
```

### 3.2 Tables

1. **`scheduling_resources`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `name text NOT NULL`
   - `resource_type text NOT NULL CHECK (resource_type IN ('agent', 'room', 'property', 'vehicle', 'custom'))`
   - `linked_user_id uuid NULL` (references `auth.users(id)` when `resource_type = 'agent'`)
   - `timezone text NOT NULL DEFAULT 'Asia/Manila'`
   - `capacity integer NOT NULL DEFAULT 1 CHECK (capacity = 1)` *(Phase 1 enforces exclusive 1-slot-at-a-time booking via the GiST exclusion constraint)*
   - `is_active boolean NOT NULL DEFAULT true`
   - `metadata jsonb NOT NULL DEFAULT '{}'::jsonb`
   - `created_by uuid NULL`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
   - Partial unique index on `linked_user_id` where `linked_user_id IS NOT NULL` so each staff user links to at most one agent resource.

2. **`scheduling_availability_rules`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `resource_id uuid NOT NULL UNIQUE REFERENCES scheduling_resources(id) ON DELETE CASCADE`
   - `weekly_hours jsonb NOT NULL` — map of weekday (`0` Sun .. `6` Sat) to `{ enabled: boolean, windows: [{ start: "09:00", end: "17:00" }] }`
   - `blackout_dates jsonb NOT NULL DEFAULT '[]'::jsonb` — array of `{ id, start_date: "YYYY-MM-DD", end_date: "YYYY-MM-DD", reason: string }`
   - `updated_by uuid NULL`, `updated_at timestamptz NOT NULL DEFAULT now()`

3. **`scheduling_policies`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `resource_id uuid NULL UNIQUE REFERENCES scheduling_resources(id) ON DELETE CASCADE` (`NULL` = brokerage-wide default policy)
   - `pre_buffer_minutes integer NOT NULL DEFAULT 15 CHECK (pre_buffer_minutes >= 0 AND pre_buffer_minutes <= 240)`
   - `post_buffer_minutes integer NOT NULL DEFAULT 15 CHECK (post_buffer_minutes >= 0 AND post_buffer_minutes <= 240)`
   - `min_lead_time_minutes integer NOT NULL DEFAULT 60 CHECK (min_lead_time_minutes >= 0)`
   - `max_advance_days integer NOT NULL DEFAULT 60 CHECK (max_advance_days >= 1 AND max_advance_days <= 365)`
   - `reschedule_cutoff_minutes integer NOT NULL DEFAULT 120 CHECK (reschedule_cutoff_minutes >= 0)`
   - `cancel_cutoff_minutes integer NOT NULL DEFAULT 120 CHECK (cancel_cutoff_minutes >= 0)`
   - `daily_cap integer NULL CHECK (daily_cap IS NULL OR daily_cap >= 1)`
   - `weekly_cap integer NULL CHECK (weekly_cap IS NULL OR weekly_cap >= 1)`
   - `slot_interval_minutes integer NOT NULL DEFAULT 30 CHECK (slot_interval_minutes IN (15, 30, 60))`
   - `updated_by uuid NULL`, `updated_at timestamptz NOT NULL DEFAULT now()`
   - Seed one default global row (`resource_id IS NULL`) on migration.

4. **`scheduling_allocations`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `resource_id uuid NOT NULL REFERENCES scheduling_resources(id) ON DELETE RESTRICT`
   - `title text NOT NULL`
   - `notes text NOT NULL DEFAULT ''`
   - `status text NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'PENDING', 'CANCELLED'))`
   - `starts_at timestamptz NOT NULL`
   - `ends_at timestamptz NOT NULL`
   - `time_range tstzrange GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)')) STORED`
   - `buffered_starts_at timestamptz NOT NULL`
   - `buffered_ends_at timestamptz NOT NULL`
   - `buffered_range tstzrange GENERATED ALWAYS AS (tstzrange(buffered_starts_at, buffered_ends_at, '[)')) STORED`
   - `timezone text NOT NULL DEFAULT 'Asia/Manila'`
   - `version integer NOT NULL DEFAULT 1`
   - `idempotency_key text NULL`
   - `created_by uuid NOT NULL`
   - `updated_by uuid NULL`
   - `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`
   - **Check:** `ends_at > starts_at` and `buffered_starts_at <= starts_at` and `buffered_ends_at >= ends_at`.
   - **GiST Exclusion Constraint:**
     ```sql
     ALTER TABLE scheduling_allocations
       ADD CONSTRAINT scheduling_allocations_no_overlap
       EXCLUDE USING gist (
         resource_id WITH =,
         buffered_range WITH &&
       ) WHERE (status IN ('CONFIRMED', 'PENDING'));
     ```
   - **Idempotency Index:**
     ```sql
     CREATE UNIQUE INDEX scheduling_allocations_idempotency_uidx
       ON scheduling_allocations (created_by, idempotency_key)
       WHERE idempotency_key IS NOT NULL;
     ```

5. **`scheduling_outbox_events`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `aggregate_id uuid NOT NULL`
   - `event_type text NOT NULL CHECK (event_type IN ('AllocationCreated', 'AllocationRescheduled', 'AllocationCancelled'))`
   - `payload jsonb NOT NULL`
   - `status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'DISPATCHED', 'FAILED'))`
   - `attempts integer NOT NULL DEFAULT 0`
   - `created_at timestamptz NOT NULL DEFAULT now()`, `dispatched_at timestamptz NULL`

### 3.3 Atomic SQL RPC Functions
- `create_scheduling_allocation(...)` — Checks idempotency key first (returns existing row if matched), inserts into `scheduling_allocations` (relying on `scheduling_allocations_no_overlap` to raise SQLSTATE `23P01` on overlap), and inserts `AllocationCreated` into `scheduling_outbox_events` in the same transaction.
- `reschedule_scheduling_allocation(...)` — Locks the allocation row (`FOR UPDATE`), verifies expected `version` if provided, updates timestamps/buffered range/status/incremented `version`, and inserts `AllocationRescheduled` into `scheduling_outbox_events`.
- `cancel_scheduling_allocation(...)` — Locks the allocation row, transitions status to `CANCELLED`, increments `version`, and inserts `AllocationCancelled` into `scheduling_outbox_events`.

---

## 4. Backend Engine & API Contracts

All routes are mounted at `/api/scheduling` in `backend/src/routes/index.ts` and protected by `requireAuth` + `requireRole(['admin', 'broker', 'agent'])`.

### 4.1 Endpoints

| Method & Path | Roles | Purpose |
| :--- | :--- | :--- |
| `GET /api/scheduling/resources` | `admin`, `broker`, `agent` | List active resources (with optional `type`, `include_inactive`) |
| `POST /api/scheduling/resources` | `admin`, `broker` | Create a new resource (agent, room, property, vehicle, custom) |
| `PATCH /api/scheduling/resources/:id` | `admin`, `broker` | Update resource details or active status |
| `GET /api/scheduling/resources/:id/availability` | `admin`, `broker`, `agent` | Get weekly hours & blackout dates for a resource |
| `PUT /api/scheduling/resources/:id/availability` | `admin`, `broker`, `agent` (own linked resource only) | Save weekly hours & blackout dates |
| `GET /api/scheduling/policies` | `admin`, `broker`, `agent` | Get global default policy and any resource overrides |
| `PUT /api/scheduling/policies/:scope` | `admin`, `broker` | Update `default` policy or a specific `resourceId` override |
| `GET /api/scheduling/slots` | `admin`, `broker`, `agent` | Compute open ISO 8601 slots (`FN-SCH-001`) |
| `GET /api/scheduling/allocations` | `admin`, `broker`, `agent` (scoped to own resource or created_by) | List allocations by date range, resource, status |
| `POST /api/scheduling/allocations` | `admin`, `broker`, `agent` | Atomically create allocation (`FN-SCH-002`) with `Idempotency-Key` header |
| `PATCH /api/scheduling/allocations/:id` | `admin`, `broker`, `agent` (own resource or created_by) | Reschedule or update status (`FN-SCH-003`) |
| `DELETE /api/scheduling/allocations/:id` | `admin`, `broker`, `agent` (own resource or created_by) | Cancel allocation (soft cancel + outbox event) |

### 4.2 Standardized Error Contract
All validation and conflict failures return:
```json
{
  "success": false,
  "code": "SLOT_TAKEN | BUFFER_CONFLICT | CUTOFF_VIOLATION | OUTSIDE_WORKING_HOURS | CAPACITY_CAP_EXCEEDED | VERSION_CONFLICT | FORBIDDEN | VALIDATION_ERROR",
  "message": "Human-readable explanation",
  "details": {}
}
```
- `409 SLOT_TAKEN`: Mapped from PostgreSQL `23P01` exclusion violation or exact active overlap.
- `422 BUFFER_CONFLICT`: Requested window clears the core booking time but intrudes on pre/post buffer padding.
- `422 CUTOFF_VIOLATION`: Violates minimum lead time, max advance horizon, or reschedule/cancel cutoff.
- `422 OUTSIDE_WORKING_HOURS`: Falls outside configured weekly windows or inside a blackout date range.
- `422 CAPACITY_CAP_EXCEEDED`: Exceeds daily or weekly allocation cap for the target resource.

### 4.3 Backend Module Breakdown
- `shared/types/scheduling.ts` — Shared TypeScript types for resources, availability, policies, slots, allocations, and error codes.
- `backend/src/schemas/scheduling.schema.ts` — Zod validation schemas for all request bodies and queries.
- `backend/src/services/schedulingPolicy.service.ts` — Pure policy evaluation helpers (lead time, horizon, cutoffs, working hours, blackout dates, buffer overlap classification, daily/weekly caps).
- `backend/src/services/schedulingSlots.service.ts` — Pure open-slot engine (`FN-SCH-001`) evaluating working hours, blackouts, buffers, lead/horizon cutoffs, and existing allocations in the requested IANA timezone.
- `backend/src/services/schedulingResource.service.ts` — CRUD for resources, availability rules, and policies (with Supabase persistence + clean in-memory test store when Supabase is unconfigured in Vitest).
- `backend/src/services/schedulingAllocation.service.ts` — Orchestrates policy validation + atomic RPC calls (`create`, `reschedule`, `cancel`), maps `23P01` to `409 SLOT_TAKEN`, and handles idempotency.
- `backend/src/controllers/scheduling.controller.ts` & `backend/src/routes/scheduling.routes.ts` — Express handlers and role-gated routing.

---

## 5. Frontend Sidebar, Pages & Components

### 5.1 Sidebar Navigation (`DashboardSidebar.jsx`)
Add a dedicated **`Scheduling`** group:
- **Broker (`role === 'broker'`) & Admin (`role === 'admin'`):**
  - `Schedule & Slots` → `/broker/scheduling` (icon: `CalendarClock`)
  - `Resources & Hours` → `/broker/scheduling/resources` (icon: `Boxes`)
  - `Rules & Buffers` → `/broker/scheduling/policies` (icon: `SlidersHorizontal`)
- **Agent (`role === 'agent'`):**
  - `Schedule & Slots` → `/agent/scheduling` (icon: `CalendarClock`)
  - `My Hours & Blackouts` → `/agent/scheduling/availability` (icon: `Clock`)
- **Client (`role === 'client'`):** Unchanged (no Scheduling section).

### 5.2 Pages & Components
- `frontend/src/services/schedulingService.js` — Axios API client sending `Idempotency-Key` headers and preserving structured error `code` / `message` / `details`.
- `frontend/src/components/scheduling/SchedulingErrorAlert.jsx` — Accessible `role="alert"` banner translating backend error codes into plain-English guidance (`FN-UI-006`).
- `frontend/src/components/scheduling/SlotPickerPanel.jsx` — Timezone selector (`Asia/Manila (UTC+8)` default + common IANA zones), resource selector, duration selector (`30 / 60 / 90 / 120 min`), capacity calendar graying out zero-slot dates, clickable start-time pills, and idempotent booking submit button (`FN-UI-001`).
- `frontend/src/components/scheduling/AllocationListPanel.jsx` — Active bookings table/cards with status badges, inline reschedule dialog (using `SlotPickerPanel`), and cancel confirmation.
- `frontend/src/components/scheduling/WorkingHoursEditor.jsx` — Weekly Monday–Sunday schedule toggles + time window inputs + blackout date-range manager (`FN-UI-005`).
- `frontend/src/pages/portals/scheduling/SchedulingWorkspacePage.jsx` — Shared Staff workspace for `/broker/scheduling` and `/agent/scheduling` (inline `DashboardHeader` title: `"Schedule & Slots"`).
- `frontend/src/pages/portals/scheduling/SchedulingResourcesPage.jsx` — Broker/Admin resource directory + create/edit dialog + embedded `WorkingHoursEditor` (inline title: `"Resources & Hours"`).
- `frontend/src/pages/portals/scheduling/SchedulingPoliciesPage.jsx` — Broker/Admin policy form for default & per-resource buffers, lead time, advance horizon, cutoffs, and daily/weekly caps (inline title: `"Rules & Buffers"`).
- `frontend/src/pages/portals/scheduling/AgentSchedulingAvailabilityPage.jsx` — Agent self-service page wrapping `WorkingHoursEditor` for their linked resource (inline title: `"My Hours & Blackouts"`).

---

## 6. Verification & Testing Strategy

- **Backend Unit & Integration Tests (`Vitest`):**
  - `schedulingPolicy.service.test.ts` — Lead time, advance horizon, reschedule/cancel cutoff, working hours, blackout dates, daily/weekly caps, and buffer vs. direct conflict classification.
  - `schedulingSlots.service.test.ts` — Slot generation across working windows, blackout exclusions, buffer padding around existing bookings, and timezone conversions (`Asia/Manila` vs `UTC` vs `America/New_York`).
  - `schedulingAllocation.service.test.ts` — Atomic creation, idempotency key deduplication, concurrent overlap `409 SLOT_TAKEN`, reschedule version increment, and outbox event recording.
  - `scheduling.routes.test.ts` — Role enforcement (`admin`/`broker` vs `agent` vs `client` `403`).
- **Frontend Tests (`Vitest` + Testing Library):**
  - `DashboardSidebar.scheduling.test.jsx` — Verifies the `Scheduling` section renders for `broker`, `admin`, and `agent`, and does NOT render for `client`.
  - `SlotPickerPanel.test.jsx` — Verifies timezone display, zero-capacity date disabling, slot pill selection, `Idempotency-Key` submission, and `SLOT_TAKEN` / `BUFFER_CONFLICT` alert rendering.
- **Build & Design Guardrails:**
  - `npm test` in `backend/` and `frontend/`
  - `npm run lint` in `frontend/` (zero `design-guardrails/*` warnings)
  - `npm run build` in `backend/` and `frontend/`
