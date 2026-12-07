# Client Inquiries: 5-Step Status Tracker, Agent Detail Modal & Clean Search-Only Toolbar Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the 5 refinements on `/client/inquiries`:
1. Add a 5-step **Inquiry Status** tracker (**Inquiry Sent → In Progress → Viewing Scheduled → Reserved → Closed**) inside the client's right-side **Inquiry Details** card in `InquiryInboxSplitView.jsx`, highlighting the current active step.
2. Remove the client quick-reply starter chips above the message input in `InquiryConversationPanel.jsx`.
3. Make the client's top **Agent Info Strip** in `InquiryConversationPanel.jsx` clickable when an agent is assigned, opening `<PublicAgentProfileModal />` with the assigned agent's profile card.
4. Remove both the **Filters** popover and **Sort inquiries** dropdown from `/client/inquiries` (`ClientInquiries.jsx`), keeping the clean search bar.

**Architecture:** Frontend-only updates in `InquiryInboxSplitView.jsx`, `InquiryConversationPanel.jsx`, and `ClientInquiries.jsx`. Reuses existing `PublicAgentProfileModal`.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, `PublicAgentProfileModal`, `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Add 5-Step Inquiry Status Tracker for Clients (`InquiryInboxSplitView.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`

- [ ] **Step 1: Add a helper `getClientInquiryStepIndex(inq, sessionStatus)`**
  - Maps the inquiry to steps `0..4`:
    - `0`: **Inquiry Sent** (`NEW` / waiting)
    - `1`: **In Progress** (`ASSIGNED` / `CONTACTED` / `REOPENED` / ongoing)
    - `2`: **Viewing Scheduled** (`SCHEDULED`)
    - `3`: **Reserved** (`RESERVED`)
    - `4`: **Closed** (`RESOLVED` / `CLOSED` / ended)
- [ ] **Step 2: Render the 5-step Inquiry Status card in `renderInspectorContent` when `viewerRole === 'client'`**
  - Show a clean vertical stepper with checkmarks for completed steps, a highlighted active pill/dot for the current step, and muted labels for upcoming steps.

---

### Task 2: Remove Client Quick-Reply Chips & Add Clickable Agent Profile Modal (`InquiryConversationPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Remove the client `quickReplies` starter chips block above the composer**
  - Remove the `viewerRole === 'client'` chips block (and unused `quickReplies` variable if no longer referenced).
- [ ] **Step 2: Wire the top Client Agent Info Strip to open `PublicAgentProfileModal`**
  - Import `PublicAgentProfileModal` from `../ui/modals/PublicAgentProfileModal`.
  - Add `agentProfileOpen` state (`false`).
  - Make the agent profile section inside `data-testid="client-agent-info-banner"` a clickable button/trigger (with subtle hover & `"View Profile"` cue) when `hasAssignedAgent` is true.
  - Mount `<PublicAgentProfileModal isOpen={agentProfileOpen} onClose={() => setAgentProfileOpen(false)} agent={{ id: inquiry.agent_id, name: inquiry.agent_name, email: inquiry.agent_email, phone: inquiry.agent_phone, avatar: inquiry.agent_avatar, prc_license_no: inquiry.agent_prc_license_no, verified: inquiry.agent_verified }} />`.

---

### Task 3: Remove Filters & Sort Controls on `/client/inquiries` (`ClientInquiries.jsx`)

**Files:**
- Modify: `frontend/src/pages/portals/client/ClientInquiries.jsx`

- [ ] **Step 1: Pass `filters={[]}` and omit `onSortChange` on `<InquiryFilterToolbar>`**
  - Remove unused `statusFilter` / `sortBy` state (keep `sortInquiriesByDate(filtered, 'newest')` so newest conversations still stay on top).

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on all 3 modified files**
- [ ] **Step 2: Run production frontend build (`npm run build` in `frontend/`)**
- [ ] **Step 3: Update graphify knowledge graph (`graphify update .`)**
