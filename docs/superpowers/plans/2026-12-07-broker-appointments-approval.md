# Broker Appointments: Endorse, Approve, Reject & Submit New Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect agent schedule endorsements and new appointment submissions directly to `/broker/appointments` as `PENDING_APPROVAL` records, add a **Pending Broker Approval** queue with **Approve** (`CONFIRMED`) and **Reject** (reason dialog → `REJECTED`), allow Brokers to submit new appointments as either **Confirmed** or **Pending Approval**, and broadcast live updates back to Client, Agent, and Broker chats.

**Architecture:** We extend `AppointmentStatus` and backend Zod schemas with `'PENDING_APPROVAL'` and `'REJECTED'`, update `AppointmentService` to persist/sync linked inquiries and broadcast `inquiry:status` SSE events, wire `QuickActionScheduleTab.jsx` and `NewAppointmentModal.jsx` to create real `PENDING_APPROVAL` appointments, and add the approval queue, reject modal, and toast mounting in `AppointmentsPanel.jsx` and `BrokerAppointments.jsx`.

**Tech Stack:** Express + TypeScript, Zod, React 19, Tailwind CSS v4, shadcn/ui (`Card`, `Badge`, `Button`, `Dialog`, `Textarea`, `useToast`, `Toaster`), Lucide React.

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"`, `min-h-11`, `motion-safe:animate-spin`, at most one solid primary CTA per footer/card).
- Replace unmounted `sonner` imports in touched appointment files with `useToast` from `@/components/ui/toast`.
- Zero arbitrary Tailwind values; keep `npx tsc --noEmit` (backend modified files), `npx eslint`, and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Backend Types, Schemas & `AppointmentService` Approval/Rejection Flow

**Files:**
- Modify: `shared/types/appointment.ts:5-11`
- Modify: `backend/src/schemas/appointment.schema.ts:3-69`
- Modify: `backend/src/services/appointment.service.ts`

- [ ] **Step 1: Add `'PENDING_APPROVAL'` and `'REJECTED'` to `AppointmentStatus` (`shared/types/appointment.ts`)**
- [ ] **Step 2: Update `createAppointmentSchema` and `updateAppointmentSchema` (`backend/src/schemas/appointment.schema.ts`)**
  - Allow optional `status: z.enum(['REQUESTED', 'PENDING_APPROVAL', 'CONFIRMED']).optional()` in `createAppointmentSchema`.
  - Allow `'PENDING_APPROVAL'` and `'REJECTED'` in `updateAppointmentSchema.status`, plus optional `rejection_reason: z.string().optional().nullable()`.
- [ ] **Step 3: Preserve `PENDING_APPROVAL`/`REJECTED` & sync linked inquiry + SSE in `AppointmentService` (`backend/src/services/appointment.service.ts`)**
  - In `createAppointment`: publish `inquiry:status` SSE event when `resolvedInquiryId` is set.
  - In `updateAppointment`: store `rejection_reason` in `notes` / metadata, update linked inquiry (`status: 'scheduled'` when `'CONFIRMED'`, and post a system/status update), and broadcast `publishInquiryEvent('inquiry:status', ...)`.
- [ ] **Step 4: Run `cd backend; npx tsc --noEmit`**

---

### Task 2: Agent Endorsement & New Appointment Creation (`QuickActionScheduleTab` & `NewAppointmentModal`)

**Files:**
- Modify: `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`
- Modify: `frontend/src/components/appointments/NewAppointmentModal.jsx`

- [ ] **Step 1: Create real `PENDING_APPROVAL` appointment in `QuickActionScheduleTab.jsx`**
  - When agent clicks **Submit Appointment for Broker Review**, call `appointmentService.createAppointment({ inquiry_id: inquiry.id, property_id: ..., property_title: ..., client_name: ..., client_email: ..., client_phone: ..., agent_id: ..., appointment_date: savedDraft.scheduleDate, appointment_time: savedDraft.scheduleTime || '10:00', appointment_type: mappedType, notes: savedDraft.scheduleNotes || '', status: 'PENDING_APPROVAL' })`.
  - Replace `sonner` with `useToast()` from `@/components/ui/toast`.
- [ ] **Step 2: Support `PENDING_APPROVAL` vs `CONFIRMED` in `NewAppointmentModal.jsx`**
  - Replace `sonner` with `useToast()` from `@/components/ui/toast` and an inline error `Alert`.
  - For Agents (`!isBroker`), submit with `status: 'PENDING_APPROVAL'` (labeled **Submit for Broker Approval**).
  - For Brokers (`isBroker`), add a clean toggle/select in step 2 (**Confirm Immediately** vs **Submit as Pending Approval**) and submit the chosen status.

---

### Task 3: Broker Approval Queue, Reject Dialog & Status Filter (`AppointmentsPanel` & `BrokerAppointments`)

**Files:**
- Modify: `frontend/src/components/appointments/AppointmentsPanel.jsx`
- Modify: `frontend/src/pages/portals/broker/BrokerAppointments.jsx`

- [ ] **Step 1: Mount `<Toaster />` and `useToast()` in `BrokerAppointments.jsx` and `AppointmentsPanel.jsx`**
- [ ] **Step 2: Add `REJECTED` badge & filter options (`PENDING_APPROVAL`, `REJECTED`) in `AppointmentsPanel.jsx`**
- [ ] **Step 3: Render **Pending Broker Approval** queue card at the top of `AppointmentsPanel.jsx` when `isBroker` and pending items exist**
  - Lists each `PENDING_APPROVAL` / `REQUESTED` appointment with property, client, endorsing agent, date/time, and direct **Approve** (`CONFIRMED`) and **Reject** (opens Reject Reason dialog → `REJECTED`) buttons.
- [ ] **Step 4: Add Reject Reason Dialog (`Dialog` + `Textarea`) in `AppointmentsPanel.jsx`**
  - Submits `appointmentService.updateAppointment(rejectTarget.id, { status: 'REJECTED', rejection_reason: rejectReason })`, shows toast, and refreshes list.

---

### Task 4: Verify TypeScript, ESLint, Production Build & Knowledge Graph

- [ ] **Step 1: `cd backend; npx tsc --noEmit`**
- [ ] **Step 2: `cd frontend; npx eslint` on all modified frontend files**
- [ ] **Step 3: `cd frontend; npm run build`**
- [ ] **Step 4: `graphify update .`**
