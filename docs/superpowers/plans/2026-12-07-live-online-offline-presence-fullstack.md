# Live Online/Offline Presence & Client/Agent/Broker Full-Stack Sync Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a clear live **Online / Offline** status for Agents (on Client & Broker views) and Clients (on Agent & Broker views), backed end-to-end by `AgentPresenceService` and SSE streams across all 3 portals with zero sync bugs.

**Architecture:** We extend `AgentPresenceService` to track both agent presence (by `agentId`) and client presence (by `inquiryId`), broadcast `presence` SSE events from `inquiryStream.ts` whenever an agent or client connects/disconnects, enrich inquiry responses with `agent_online` and `client_online`, and wire live `presence` listeners into `ClientInquiries`, `AgentInquiries`, `BrokerInquiries`, `chatService`, `useStaffInquiryTyping`, and `InquiryConversationPanel`.

**Tech Stack:** Express + TypeScript, SSE (`inquiryStream.ts`), React 19, Tailwind CSS v4, shadcn/ui (`AvatarBadge`, `Badge`).

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, and Section 5.6 Button Protection Standards.
- Zero arbitrary Tailwind values; keep `npx eslint` (`design-guardrails/*`), `npm run build` in `frontend/`, and `npx tsc --noEmit` on modified files in `backend/` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Backend Two-Way Presence Tracking & SSE Broadcast

**Files:**
- Modify: `backend/src/services/agentPresence.service.ts`
- Modify: `backend/src/utils/inquiryStream.ts`
- Modify: `backend/src/services/inquiry.service.ts`

**Interfaces:**
- Produces:
  - `AgentPresenceService.setClientStreamConnected(inquiryId: string, connected: boolean): void`
  - `AgentPresenceService.isClientOnline(inquiryId: string): boolean`
  - SSE `event: presence` payload:
    - Agent: `{ role: 'agent', agentId: string, online: boolean }`
    - Client: `{ role: 'client', inquiryId: string, online: boolean }`
  - Inquiry records enriched with `agent_online: boolean` and `client_online: boolean` in `listInquiries`, `getMyInquiries`, and `getInquiryById`.

- [ ] **Step 1: Add client presence methods to `AgentPresenceService` (`backend/src/services/agentPresence.service.ts`)**
  - Add `clientStreamCountsMap = new Map<string, number>()`, `setClientStreamConnected(inquiryId, connected)`, and `isClientOnline(inquiryId)`.
  - Clear `clientStreamCountsMap` in `resetStore()`.

- [ ] **Step 2: Broadcast `presence` events in `backend/src/utils/inquiryStream.ts`**
  - Add `'presence'` to `VISITOR_SAFE_EVENTS`.
  - Add helper `publishPresenceEvent(payload)` that delivers to all connected staff subscribers (Brokers & Agents) and, for `role === 'agent'`, to all connected `visitorSubscribers`.
  - In `subscribeInquiryStream`: when `role === 'agent'` connects or disconnects, update `AgentPresenceService.setStreamConnected(userId, true/false)` and broadcast `{ role: 'agent', agentId: userId, online: AgentPresenceService.isOnline(userId) }`.
  - In `subscribeVisitorInquiryStream`: when a client connects or disconnects for `inquiryId`, update `AgentPresenceService.setClientStreamConnected(inquiryId, true/false)` and broadcast `{ role: 'client', inquiryId, online: AgentPresenceService.isClientOnline(inquiryId) }` to staff subscribers.

- [ ] **Step 3: Attach `agent_online` and `client_online` on inquiry responses (`backend/src/services/inquiry.service.ts`)**
  - Add helper `withPresence(item)` attaching `agent_online: Boolean(item.agentId && AgentPresenceService.isOnline(item.agentId))` and `client_online: AgentPresenceService.isClientOnline(item.id)` when returning inquiries from `listInquiries`, `getMyInquiries`, and `getInquiryById`.

- [ ] **Step 4: Run `cd backend; npx tsc --noEmit`**
  - Expected: 0 errors in modified backend files.

---

### Task 2: Frontend Services & Live SSE Presence Wiring (Client, Agent, Broker)

**Files:**
- Modify: `frontend/src/services/inquiryService.js`
- Modify: `frontend/src/services/chatService.js`
- Modify: `frontend/src/hooks/useStaffInquiryTyping.js`
- Modify: `frontend/src/pages/portals/client/ClientInquiries.jsx`
- Modify: `frontend/src/pages/portals/agent/AgentInquiries.jsx`
- Modify: `frontend/src/pages/portals/broker/BrokerInquiries.jsx`

- [ ] **Step 1: Preserve `agent_online` and `client_online` in `normalizeInquiry` (`frontend/src/services/inquiryService.js`)**
- [ ] **Step 2: Listen for `presence` in `chatService.subscribeLiveChat` (`frontend/src/services/chatService.js`)**
  - Accept `onPresence` callback and register `es.addEventListener('presence', ...)`.
- [ ] **Step 3: Listen for `presence` in `useStaffInquiryTyping` (`frontend/src/hooks/useStaffInquiryTyping.js`)**
  - Handle `currentEvent === 'presence'` before `if (!targetId) continue;` and invoke `callbacksRef.current?.onPresence?.(payload)`.
- [ ] **Step 4: Wire `onPresence` in `ClientInquiries.jsx`, `AgentInquiries.jsx`, and `BrokerInquiries.jsx`**
  - `ClientInquiries.jsx`: update `agent_online` on inquiries matching `payload.agentId`.
  - `AgentInquiries.jsx` & `BrokerInquiries.jsx`: update `client_online` on inquiries matching `payload.inquiryId` and `agent_online` on inquiries matching `payload.agentId`.

---

### Task 3: Clear Online / Offline UI Indicators in `InquiryConversationPanel.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Client chat header (`viewerRole === 'client'`)**
  - Compute `const isAgentOnline = Boolean(inquiry.agent_online);`.
  - Set `<AvatarBadge>` to `bg-emerald-500` when `isAgentOnline`, or `bg-slate-400` when offline (`aria-label={isAgentOnline ? 'Agent is online' : 'Agent is offline'}`).
  - Display a clear status pill right next to the agent's name:
    - Green dot + `Online` (`bg-emerald-50 text-emerald-700 border-emerald-200`) when `isAgentOnline`
    - Gray dot + `Offline` (`bg-slate-100 text-slate-600 border-slate-200`) when offline.
- [ ] **Step 2: Agent & Broker session banner (`viewerRole !== 'client'`)**
  - Replace the static `"Online in chat"` badge with live `Client Online` (green dot) / `Client Offline` (gray dot) based on `Boolean(inquiry.client_online)`.
  - For Broker (`viewerRole === 'broker'`), when an agent is assigned, also show `Agent Online` / `Agent Offline` based on `Boolean(inquiry.agent_online)`.

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: `cd backend; npx tsc --noEmit`**
- [ ] **Step 2: `cd frontend; npx eslint` on all modified frontend files**
- [ ] **Step 3: `cd frontend; npm run build`**
- [ ] **Step 4: `graphify update .`**
