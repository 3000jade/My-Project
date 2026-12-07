# Client Agent Schedule & Availability Calendar Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show an agent's available days, booked days/time blocks (Confirmed + Pending Approval), and unavailable days to clients when selecting a viewing date in both the chat Schedule Inquiry form and the property page Schedule Viewing modal.

**Architecture:** Add a privacy-safe `GET /api/appointments/agent-schedule/:agentId` endpoint combining `AgentAvailabilityService` and `AppointmentService` (returning only working hours, blackout dates, and stripped `{ date, start_time, end_time, label, status }` slots), add a matching method in `appointmentService.js`, build one reusable `AgentScheduleCalendarPicker.jsx` component on top of `shadcn/ui` `<Calendar />`, and mount it inside both `UnifiedInquiryFormModal.jsx` and `InspectionScheduleModal.jsx`.

**Tech Stack:** TypeScript/Express backend, React 19, Vite, Tailwind CSS v4, shadcn/ui (`Calendar`, `Badge`, `Alert`), Lucide React, `date-fns`.

**Spec:** `docs/superpowers/specs/2026-12-07-client-agent-schedule-picker-design.md`

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"`, `min-h-11` where applicable, at most one solid primary CTA per footer).
- Zero arbitrary Tailwind values; keep `npx eslint` (`design-guardrails/*`), `npx tsc --noEmit`, and `npm run build` clean.
- Privacy: Never expose other clients' names, emails, phones, properties, or notes in `GET /api/appointments/agent-schedule/:agentId`.
- Run `graphify update .` after code edits.

---

### Task 1: Backend Privacy-Safe Agent Schedule Endpoint

**Files:**
- Modify: `backend/src/services/appointment.service.ts`
- Modify: `backend/src/controllers/appointment.controller.ts`
- Modify: `backend/src/routes/appointment.routes.ts`

- [ ] **Step 1: Add `AppointmentService.getAgentPublicSchedule(agentId, startDate?, endDate?)`**
  - Fetch availability via `AgentAvailabilityService.getAvailability(agentId)`.
  - Fetch appointments via `AppointmentService.listAppointments({ agentId, startDate, endDate })`.
  - Filter to `status === 'CONFIRMED' || status === 'PENDING_APPROVAL'`.
  - Compute 24h `start_time` / `end_time` and 12h `label` (`"10:00 AM – 11:00 AM"`) from `parseManilaDateTime(apt.appointment_date, apt.appointment_time)` and `apt.duration_minutes || 60`.
  - Return `{ agent_id, timezone, routing_availability, weekly_schedule, blackout_dates, booked_slots }` with zero client PII.

- [ ] **Step 2: Add `AppointmentController.getAgentSchedule(req, res)`**
  - Read `agentId` from `req.params.agentId` and optional `from` / `to` query params.
  - Validate `agentId` is non-empty, call `AppointmentService.getAgentPublicSchedule(agentId, from, to)`, and return `{ success: true, data, message, timestamp }`.

- [ ] **Step 3: Register route in `backend/src/routes/appointment.routes.ts`**
  - Add `router.get('/agent-schedule/:agentId', optionalAuth, AppointmentController.getAgentSchedule);` **before** `router.get('/:id', ...)`.

---

### Task 2: Frontend Service & Reusable `AgentScheduleCalendarPicker.jsx`

**Files:**
- Modify: `frontend/src/services/appointmentService.js`
- Create: `frontend/src/components/appointments/AgentScheduleCalendarPicker.jsx`

- [ ] **Step 1: Add `appointmentService.getAgentSchedule(agentId, params = {})`**
  - Calls `apiClient.get(\`/appointments/agent-schedule/${encodeURIComponent(agentId)}\`, { params })` and returns `response?.data || response || null`.

- [ ] **Step 2: Create `frontend/src/components/appointments/AgentScheduleCalendarPicker.jsx`**
  - Fetches `appointmentService.getAgentSchedule(agentId, { from, to })` when `agentId` is provided (default window: today through +90 days).
  - Classifies each calendar day:
    - `unavailable`: before today, or weekday disabled in `weekly_schedule`, or inside `blackout_dates`.
    - `partiallyBooked`: not unavailable and has 1+ entries in `booked_slots` for that `YYYY-MM-DD`.
    - `available`: not unavailable and 0 entries in `booked_slots`.
  - Passes `disabled={readOnly ? true : isDateUnavailable}` and `modifiers` / `modifiersClassNames` to `shadcn/ui` `<Calendar />`.
  - Renders a 3-dot legend (`Available`, `Has Schedule`, `Unavailable`).
  - Renders a compact **Agent Availability** summary card for `selectedDate` listing working hours, booked time badges (`label` + `Booked` / `Pending Approval`), and a live destructive `<Alert>` if `selectedTime` overlaps any booked slot (notifying parent via `onConflictChange(boolean)`).

---

### Task 3: Integrate Into Both Client Scheduling Modals

**Files:**
- Modify: `frontend/src/components/inquiries/UnifiedInquiryFormModal.jsx`
- Modify: `frontend/src/components/ui/modals/InspectionScheduleModal.jsx`

- [ ] **Step 1: Wire `AgentScheduleCalendarPicker` into `UnifiedInquiryFormModal.jsx`**
  - Replace the bare `<Calendar>` inside the `schedule` form section with `<AgentScheduleCalendarPicker>`.
  - Track `hasScheduleConflict` state; block submission with a clear error message if the chosen time overlaps a booked slot.

- [ ] **Step 2: Wire `AgentScheduleCalendarPicker` into `InspectionScheduleModal.jsx`**
  - Replace the bare `<Calendar>` with `<AgentScheduleCalendarPicker>`.
  - Track `hasSlotConflict` state; disable submit and show an inline warning if the chosen time overlaps a booked slot.

---

### Task 4: Verify TypeScript, Lint, Build & Knowledge Graph

- [ ] **Step 1:** Run `cd backend; npx tsc --noEmit` (confirm 0 errors in modified files).
- [ ] **Step 2:** Run `cd frontend; npx eslint src/services/appointmentService.js src/components/appointments/AgentScheduleCalendarPicker.jsx src/components/inquiries/UnifiedInquiryFormModal.jsx src/components/ui/modals/InspectionScheduleModal.jsx`.
- [ ] **Step 3:** Run `cd frontend; npm run build`.
- [ ] **Step 4:** Run `graphify update .`.
