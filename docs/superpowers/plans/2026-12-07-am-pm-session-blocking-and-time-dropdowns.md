# AM/PM Session Blocking, Clean White Calendar & Time Dropdowns Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make available calendar days plain white, remove the "Available" legend dot, split the selected day's schedule into Morning (AM) and Afternoon (PM, starting 1:00 PM) with Broker-approved session blocking (blocking the entire AM or PM session once Confirmed, and blocking the full date if both are Confirmed), and replace the Start Time and End Time `<input type="time">` fields in the Schedule Inquiry modal with Hour / Minute / AM-PM dropdown boxes.

**Architecture:** All calendar visual and session-blocking logic lives in `AgentScheduleCalendarPicker.jsx` (so both the chat Schedule Inquiry form and the property page Schedule Viewing modal inherit the exact same behavior). The dropdown time pickers live in `UnifiedInquiryFormModal.jsx` as a clean local `TimeSelectDropdowns` helper using `shadcn/ui` `NativeSelect` while keeping `scheduleTime` and `scheduleEndTime` stored in canonical `HH:mm` 24-hour format.

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui (`Calendar`, `NativeSelect`, `Button`, `Badge`, `Alert`).

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"` on non-submit buttons, `aria-label` on selects, at most one solid primary CTA per modal footer).
- Zero arbitrary Tailwind values; keep `npx eslint` (`design-guardrails/*`) and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: White Available Days, Simplified Legend & AM/PM Session Blocking (`AgentScheduleCalendarPicker.jsx`)

**Files:**
- Modify: `frontend/src/components/appointments/AgentScheduleCalendarPicker.jsx`

- [ ] **Step 1: Update calendar modifiers & legend**
  - Change the `available` modifier className to clean white (`bg-surface text-on-surface`) with no green tint.
  - Remove the `"Available"` legend item below the calendar, leaving only `"Has Schedule"` and `"Unavailable"`.

- [ ] **Step 2: Implement Morning (AM) vs Afternoon (PM, starting 1:00 PM) session blocking**
  - For any date's `booked_slots`, compute:
    - `isAmApprovedBlocked`: any `slot.status === 'CONFIRMED'` with `startMins < 13 * 60` (`< 1:00 PM`).
    - `isPmApprovedBlocked`: any `slot.status === 'CONFIRMED'` with `startMins >= 13 * 60` (`>= 1:00 PM`).
  - In `isDateUnavailable(date)`: also return `true` when **both** `isAmApprovedBlocked && isPmApprovedBlocked` are true for that date.
  - Split open 1-hour time slots into two groups:
    - **Morning (AM):** `winStart` up to `12:00` (e.g., `9:00 AM`, `10:00 AM`, `11:00 AM`), blocked completely if `isAmApprovedBlocked`.
    - **Afternoon (PM):** starting at `1:00 PM` (`13:00`) up to `winEnd` (e.g., `1:00 PM`, `2:00 PM`, `3:00 PM`, `4:00 PM`, `5:00 PM`), blocked completely if `isPmApprovedBlocked`.
  - Render separate **Morning (AM)** and **Afternoon (PM)** sections inside the selected day panel showing either a blocked status badge (`Booked & Approved`) or clickable 1-hour slot pills.
  - Update live conflict detection (`onConflictChange`): flag a conflict whenever the chosen `selectedTime` falls in a Broker-approved blocked session (AM `< 13:00` when `isAmApprovedBlocked`, or PM `>= 13:00` when `isPmApprovedBlocked`).

---

### Task 2: Separate Start Time & End Time Dropdown Boxes (`UnifiedInquiryFormModal.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/UnifiedInquiryFormModal.jsx`

- [ ] **Step 1: Add a reusable `TimeSelectDropdowns` helper using `NativeSelect`**
  - Renders Hour (`01`–`12`), Minute (`00`–`55` in 5-min steps), and Period (`AM` / `PM`) dropdowns, converting cleanly to and from `HH:mm` 24-hour strings.
  - Respects `disabled={isReadOnly}`.

- [ ] **Step 2: Replace `#modal-schedule-time` and `#modal-schedule-end-time` `<Input type="time">` controls with `TimeSelectDropdowns`**
  - Keep the optional `Clear` button on End Time and keep clicking an AM/PM slot pill in `AgentScheduleCalendarPicker` auto-syncing both dropdown rows.

---

### Task 3: Verify Lint, Build & Knowledge Graph

- [ ] **Step 1:** Run `cd frontend; npx eslint src/components/appointments/AgentScheduleCalendarPicker.jsx src/components/inquiries/UnifiedInquiryFormModal.jsx`.
- [ ] **Step 2:** Run `cd frontend; npm run build`.
- [ ] **Step 3:** Run `graphify update .`.
