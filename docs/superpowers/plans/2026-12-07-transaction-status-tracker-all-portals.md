# Transaction Status Tracker (Client, Agent & Broker) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Audit Trail card with a shared 5-step **Transaction Status** tracker (**Inquiry Received → In Discussion → Viewing Scheduled → Reservation & Review → Completed / Closed**) that clearly highlights which transaction stage is currently in process across **Client**, **Agent**, and **Broker** inquiry portals.

**Architecture:** We build a single shared `TransactionStatusTracker.jsx` component that derives the active stage and live status pill (`In Progress`, `Pending Review`, `Completed`) from real inquiry state, submitted chat form attachments, and linked server appointments. We then mount it in `InquiryInboxSplitView.jsx` for all 3 roles (replacing Audit Trail for Client, collapsible above Quick Actions for Agent, and inside the right-hand panel for Broker) and rename the Client header toggle button in `InquiryConversationPanel.jsx` to **Transaction Status** / **Hide Status**.

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui (`Badge`, `Button`), Lucide React.

## Global Constraints
- Follow `DESIGN.md` tokens (Spruce Teal `#0F766E` / `primary` for active & completed progress, `motion-safe:animate-pulse` for the live dot), spacing, and Section 5.6 Button Protection Standards (`type="button"`, `min-h-11` where applicable).
- Zero arbitrary Tailwind values; keep `npx eslint` (`design-guardrails/*`) and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Create Shared `TransactionStatusTracker.jsx`

**Files:**
- Create: `frontend/src/components/inquiries/TransactionStatusTracker.jsx`

**Interfaces:**
- Props:
  - `inquiry: object`
  - `appointments?: Array` (linked server appointments)
  - `loading?: boolean`
  - `collapsible?: boolean` (used on Agent so the agent can fold/unfold it above Quick Actions; defaults to `false`)
  - `defaultExpanded?: boolean` (defaults to `true`)

- [ ] **Step 1: Implement stage resolution helper `resolveTransactionStage(inquiry, appointments)`**
  - Maps real inquiry data to one of the 5 stages (`0`–`4`):
    1. `0` **Inquiry Received** — new/waiting inquiry with no staff replies yet.
    2. `1` **In Discussion** — agent assigned / active chat / general detail form sent or submitted.
    3. `2` **Viewing Scheduled** — `status === 'SCHEDULED'`, `preferred_date` set, linked appointment exists, or a Schedule Inquiry Form was sent/submitted (marks active badge as `Pending Review` if schedule form/appointment is pending review, or `In Progress` if confirmed/active).
    4. `3` **Reservation & Review** — `status === 'RESERVED'` or a Reservation Inquiry Form was sent/submitted (marks active badge as `Pending Review` until approved/closed).
    5. `4` **Completed / Closed** — `status === 'RESOLVED' || status === 'CLOSED'`.
- [ ] **Step 2: Render the 5-step vertical tracker UI**
  - Header shows **Transaction Status**, current step summary pill (e.g., `Step 3 of 5`), optional loading spinner (`motion-safe:animate-spin`), and optional collapse chevron button when `collapsible` is true.
  - Each step shows:
    - **Completed step:** Solid teal circle with `<Check>` icon and muted completed subtitle.
    - **Current (In Process) step:** Highlighted teal-tinted box (`bg-teal-50/70 border border-primary/35 rounded-lg px-2.5 py-2`), pulsing teal dot (`motion-safe:animate-pulse`), bold step title, live status `<Badge>` (`In Progress` or `Pending Review`), and concise live detail line (e.g., scheduled date/time, assigned agent, or review status).
    - **Upcoming step:** Muted hollow circle and subdued title.

---

### Task 2: Integrate `TransactionStatusTracker` Across Client, Agent & Broker + Update Client Header Toggle

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Replace Audit Trail with `TransactionStatusTracker` for Client, and add it for Agent & Broker (`InquiryInboxSplitView.jsx`)**
  - Fetch `inquiryService.getTimeline(selectedInquiry.id)` for all roles (or Client & Broker + Agent) so linked `appointments` power live scheduling/review state in `TransactionStatusTracker`.
  - **Client:** Replace the Transaction Audit Trail card with `<TransactionStatusTracker inquiry={inq} appointments={linkedAppointments} loading={...} />`, and rename the desktop Pane 3 header & mobile drawer title from `'Audit Trail'` to `'Transaction Status'`.
  - **Agent:** Render `<TransactionStatusTracker inquiry={inq} appointments={linkedAppointments} collapsible defaultExpanded />` cleanly at the top of Pane 3 above `<AgentInquiryQuickActionPanel />`.
  - **Broker:** Render `<TransactionStatusTracker inquiry={inq} appointments={linkedAppointments} />` inside Pane 3 below the client identity block and above Scheduling / Lead Summary.
  - Remove the now-unused `buildClientAuditTrail` helper so there's zero dead code.
- [ ] **Step 2: Rename Client header toggle button in `InquiryConversationPanel.jsx`**
  - Update `aria-label` to `inspectorOpen ? 'Hide transaction status' : 'Show transaction status'` and button label to `inspectorOpen ? 'Hide Status' : 'Transaction Status'`.

---

### Task 3: Verify Lint, Build & Knowledge Graph

- [ ] **Step 1: Run `cd frontend; npx eslint src/components/inquiries/TransactionStatusTracker.jsx src/components/inquiries/InquiryInboxSplitView.jsx src/components/inquiries/InquiryConversationPanel.jsx`**
- [ ] **Step 2: Run `cd frontend; npm run build`**
- [ ] **Step 3: Run `graphify update .`**
