# Appointments & Scheduling Portal Pages — Design Specification

**Date:** 2026-12-02
**Status:** Approved
**Backends Reused:** `/api/appointments` (`appointmentService.js`) and `/api/agents/:id/availability` (`agentService.js`) — no new database migrations or backend endpoints required.

## 1. Scope Distinction
- **Scheduling (Availability & Rules):** Defines when an agent is free (`routing_availability`, weekly Monday–Sunday working hours, blackout dates, away message, and enforced 15-min buffers / 2-hour cutoff rules).
- **Appointment Management (Booking Lifecycle):** Tracks real client-agent property viewings, consultations, and contract signings (`REQUESTED` → `CONFIRMED` → `COMPLETED` / `CANCELLED` / `NO_SHOW`), reassignment, rescheduling, cancellation, and `.ics` invites.

## 2. Navigation & Role Pages
- **Sidebar (`DashboardSidebar.jsx`):** Add one `Appointments` (`Calendar` icon) link per role:
  - Broker (`Management`) & Admin (`Operations`) → `/broker/appointments`
  - Agent (`Workspace`) → `/agent/appointments`
  - Client (`Workspace`) → `/client/appointments`
- **Header (`DashboardHeader.jsx`):** Register all three routes in `ROUTE_META` with `Calendar` icon; pages call `useDashboardHeaderTitle('Appointments')` (no subtitle under page title).
- **Pages:**
  - `frontend/src/pages/portals/broker/BrokerAppointments.jsx` — Tabs: `Appointments` (team-wide `AppointmentsPanel`) | `Agent Scheduling` (agent selector + `AvailabilitySchedulePanel`).
  - `frontend/src/pages/portals/agent/AgentAppointments.jsx` — Tabs: `My Appointments` (`AppointmentsPanel` scoped to own `agent_id`) | `My Scheduling` (`AvailabilitySchedulePanel` for self).
  - `frontend/src/pages/portals/client/ClientAppointments.jsx` — `AppointmentsPanel` (`role="client"`) with Upcoming/Past filter, Reschedule, Cancel (`AlertDialog`), `.ics` download, and Browse Properties shortcut.

## 3. Shared Components & Guardrails
- `frontend/src/components/appointments/AppointmentsPanel.jsx`
- `frontend/src/components/appointments/AvailabilitySchedulePanel.jsx`
- Strictly uses `shadcn/ui` components (`Tabs`, `Card`, `Table`, `Dialog`, `AlertDialog`, `NativeSelect`, `Switch`, `Badge`, `Button`, `Input`, `Label`), `PageContainer`/`SectionStack`, `EmptyState`, `ACTION_LABELS`, and `sonner` toasts. Zero `design-guardrails/*` ESLint warnings.
