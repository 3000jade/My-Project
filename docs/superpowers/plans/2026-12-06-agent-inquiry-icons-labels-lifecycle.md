# Agent Inquiries: Quick Action Icons, "Awaiting Response" Label & 5-Step Inquiry Lifecycle Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Polish 3 UI details on `/agent/inquiries`:
1. Display the selected Quick Action's icon inside the closed `<SelectTrigger>` in `AgentInquiryQuickActionPanel.jsx` (in addition to the dropdown items).
2. Replace `"Missed live connection"` in `AgentConnectionBanner.jsx` with the clearer, common label `"Awaiting Response"`.
3. Update `InquiryInboxSplitView.jsx` to replace `"Missed connection"` with `"Awaiting Response"` and reflect the 5-step client inquiry lifecycle (`New` / `Waiting` -> `Awaiting Response`, `In Progress`, `Scheduled`, `Reserved`, `Closed`, plus `Reopened`).

**Architecture:** Focused frontend-only updates in `AgentInquiryQuickActionPanel.jsx`, `AgentConnectionBanner.jsx`, and `InquiryInboxSplitView.jsx`. Zero backend changes required.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Show Selected Action Icon in `AgentInquiryQuickActionPanel.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`

- [ ] **Step 1: Map `activeAction` to its icon component**
  - Add a `QUICK_ACTION_ICONS` lookup (`listing: Building2`, `form: FileText`, `schedule: CalendarPlus`, `suggest: Search`).
  - Render `<ActiveActionIcon className="size-4 text-primary shrink-0" />` right before `<SelectValue />` inside `<SelectTrigger>` wrapped in a `flex items-center gap-2 min-w-0` container.

---

### Task 2: Replace `"Missed live connection"` in `AgentConnectionBanner.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/AgentConnectionBanner.jsx`

- [ ] **Step 1: Update badge and helper text**
  - Replace `"Missed live connection"` with `"Awaiting Response"`.
  - Update `"Client is still here — connect or reply anytime."` to `"Client is waiting — connect or reply anytime."`.

---

### Task 3: Apply 5-Step Inquiry Lifecycle & `"Awaiting Response"` in `InquiryInboxSplitView.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`

- [ ] **Step 1: Replace `"Missed connection"` in `formatWaitBadge`**
  - Return `'Awaiting Response'` when the 60-second live window has elapsed.
- [ ] **Step 2: Add `resolveInboxLifecycleBadge` helper**
  - Handle `reassignedNotice` (`Moved`), `isBrokerInvited` (`Broker Invited`), `RESOLVED` / `CLOSED` / `ended` (`Closed`), `RESERVED` (`Reserved`), `SCHEDULED` (`Scheduled`), `REOPENED` (`Reopened`), `waiting` (`Waiting 0:XX` / `Awaiting Response` / `Waiting`), and `ongoing` / `ASSIGNED` (`In Progress`), with consistent semantic pill colors (`amber`, `emerald`, `blue`, `teal`, `slate`).

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on all 3 modified files**
  - Command: `npx eslint src/components/inquiries/AgentInquiryQuickActionPanel.jsx src/components/inquiries/AgentConnectionBanner.jsx src/components/inquiries/InquiryInboxSplitView.jsx` in `frontend/`
  - Expected: `0` errors and `0` `design-guardrails/*` warnings.
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
  - Expected: Clean build with exit code `0`.
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
