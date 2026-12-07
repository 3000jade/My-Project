# Transaction Status Tracker (Icons, Approved/Rejected States & All 3 Portals) Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Audit Trail card with a shared 5-step **Transaction Status** tracker (**Inquiry Received → In Discussion → Viewing Scheduled → Reservation & Review → Completed / Closed**) using step icons instead of plain dots, highlighting which transaction stage is currently being processed, and displaying real server **Approved / Rejected / Pending Review** statuses on Viewing Scheduled and Reservation & Review across **Client**, **Broker**, and **Agent** portals.

**Architecture:** We extend `GET /api/inquiries/:id/timeline` to return sanitized `reservationKyc` review state alongside `events` and `appointments`, normalize it in `inquiryService.getTimeline`, build a shared `TransactionStatusTracker.jsx` with stage icons and Approved/Rejected/Pending Review badges, and mount it in `InquiryInboxSplitView.jsx` for Client (replacing Audit Trail), Agent (collapsible above Quick Actions), and Broker (inside Inquiry Details), while renaming the Client header toggle button in `InquiryConversationPanel.jsx` to **Transaction Status** / **Hide Status**.

**Tech Stack:** Express + TypeScript, React 19, Tailwind CSS v4, shadcn/ui (`Badge`, `Button`), Lucide React.

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"`, `min-h-11` where required).
- Zero arbitrary Tailwind values; keep `npx tsc --noEmit` (backend modified files), `npx eslint` (`design-guardrails/*`), and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Include Sanitized Reservation Review State in Timeline API

**Files:**
- Modify: `backend/src/controllers/inquiry.controller.ts:811-845`
- Modify: `backend/src/services/inquiry.service.ts:2750-2765` (allow client owner read of their own reservation review status)
- Modify: `frontend/src/services/inquiryService.js:240-260`

- [ ] **Step 1: Allow owning client to read `getReservationKyc` in `InquiryService.getReservationKyc` (`backend/src/services/inquiry.service.ts`)**
- [ ] **Step 2: Return `reservationKyc: { reviewStatus, brokerNote, updatedAt } | null` in `InquiryController.getTimeline` (`backend/src/controllers/inquiry.controller.ts`)**
- [ ] **Step 3: Preserve `reservationKyc` in `inquiryService.getTimeline` (`frontend/src/services/inquiryService.js`)**

---

### Task 2: Create Shared `TransactionStatusTracker.jsx` with Icons & Approved/Rejected Statuses

**Files:**
- Create: `frontend/src/components/inquiries/TransactionStatusTracker.jsx`

- [ ] **Step 1: Define the 5 stages with dedicated Lucide icons:**
  1. `Inquiry Received` (`Inbox`)
  2. `In Discussion` (`MessageSquare`)
  3. `Viewing Scheduled` (`Calendar`)
  4. `Reservation & Review` (`BookmarkCheck`)
  5. `Completed / Closed` (`CheckCircle2`)
- [ ] **Step 2: Resolve active stage + stage-specific `Approved` / `Rejected` / `Pending Review` / `In Progress` badges:**
  - On **Viewing Scheduled** (step 3):
    - `CONFIRMED` or `COMPLETED` appointment -> `Approved` (green badge `bg-emerald-50 text-emerald-700 border-emerald-200`)
    - `CANCELLED` or `REJECTED` appointment -> `Rejected` (red badge `bg-red-50 text-red-700 border-red-200`, `XCircle` icon)
    - `PENDING` / `PENDING_BROKER_APPROVAL` or submitted schedule form awaiting review -> `Pending Review` (amber badge)
  - On **Reservation & Review** (step 4):
    - `reservationKyc.reviewStatus === 'approved'` -> `Approved` (green badge)
    - `reservationKyc.reviewStatus === 'needs_revision' || 'rejected'` -> `Rejected` (red badge, `XCircle` icon, plus `brokerNote` reason if present)
    - Submitted reservation form or `pending_review` -> `Pending Review` (amber badge)
  - Highlight the active in-process stage with a teal border/background (`border-primary/35 bg-teal-50/70`) or red tint when rejected (`border-red-200 bg-red-50/60`), an icon badge (instead of a plain dot), and an **In Process** / **Step X of 5** indicator.

---

### Task 3: Integrate Across Client, Broker & Agent + Update Client Header Toggle

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Fetch `inquiryService.getTimeline(selectedInquiry.id)` for all roles (`InquiryInboxSplitView.jsx`)**
- [ ] **Step 2: Replace Audit Trail with `TransactionStatusTracker` for Client, add collapsible tracker above Quick Actions for Agent, and add tracker inside Inquiry Details for Broker (`InquiryInboxSplitView.jsx`)**
  - Rename Pane 3 header & mobile drawer title for Client from `'Audit Trail'` to `'Transaction Status'`.
  - Remove unused `buildClientAuditTrail` helper.
- [ ] **Step 3: Rename Client header toggle button in `InquiryConversationPanel.jsx` to `Transaction Status` / `Hide Status`**

---

### Task 4: Verify TypeScript, ESLint, Production Build & Knowledge Graph

- [ ] **Step 1: `cd backend; npx tsc --noEmit`**
- [ ] **Step 2: `cd frontend; npx eslint` on all created/modified frontend files**
- [ ] **Step 3: `cd frontend; npm run build`**
- [ ] **Step 4: `graphify update .`**
