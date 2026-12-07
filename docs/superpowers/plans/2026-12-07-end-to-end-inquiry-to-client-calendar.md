# End-to-End Inquiry Review → Agent Endorsement → Broker Approval → Client Calendar Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the live handoff chain where an Agent sends an inquiry form for Client review/edit, the Client's approved schedule automatically populates the Agent's Schedule tab for one-click Broker endorsement (with `client_id` preserved), and once the Broker approves (`CONFIRMED`), the schedule displays on the Client's Calendar (`/client/appointments`) while unapproved/rejected ones remain hidden from the Client's calendar.

**Architecture:** We extract the latest client-submitted `inquiry_form_submission` (for `schedule`) inside `QuickActionScheduleTab.jsx` so it renders a **Client Approved** schedule card and feeds `appointmentService.createAppointment` (including `client_id`) in one click. On `/client/appointments`, we filter `AppointmentsPanel.jsx` (`role === 'client'`) to show only Broker-approved (`CONFIRMED` / `COMPLETED`) schedules on the calendar, and upgrade `ClientAppointments.jsx` to mount `<Toaster />` + `useToast()`.

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui (`Badge`, `Button`, `Alert`, `Toaster`, `useToast`), Lucide React.

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"`, `min-h-11`, `motion-safe:animate-spin`).
- Zero `sonner` imports in touched files; zero arbitrary Tailwind values.
- Keep `npx eslint` (`design-guardrails/*`) and `npm run build` in `frontend/` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Auto-Load Client-Approved Schedule & Pass `client_id` in `QuickActionScheduleTab.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`

- [ ] **Step 1: Add helper `getLatestClientApprovedSchedule(inquiry)`**
  - Scans `inquiry.messages` in reverse order for `attachments` with `type === 'inquiry_form_submission'` and `formType === 'schedule'`, returning its `formData` (`scheduleDate`, `scheduleTime`, `scheduleEndTime`, `viewingMode`, `scheduleNotes`, `fullName`, `email`, `mobile`, `targetPropertyId`, `propertyTitle`) when found.
- [ ] **Step 2: Merge Client-approved schedule with Agent's local draft (`resolvedSchedule`)**
  - Prefer the client's submitted schedule if present (or fall back to `loadInquiryFormDraft(inquiry?.id)`).
  - Render a clean **Client Approved Schedule** summary card (teal/emerald badge, date, time, viewing format, notes) above the **Submit Appointment for Broker Review** button so the Agent can endorse it to the Broker in one click.
- [ ] **Step 3: Include `client_id: inquiry.client_id || undefined` when calling `appointmentService.createAppointment`**
  - Ensures the endorsed appointment is strictly linked to the Client's account so it appears on `/client/appointments` immediately once Broker approves it.

---

### Task 2: Show Only Broker-Approved Schedules on Client Calendar (`AppointmentsPanel.jsx` & `ClientAppointments.jsx`)

**Files:**
- Modify: `frontend/src/components/appointments/AppointmentsPanel.jsx:100-135`
- Modify: `frontend/src/pages/portals/client/ClientAppointments.jsx`

- [ ] **Step 1: Filter `role === 'client'` appointments in `AppointmentsPanel.jsx`**
  - When `role === 'client'`, only include appointments whose status is `'CONFIRMED'` or `'COMPLETED'` (`item.status === 'CONFIRMED' || item.status === 'COMPLETED'`), keeping `PENDING_APPROVAL`, `REQUESTED`, `REJECTED`, and `CANCELLED` off the Client's Calendar.
- [ ] **Step 2: Mount `<Toaster />` + `useToast()` in `ClientAppointments.jsx`**
  - Replace unmounted `sonner` toast with `Toaster` and `useToast` from `@/components/ui/toast`.

---

### Task 3: Verify Lint, Build & Knowledge Graph

- [ ] **Step 1: Run `cd frontend; npx eslint src/components/inquiries/QuickActionScheduleTab.jsx src/components/appointments/AppointmentsPanel.jsx src/pages/portals/client/ClientAppointments.jsx`**
- [ ] **Step 2: Run `cd frontend; npm run build`**
- [ ] **Step 3: Run `graphify update .`**
