# Agent Inquiries: 1-to-1 Approved Schedule Cards, Review Details & Clean Form Card Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the status `<Badge>` from the chat inquiry form card, shorten the broker endorsement button to **"Submit for Approval"** / **"Pending Approval"**, add a read-only **Review Details** button opening `UnifiedInquiryFormModal`, and display all Current and Previous client-approved schedule forms in a 1-to-1 scrollable list.

**Architecture:** We remove the `<Badge>` inside `InquiryConversationPanel.jsx`'s inquiry form card header, and update `QuickActionScheduleTab.jsx` to collect all client `schedule` form submissions in reverse chronological order (newest tagged `Current`, older tagged `Previous`), mount a read-only `UnifiedInquiryFormModal` for inspecting any card, and track per-form submission state 1-to-1.

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui (`Badge`, `Button`, `Alert`, `useToast`), Lucide React.

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"`, `min-h-11`, `motion-safe:animate-spin`, at most one solid primary CTA per view).
- Zero arbitrary Tailwind values; keep `npx eslint` (`design-guardrails/*`) and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Remove Status Badge from Chat Inquiry Form Card (`InquiryConversationPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:955-985`

- [ ] **Step 1: Remove the `<Badge>` inside the `.rounded-xl` inquiry form card header (and clean up any unused `badgeLabel`/`badgeClass` variables so ESLint has 0 warnings)**

---

### Task 2: Scrollable 1-to-1 Approved Schedule Cards, Review Details & "Submit for Approval" (`QuickActionScheduleTab.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`

- [ ] **Step 1: Add `getClientApprovedSchedules(inquiry)` returning all client `schedule` form submissions newest-first (`{ formId, timestamp, formData }`)**
  - Keep `getLatestClientApprovedSchedule(inquiry)` exported for backward compatibility.
- [ ] **Step 2: Render a scrollable list (`max-h-72 overflow-y-auto custom-scrollbar flex flex-col gap-3`) of 1-to-1 approved schedule cards**
  - Index `0` is tagged **Current** (`bg-emerald-50 border-emerald-200`), older indices are tagged **Previous** (`bg-background border-outline`).
  - Each card displays Date, Time, Viewing Format, Notes, and a **Review Details** (`variant="outline"`, `min-h-11`) button that opens `<UnifiedInquiryFormModal mode="review" readOnly formCard={reviewCard} inquiry={inquiry} />`.
  - The **Current** card renders the single solid primary **"Submit for Approval"** button (changing to **"Pending Approval"** once submitted for that specific `formId`, tracked via `submittedFormIds` state + pipeline check).
  - Older **Previous** cards remain read-only history with **Review Details** only.
  - When no client-approved schedules exist yet, show the fallback **"Submit for Approval"** button.

---

### Task 3: Verify Lint, Build & Knowledge Graph

- [ ] **Step 1: Run `cd frontend; npx eslint src/components/inquiries/InquiryConversationPanel.jsx src/components/inquiries/QuickActionScheduleTab.jsx`**
- [ ] **Step 2: Run `cd frontend; npm run build`**
- [ ] **Step 3: Run `graphify update .`**
