# Fix Duplicate Inquiry Messages Across Client, Agent & Broker Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate duplicate messages on `/client/inquiries` (and protect Agent and Broker threads) by fixing the client send/SSE ID mismatch, fixing `clientUserService.js` localStorage double-append, and adding `id`/`requestId` deduplication in state updates and `InquiryConversationPanel.jsx`.

**Architecture:** We return the real server-saved message (with `id` and `requestId`) from `clientUserService.addInquiryMessage`, deduplicate by `id` and `requestId` in `ClientInquiries.jsx`, `AgentInquiries.jsx`, and `BrokerInquiries.jsx`, and add a lightweight render-time deduplication pass in `InquiryConversationPanel.jsx` so legacy cached duplicates never display.

**Tech Stack:** React 19, Vite, Tailwind CSS v4.

## Global Constraints
- Follow `AGENTS.md` and `DESIGN.md` standards; zero new ESLint warnings.
- Run `npx eslint`, `npm run build` in `frontend/`, and `graphify update .` after edits.

---

### Task 1: Fix `clientUserService.addInquiryMessage` Double-Append & Return Saved Message

**Files:**
- Modify: `frontend/src/services/clientUserService.js:210-258`

- [ ] **Step 1: Pass `requestId` into `addInquiryMessage(inquiryId, messageText, attachments = [], requestId = null)`**
- [ ] **Step 2: Deduplicate by `id` and `requestId` before appending `reply` to `target.messages` in localStorage, and return `{ inquiry: target, message: reply }` (or `reply`) so callers get the exact server message ID**

---

### Task 2: Deduplicate Sent & SSE Messages in Client, Agent, and Broker Portals

**Files:**
- Modify: `frontend/src/pages/portals/client/ClientInquiries.jsx:35-145`
- Modify: `frontend/src/pages/portals/agent/AgentInquiries.jsx:100-140` and `245-285`
- Modify: `frontend/src/pages/portals/broker/BrokerInquiries.jsx:30-60` and `164-205`

- [ ] **Step 1: Fix `ClientInquiries.jsx` `handleSendReply` and `onMessage`**
  - Generate `requestId` once per send and pass it to `clientUserService.addInquiryMessage(inquiryId, text, attachments, requestId)`.
  - Build `committedMsg` using the server-returned `saved.id`, `saved.requestId`, and `saved.timestamp`.
  - Before appending in both `handleSendReply` and SSE `onMessage`, check `existing.some((m) => (m.id && committedId && String(m.id) === String(committedId)) || (m.requestId && reqId && String(m.requestId) === String(reqId)))`.
- [ ] **Step 2: Add `requestId` dedupe alongside `id` dedupe in `AgentInquiries.jsx` and `BrokerInquiries.jsx`**

---

### Task 3: Defensive Render Deduplication in `InquiryConversationPanel.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:250-265`

- [ ] **Step 1: Deduplicate `inquiry.messages` by `id` and `requestId` before rendering**
  - Preserves original message order and clears any stale duplicates already cached in browser localStorage.

---

### Task 4: Verify Lint, Build & Knowledge Graph

- [ ] **Step 1: Run `npx eslint` on all 5 modified files**
- [ ] **Step 2: Run `cd frontend; npm run build`**
- [ ] **Step 3: Run `graphify update .`**
