# Agent Inquiries Schedule Modal: Calendar Picker, Start/End Time & Consultation Label Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update the Schedule Inquiry modal in `AgentInquiryFormModal.jsx` so that:
1. `'Office Consultation'` is replaced with `'Consultation'` in the Viewing Format dropdown (`#modal-schedule-mode`).
2. The Date & Time section uses an inline `shadcn/ui` `<Calendar />` picker on the left and **Start Time** + **End Time (Optional)** inputs on the right inside a clean card—all starting blank, with clear buttons so Date or End Time can remain unset.

**Architecture:** Single-file update in `frontend/src/components/inquiries/AgentInquiryFormModal.jsx` reusing `shadcn/ui` `Calendar` (`@/components/ui/calendar`) and `date-fns` (`format`). No backend changes needed.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui` (`Calendar`, `Button`, `Input`, `Label`, `Badge`), `date-fns`, `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Update `AgentInquiryFormModal.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx`

- [ ] **Step 1: Replace `'Office Consultation'` with `'Consultation'` in `VIEWING_MODE_OPTIONS`**
  - Update `VIEWING_MODE_OPTIONS` to `['Site Visit (In-Person)', 'Virtual Tour', 'Consultation']`.
  - Normalize any previously saved `'Office Consultation'` draft value to `'Consultation'` in `buildInitialDraft`.
- [ ] **Step 2: Add `scheduleEndTime` (default `''`) to draft state, chat summary, and appointment creation**
  - Add `scheduleEndTime: saved.scheduleEndTime ?? ''` in `buildInitialDraft`.
  - Format time cleanly in `buildChatSummary`:
    - Both start & end set → `${start} – ${end}`
    - Only start set → `${start}`
    - Neither set → `To be confirmed`
  - When calling `appointmentService.createAppointment`, compute `duration_minutes` if both start and end times are valid and end > start; otherwise default to `60`.
- [ ] **Step 3: Render inline Calendar + Start Time / optional End Time card**
  - Import `Calendar` from `@/components/ui/calendar` and `format` from `date-fns`.
  - Parse `formState.scheduleDate` (`YYYY-MM-DD`) into a local `Date` object (or `undefined` when blank) for `<Calendar mode="single" selected={selectedDate} onSelect={...} />`.
  - Render a two-column card (`grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-outline bg-background p-3`):
    - Left: Inline `<Calendar />` centered in its column.
    - Right: Selected date badge + **Clear Date** button (when set), **Start Time** (`#modal-schedule-time`), **End Time (Optional)** (`#modal-schedule-end-time`), and a **Clear** button when end time is set.

---

### Task 2: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on `AgentInquiryFormModal.jsx`**
  - Command: `npx eslint src/components/inquiries/AgentInquiryFormModal.jsx` in `frontend/`
  - Expected: `0` errors and `0` `design-guardrails/*` warnings.
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
  - Expected: Clean build with exit code `0`.
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
