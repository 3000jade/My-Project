# Appointments & Scheduling Portal Pages — Implementation Plan

**Goal:** Add a dedicated `Appointments` sidebar link and role-scoped pages for Broker, Agent, and Client separating **Appointment Management** (bookings lifecycle) from **Scheduling** (working hours & blackouts), powered by existing `/api/appointments` and `/api/agents/:id/availability` APIs.

**Spec:** `docs/superpowers/specs/2026-12-02-appointments-scheduling-portals-design.md`

## Tasks
- [ ] **Task 1:** Create `frontend/src/components/appointments/AppointmentsPanel.jsx` and `frontend/tests/AppointmentsPanel.test.jsx`.
- [ ] **Task 2:** Create `frontend/src/components/appointments/AvailabilitySchedulePanel.jsx` and `frontend/tests/AvailabilitySchedulePanel.test.jsx`.
- [ ] **Task 3:** Create `BrokerAppointments.jsx`, `AgentAppointments.jsx`, `ClientAppointments.jsx`, and wire `DashboardSidebar.jsx`, `DashboardHeader.jsx`, and `App.jsx` with `frontend/tests/DashboardSidebar.appointments.test.jsx`.
- [ ] **Task 4:** Run Vitest tests, ESLint (`design-guardrails/*`), `npm run build` in `frontend/`, and `graphify update .`.
