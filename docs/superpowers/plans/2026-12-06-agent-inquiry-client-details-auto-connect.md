# Agent Inquiries: Full-Space Quick Actions, Client Inquiry Details, Client Inquiry Message & Auto-Connect on Reply Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the 4 refinements on `/agent/inquiries`:
1. Utilize the full height and space of the right-side **Quick Actions** card (`InquiryInboxSplitView.jsx` + `AgentInquiryQuickActionPanel.jsx`).
2. Replace **Listing Details** in the Quick Action dropdown with **Client Inquiry Details** (`ClipboardList` icon), displaying the client's actual inquiry message, target property summary/link, budget, financing mode, target timeline, and review status in a clean full-height layout.
3. In the chat thread (`InquiryConversationPanel.jsx`), replace generic/placeholder starter bubble text (e.g. `"Initial inquiry registered for private consultation."` or `"Client requested a live consultation..."`) with the client's actual inquiry message (`inquiry.message || inquiry.client_message || submittedRecord?.clientMessage`) when available.
4. Remove the **Connect** button from `AgentConnectionBanner.jsx`, update its copy to prompt replying below to connect, and automatically connect the session (`onConnectSession`) when an agent sends their first message in `InquiryConversationPanel.jsx`.

**Architecture:** Frontend-only updates in `InquiryInboxSplitView.jsx`, `AgentInquiryQuickActionPanel.jsx`, `AgentConnectionBanner.jsx`, and `InquiryConversationPanel.jsx`.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Utilize Full Quick Action Card Space (`InquiryInboxSplitView.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`

- [ ] **Step 1: Optimize Pane 3 container padding & flex stretch**
  - Update Pane 3 `<CardContent className="p-3 sm:p-3 flex-1 min-h-0 flex flex-col overflow-y-auto custom-scrollbar">` so the Quick Action panel fills the full available height and width without wasted padding.

---

### Task 2: Replace "Listing Details" with "Client Inquiry Details" (`AgentInquiryQuickActionPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`

- [ ] **Step 1: Rename `'listing'` option to `'details'` ("Client Inquiry Details") with `ClipboardList` icon**
  - Update `QUICK_ACTION_ICONS` and `<SelectItem value="details">`.
- [ ] **Step 2: Render a full-height Client Inquiry Details card**
  - Show:
    - **Client Inquiry Message** (actual inquiry message from `submittedRecord?.clientMessage || inquiry.message || inquiry.last_message`)
    - **Qualification Summary** (Budget Range, Financing Mode, Target Timeline)
    - **Linked Property** (compact `<QuickActionListingTab>` below so the agent still has the listing photo, price, location, and View Listing link).
  - Stretch the outer container (`flex flex-col gap-3 flex-1 min-h-0`) so the Quick Action card utilizes its space cleanly.

---

### Task 3: Show Actual Client Inquiry Message & Auto-Connect on Reply (`AgentConnectionBanner.jsx` & `InquiryConversationPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/AgentConnectionBanner.jsx`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Remove the "Connect" button from `AgentConnectionBanner.jsx`**
  - Remove the `<Button data-testid="connect-session-btn">` and unused `PlugZap` / `Button` imports.
  - Update banner text to `"Client is waiting — send a reply below to connect."` (both before and after the 60s window).
- [ ] **Step 2: Auto-connect when agent sends a reply in `InquiryConversationPanel.jsx`**
  - In `handleSubmit`, if `viewerRole !== 'client' && isWaitingForConnect && onConnectSession`, call `await onConnectSession(inquiry.id)` (gracefully ignoring if already connected) right before calling `await onSendReply(fallbackText, attachmentsToSend)`.
- [ ] **Step 3: Replace generic starter bubble text with the client's actual inquiry message**
  - Add a small helper `resolveDisplayMessageContent(msg, idx, inquiry)` in `InquiryConversationPanel.jsx` that checks if the first client bubble (`idx === 0 && msg.sender === 'client'`) contains generic system/placeholder text (like `"Initial inquiry registered for private consultation."` or `"Client requested a live consultation"`) and replaces it with `inquiry.message || inquiry.client_message || msg.content`.

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on all 4 modified files**
  - Command: `npx eslint src/components/inquiries/InquiryInboxSplitView.jsx src/components/inquiries/AgentInquiryQuickActionPanel.jsx src/components/inquiries/AgentConnectionBanner.jsx src/components/inquiries/InquiryConversationPanel.jsx` in `frontend/`
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
