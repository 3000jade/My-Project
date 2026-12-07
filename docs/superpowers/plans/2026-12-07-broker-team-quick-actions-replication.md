# Replicate Agent Quick Actions UI & Functions on Broker Inquiries Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replicate the exact Agent Quick Actions UI and functions (`TransactionStatusTracker` + `AgentInquiryQuickActionPanel`) on `/broker/inquiries/team` (and `/broker/inquiries`), keep a compact outlined **Open Full Workspace** button at the bottom for Brokers, and let Broker schedule approvals save directly as `CONFIRMED`.

**Architecture:** Share the exact same `viewerRole === 'agent' || viewerRole === 'broker'` inspector branch in `InquiryInboxSplitView.jsx`, pass `viewerRole` into `AgentInquiryQuickActionPanel.jsx` -> `QuickActionScheduleTab.jsx`, and branch only the appointment status/labels when `viewerRole === 'broker'` (`CONFIRMED` / **Approve & Confirm** / **Confirmed**).

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui (`Button`, `Badge`, `Alert`, `useToast`).

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"` on non-submit buttons, `min-h-11`, at most one solid primary CTA per view — **Open Full Workspace** must be `variant="outline"`).
- Zero arbitrary Tailwind values; keep `npx eslint` (`design-guardrails/*`) and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Share Agent Quick Actions Inspector for Brokers (`InquiryInboxSplitView.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`

- [ ] **Step 1: Render `TransactionStatusTracker` + `AgentInquiryQuickActionPanel` for both `agent` and `broker` roles**
  - Update `if (viewerRole === 'agent')` to `if (viewerRole === 'agent' || viewerRole === 'broker')`.
  - Pass `viewerRole={viewerRole}` to `<AgentInquiryQuickActionPanel>`.
  - When `viewerRole === 'broker'`, append a compact outlined **Open Full Workspace** `<Button asChild variant="outline" className="w-full min-h-11">` linking to `${basePath}/${inq.id}`.
  - Update the Pane 3 desktop header title (and mobile drawer title if applicable) to show `Quick Actions` for both `agent` and `broker`.

---

### Task 2: Thread `viewerRole` Through `AgentInquiryQuickActionPanel.jsx` & Direct Broker Confirmation in `QuickActionScheduleTab.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`
- Modify: `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`

- [ ] **Step 1: Pass `viewerRole` from `AgentInquiryQuickActionPanel` to `QuickActionScheduleTab`**
  - Add `viewerRole = 'agent'` prop to `AgentInquiryQuickActionPanel` and forward `viewerRole={viewerRole}` to `<QuickActionScheduleTab>`.

- [ ] **Step 2: Support direct `CONFIRMED` approval when `viewerRole === 'broker'` in `QuickActionScheduleTab.jsx`**
  - Compute `const isBroker = viewerRole === 'broker';`.
  - When `isBroker`, `appointmentService.createAppointment(...)` uses `status: 'CONFIRMED'`, sets `pipeline_stage: 'CONFIRMED'`, displays toast `"Schedule Approved"`, posts `"Appointment for ... has been approved and confirmed by the Managing Broker."`, and labels the primary CTA **"Approve & Confirm"** (changing to **"Confirmed"** after approval).
  - For agents (`!isBroker`), keep the existing `PENDING_APPROVAL` / **"Submit for Approval"** / **"Pending Approval"** behavior unchanged.

---

### Task 3: Verify Lint, Build & Knowledge Graph

- [ ] **Step 1:** Run `cd frontend; npx eslint src/components/inquiries/InquiryInboxSplitView.jsx src/components/inquiries/AgentInquiryQuickActionPanel.jsx src/components/inquiries/QuickActionScheduleTab.jsx`.
- [ ] **Step 2:** Run `cd frontend; npm run build`.
- [ ] **Step 3:** Run `graphify update .`.
