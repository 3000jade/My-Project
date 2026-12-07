# Agent Inquiries: Clean Appointment Scheduling Tab & Submit Appointment for Broker Review Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Simplify `QuickActionScheduleTab.jsx` on `/agent/inquiries`:
1. Remove the stage `<Badge>` (`{stageMeta.label}`).
2. Remove the `"Transactional Schedule"` heading paragraph.
3. Remove the `"Transactional Purpose"` `<NativeSelect>` (`#quick-action-purpose`) and its label/description.
4. Replace **"Open Scheduler"** with **"Submit Appointment for Broker Review"**:
   - If the inquiry's schedule draft already has a `scheduleDate`, clicking submits the appointment directly to Broker Review (`pipeline_stage: 'PENDING_BROKER_REVIEW'`), shows a confirmation toast, and disables while pending/submitting.
   - If no date has been saved yet, clicking opens the **Schedule Inquiry Form** modal (`onOpenScheduleForm`) so the agent can fill in the appointment details first.

**Architecture:** Focused single-file cleanup in `frontend/src/components/inquiries/QuickActionScheduleTab.jsx` reading `loadInquiryFormDraft(inquiry?.id)` to check if a schedule date is already saved.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, `lucide-react`, `sonner`, ESLint (`design-guardrails/*`).

---

### Task 1: Simplify `QuickActionScheduleTab.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`

- [ ] **Step 1: Remove `<Badge>`, `"Transactional Schedule"`, and `#quick-action-purpose` `<NativeSelect>` (plus unused imports & `NewAppointmentModal`)**
- [ ] **Step 2: Replace `"Open Scheduler"` with `"Submit Appointment for Broker Review"`**
  - Add `submitting` state with `Loader2` spinner (`DESIGN.md` Section 5.6 compliant).
  - On click:
    - Check `loadInquiryFormDraft(inquiry?.id)?.scheduleDate`.
    - If a `scheduleDate` is already saved, call `updatePipeline({ pipeline_stage: 'PENDING_BROKER_REVIEW', broker_review_note: '' }, 'Appointment submitted to Broker for review and approval.')`.
    - Otherwise, call `onOpenScheduleForm?.()` so the agent can complete the **Schedule Inquiry Form** first.
  - Show a clean status alert when `isPendingBrokerReview` (`Pending Broker Review`), when `pipeline.broker_review_note` exists, or when `pipeline.pipeline_stage === 'SCHEDULED_PENDING_CLIENT'`.

---

### Task 2: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on `QuickActionScheduleTab.jsx`**
- [ ] **Step 2: Run production frontend build (`npm run build` in `frontend/`)**
- [ ] **Step 3: Update graphify knowledge graph (`graphify update .`)**
