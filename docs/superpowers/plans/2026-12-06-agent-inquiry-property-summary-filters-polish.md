# Agent Inquiries: Property Summary Modal, Lifecycle Status Filtering, Sentence-Case Prompts, Icons & Schedule Flow Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the 5 refinements on `/agent/inquiries`:
1. Add a **Property Summary Modal** in `QuickActionListingTab.jsx` (opened by clicking the property card or its **Property Summary** button) displaying full property photo, price, location, status, type, specs (BR, BA, area), and the **View Full Listing** link.
2. Update status filtering in `AgentInquiries.jsx` to match the 5-step client inquiry lifecycle (**Awaiting Response**, **In Progress**, **Scheduled**, **Reserved**, **Closed**, **Reopened**).
3. Apply `normal-case tracking-normal` to the Quick Message modal prompt buttons in `InquiryConversationPanel.jsx` so they render in clean sentence case instead of all caps.
4. Add icons (`MessageSquareText`, `Wallet`, `CreditCard`, `Clock`) to the **Client Inquiry Message** & qualification card in `AgentInquiryQuickActionPanel.jsx`.
5. Wire **Open Scheduler** in `QuickActionScheduleTab.jsx` to open the **Schedule Inquiry Form** modal first (via `onOpenScheduleForm` passed from `AgentInquiryQuickActionPanel.jsx`).

**Architecture:** Frontend-only updates across `QuickActionListingTab.jsx`, `AgentInquiries.jsx`, `InquiryConversationPanel.jsx`, `AgentInquiryQuickActionPanel.jsx`, and `QuickActionScheduleTab.jsx`.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui` (`Dialog`, `Button`, `Badge`), `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Add Property Summary Modal to `QuickActionListingTab.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/QuickActionListingTab.jsx`

- [ ] **Step 1: Add `summaryOpen` state, clickable property card trigger, and `Property Summary` button**
- [ ] **Step 2: Render `Dialog` showing full property summary details**
  - Large cover photo (or icon fallback), property type & status badges, title, price, location, bedrooms/bathrooms/area specs grid, and **Close** + **View Full Listing** footer actions (`DESIGN.md` Section 5.6 compliant).

---

### Task 2: Update Status Filtering in `AgentInquiries.jsx`

**Files:**
- Modify: `frontend/src/pages/portals/agent/AgentInquiries.jsx`

- [ ] **Step 1: Import `resolveInquirySessionStatus` from `InquiryConversationPanel`**
- [ ] **Step 2: Update `filters` status options and `matchesStatus` logic**
  - Options: `All Statuses`, `Awaiting Response` (`AWAITING_RESPONSE`), `In Progress` (`IN_PROGRESS`), `Scheduled` (`SCHEDULED`), `Reserved` (`RESERVED`), `Closed` (`CLOSED`), `Reopened` (`REOPENED`).
  - Match each inquiry using the same lifecycle rules as `InquiryInboxSplitView.jsx`.

---

### Task 3: Sentence-Case Quick Message Prompts (`InquiryConversationPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Add `normal-case tracking-normal` to the Quick Message prompt `<Button>` elements inside the Quick Message modal**

---

### Task 4: Add Icons to Client Inquiry Card & Wire Open Scheduler (`AgentInquiryQuickActionPanel.jsx` & `QuickActionScheduleTab.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`
- Modify: `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`

- [ ] **Step 1: Add `MessageSquareText`, `Wallet`, `CreditCard`, and `Clock` icons inside the Client Inquiry Message & qualification card in `AgentInquiryQuickActionPanel.jsx`**
- [ ] **Step 2: Pass `onOpenScheduleForm={() => setActiveFormModal('schedule')}` to `<QuickActionScheduleTab>`**
- [ ] **Step 3: In `QuickActionScheduleTab.jsx`, make **Open Scheduler** call `onOpenScheduleForm()` when provided (falling back to `setScheduleOpen(true)` only if `onOpenScheduleForm` is not passed)**

---

### Task 5: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on all 5 modified files**
- [ ] **Step 2: Run production frontend build (`npm run build` in `frontend/`)**
- [ ] **Step 3: Update graphify knowledge graph (`graphify update .`)**
