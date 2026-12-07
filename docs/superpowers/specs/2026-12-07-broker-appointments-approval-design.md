# Broker Appointments: Agent Endorsement, Approve/Reject Queue & Submit New Appointments Design

**Date:** 2026-12-07  
**Scope:** `/broker/appointments`, `/agent/inquiries` (Schedule Tab), `/agent/appointments`, and Backend Appointments API

## Goal
Enable an end-to-end live workflow where:
1. Agents endorsing a viewing schedule from `/agent/inquiries` (`QuickActionScheduleTab`) or creating a new appointment (`NewAppointmentModal`) create a real `PENDING_APPROVAL` appointment in the backend.
2. Brokers on `/broker/appointments` see a dedicated **Pending Broker Approval** queue (plus status filter and detail drawer actions) with one-click **Approve** (`CONFIRMED`) and **Reject** (reason dialog → `REJECTED`), and can submit new appointments (choosing either **Confirmed** immediately or **Pending Approval**).
3. Approving or rejecting an endorsed appointment automatically updates the linked inquiry status (`SCHEDULED` when approved), posts a chat update, and broadcasts live `inquiry:status` SSE events so Client, Agent, and Broker UIs update in real time.

## Architecture & Data Flow

### 1. Shared Types & Backend Appointment Schemas
- **`shared/types/appointment.ts`:** Extend `AppointmentStatus` with `'PENDING_APPROVAL' | 'REJECTED'`.
- **`backend/src/schemas/appointment.schema.ts`:**
  - `createAppointmentSchema`: allow optional `status: z.enum(['REQUESTED', 'PENDING_APPROVAL', 'CONFIRMED']).optional()`, plus `endorsed_by_agent_id?: string | null`.
  - `updateAppointmentSchema`: extend `status` enum with `'PENDING_APPROVAL'` and `'REJECTED'`, and add optional `rejection_reason`.
- **`backend/src/services/appointment.service.ts`:**
  - In `createAppointment`: respect `data.status` when valid (e.g. `'PENDING_APPROVAL'` for agent-endorsed/agent-created appointments, `'CONFIRMED'` when broker confirms immediately), and broadcast `publishInquiryEvent('inquiry:status', ...)` if `resolvedInquiryId` exists.
  - In `updateAppointment`: when status changes to `'CONFIRMED'` or `'REJECTED'` on an inquiry-linked appointment, update the linked inquiry's `status` (`'scheduled'` when `'CONFIRMED'`) and `preferredDate`, record an audit event, and broadcast `publishInquiryEvent('inquiry:status', ...)`.
  - In `listAppointments` / Supabase status mapping: preserve `'PENDING_APPROVAL'` and `'REJECTED'` cleanly without collapsing them to `'REQUESTED'` or `'CANCELLED'`.

### 2. Agent Endorsement & New Appointment Creation
- **`frontend/src/components/inquiries/QuickActionScheduleTab.jsx`:**
  - When the agent clicks **Submit Appointment for Broker Review**, call `appointmentService.createAppointment(...)` with `status: 'PENDING_APPROVAL'`, `inquiry_id: inquiry.id`, `property_id`, `client_name`, `client_email`, `client_phone`, `agent_id`, `appointment_date`, `appointment_time`, `appointment_type`, and `notes`—in addition to updating the inquiry and posting the chat notice.
- **`frontend/src/components/appointments/NewAppointmentModal.jsx`:**
  - Replace `sonner` toasts with `useToast()` from `@/components/ui/toast` and inline error alerts.
  - When `isBroker` is false (Agent), submit with `status: 'PENDING_APPROVAL'`.
  - When `isBroker` is true (Broker), allow choosing **Confirm Immediately** (`CONFIRMED`) or **Submit as Pending Approval** (`PENDING_APPROVAL`) in step 2 before submitting.

### 3. Broker Approval Queue & Reject Dialog (`/broker/appointments`)
- **`frontend/src/components/appointments/AppointmentsPanel.jsx`:**
  - Add `REJECTED` status badge (`Rejected`, red `bg-red-50 text-red-700 border-red-200`) alongside `PENDING_APPROVAL` (`Pending Approval`, amber).
  - Add a prominent **Pending Broker Approval** queue card at the top of `/broker/appointments` (visible to `role === 'broker'` whenever there are `PENDING_APPROVAL` or `REQUESTED` appointments) showing property, client, endorsing agent, date/time, and two direct buttons: **Approve** (`CONFIRMED`) and **Reject** (opens a Reject reason modal → `REJECTED` with `rejection_reason`).
  - Add `'PENDING_APPROVAL'` and `'REJECTED'` options to the status filter dropdown.
  - Pass `onApprove` / `onReject` to `AppointmentDetailSheet` and `AppointmentRowActionMenu` as well so brokers can approve/reject from any view.
- **`frontend/src/pages/portals/broker/BrokerAppointments.jsx`:**
  - Mount `<Toaster />` and `useToast()` from `@/components/ui/toast` instead of unmounted `sonner`.
