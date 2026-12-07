# Agent Available Time Slots & Real-Time Inquiry Form Sync Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show clickable 1-hour open time slot pills for the agent on the selected calendar date (auto-filling the client's Start/End Time), and fix the real-time update bug where client-approved inquiry form submissions did not update the Agent/Broker interface live.

**Architecture:** Extend `AgentScheduleCalendarPicker.jsx` to generate 1-hour available time slots from the agent's working hours minus booked slots (and past hours for today) and invoke `onSelectTime(start24h, end24h)`, wired into both `UnifiedInquiryFormModal.jsx` and `InspectionScheduleModal.jsx`. For real-time sync, fix `useStaffInquiryTyping.js` to read `cp_auth_token` from `sessionStorage || localStorage` with auto-reconnect, update `AgentInquiries.jsx` and `BrokerInquiries.jsx` to apply `inquiry_form_submission` form fields on incoming SSE messages, and ensure `InquiryService.addMessage` includes `assigned_agent_id` in the SSE `agentId` resolution.

**Tech Stack:** TypeScript/Express backend, React 19, Vite, Tailwind CSS v4, shadcn/ui (`Button`, `Badge`, `Alert`).

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"` on all non-submit buttons, `min-h-11` where applicable, at most one solid primary CTA per footer — available time pills use `variant="outline"` or `variant="secondary"` when active).
- Zero arbitrary Tailwind values; keep `npx tsc --noEmit`, `npx eslint`, and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Add Clickable 1-Hour Available Time Slots to `AgentScheduleCalendarPicker.jsx` & Wire Both Modals

**Files:**
- Modify: `frontend/src/components/appointments/AgentScheduleCalendarPicker.jsx`
- Modify: `frontend/src/components/inquiries/UnifiedInquiryFormModal.jsx`
- Modify: `frontend/src/components/ui/modals/InspectionScheduleModal.jsx`

- [ ] **Step 1: Generate 1-hour available time slots in `AgentScheduleCalendarPicker.jsx`**
  - Add `onSelectTime` prop (`(startTime24h, endTime24h) => void`).
  - For the selected date, when `selectedDayWindow?.enabled` is true (default `09:00`–`18:00` if schedule hasn't loaded yet), generate 1-hour slots `[start, start + 60]` up to `windowEnd`.
  - Filter out slots that overlap any entry in `selectedDaySlots` (`CONFIRMED` or `PENDING_APPROVAL`), and if `selectedDate === today`, filter out slots whose start is already in the past.
  - Render them as clickable `Button` pills (`type="button"`, `size="sm"`, `variant={isSelected ? 'secondary' : 'outline'}` with `border-primary bg-teal-50 text-primary` when selected) showing the 12-hour label (e.g., `9:00 AM`, `11:00 AM`). Clicking calls `onSelectTime?.(slot.start24h, slot.end24h)`.

- [ ] **Step 2: Wire `onSelectTime` into `UnifiedInquiryFormModal.jsx`**
  - Pass `onSelectTime={(start24h, end24h) => { if (isReadOnly) return; updateField('scheduleTime', start24h); updateField('scheduleEndTime', end24h); }}`.

- [ ] **Step 3: Wire `onSelectTime` into `InspectionScheduleModal.jsx`**
  - Pass `onSelectTime={(start24h) => { ... }}` that converts `HH:mm` into 12-hour `selectedHour`, `selectedMinute`, and `selectedPeriod` (`AM`/`PM`).

---

### Task 2: Fix Real-Time Agent & Broker Updates on Client Inquiry Form Approval

**Files:**
- Modify: `backend/src/services/inquiry.service.ts`
- Modify: `frontend/src/hooks/useStaffInquiryTyping.js`
- Modify: `frontend/src/pages/portals/agent/AgentInquiries.jsx`
- Modify: `frontend/src/pages/portals/broker/BrokerInquiries.jsx`

- [ ] **Step 1: Ensure SSE `agentId` includes `assigned_agent_id` in `backend/src/services/inquiry.service.ts`**
  - Update `publishInquiryEvent('inquiry:message', ...)` to pass `agentId: item.agentId || item.agent_id || (item as any).assigned_agent_id || null`.

- [ ] **Step 2: Fix token lookup & add auto-reconnect in `frontend/src/hooks/useStaffInquiryTyping.js`**
  - Read `cp_auth_token` from `sessionStorage.getItem('cp_auth_token') || localStorage.getItem('cp_auth_token')` inside a `connect()` loop.
  - When the SSE stream ends or errors (and the hook is not unmounted), schedule a reconnect retry (`3000ms` backoff) so live updates never silently die.

- [ ] **Step 3: Apply submitted form data on real-time `inquiry:message` in `AgentInquiries.jsx` & `BrokerInquiries.jsx`**
  - In `handleIncomingMessage`, inspect `msg.attachments` for `a?.type === 'inquiry_form_submission'`.
  - Apply `fullName` -> `client_name`, `email` -> `client_email`, `mobile` -> `client_phone`, `scheduleDate` -> `preferred_date`, `scheduleTime` -> `preferred_time`, and `formType === 'reservation'` -> `status: 'RESERVED'` directly onto the updated inquiry object.
  - If `targetIndex === -1` in `AgentInquiries.jsx` (a newly assigned inquiry not yet in local list), trigger `loadInquiriesRef.current?.()`.

---

### Task 3: Verify TypeScript, Lint, Build & Knowledge Graph

- [ ] **Step 1:** Run `cd backend; npx tsc --noEmit` (confirm 0 errors in modified files).
- [ ] **Step 2:** Run `cd frontend; npx eslint src/components/appointments/AgentScheduleCalendarPicker.jsx src/components/inquiries/UnifiedInquiryFormModal.jsx src/components/ui/modals/InspectionScheduleModal.jsx src/hooks/useStaffInquiryTyping.js src/pages/portals/agent/AgentInquiries.jsx src/pages/portals/broker/BrokerInquiries.jsx`.
- [ ] **Step 3:** Run `cd frontend; npm run build`.
- [ ] **Step 4:** Run `graphify update .`.
