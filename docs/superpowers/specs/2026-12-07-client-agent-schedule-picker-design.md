# Client Agent Schedule & Availability Calendar Picker Design

**Date:** 2026-12-07
**Status:** Approved for Planning

## Goal
Allow clients to see an agent's available days, partially booked days (with booked time blocks), and unavailable days when selecting a viewing date — without exposing any other client's private information.

## Scope
Applies to both client date-selection flows:
1. **Schedule Inquiry form in chat** (`frontend/src/components/inquiries/UnifiedInquiryFormModal.jsx`)
2. **Schedule Viewing modal on property listing pages** (`frontend/src/components/ui/modals/InspectionScheduleModal.jsx`)

## Architecture

### 1. Privacy-Safe Backend Endpoint
- **Route:** `GET /api/appointments/agent-schedule/:agentId?from=YYYY-MM-DD&to=YYYY-MM-DD` (`optionalAuth` so both logged-in clients and public property visitors can view availability).
- **Data Sources:**
  - `AgentAvailabilityService.getAvailability(agentId)` for `weekly_schedule`, `blackout_dates`, `timezone`, and `routing_availability`.
  - `AppointmentService.listAppointments({ agentId, startDate, endDate })` filtered strictly to `CONFIRMED` and `PENDING_APPROVAL` appointments.
- **Privacy Guarantee:** Every returned booking entry is stripped to `{ date, start_time, end_time, label, status }` only. Client names, emails, phones, property titles, and notes are never returned.

### 2. Shared Frontend Component (`AgentScheduleCalendarPicker.jsx`)
- Wraps `shadcn/ui` `<Calendar />` with three clear day states + a compact legend:
  - **Available** — working day with no booked slots (subtle emerald tint).
  - **Has Schedule** — working day with 1+ booked slots (subtle amber tint; still clickable).
  - **Unavailable** — past date, agent's day off, or blackout date (muted and disabled).
- Displays a **Day Schedule** summary for the selected date:
  - Agent's working hours for that weekday.
  - Booked time ranges on that date (e.g., `10:00 AM – 11:00 AM • Booked`).
  - Live conflict alert if the client's chosen time overlaps an existing booked slot, preventing double-booking.

## Verification
- Backend TypeScript check (`npx tsc --noEmit`) with zero errors in modified files.
- Frontend ESLint (`npx eslint`) with zero errors and zero new warnings.
- Frontend production build (`npm run build`) succeeds.
- Knowledge graph updated (`graphify update .`).
