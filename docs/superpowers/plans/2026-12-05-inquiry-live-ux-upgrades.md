# Inquiry Live UX Upgrades (Connecting Progression, Agent Assignment & Typing Indicator) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the unified Inquiry Split Inbox (`ClientInquiries`, `AgentInquiries`, `BrokerInquiries`) with a 3-step live connecting progression bar, clear agent assignment & takeover ownership cues, and real-time typing + presence + delivery indicators.

**Architecture:** Reuse the existing Express SSE hub (`backend/src/utils/inquiryStream.ts`) by adding a lightweight `POST /api/inquiries/:id/typing` endpoint and broadcasting `inquiry:typing` and `inquiry:session` events to both staff (`subscribeInquiryStream`) and clients (`subscribeVisitorInquiryStream`). On the frontend, keep all new UI modular inside `frontend/src/components/inquiries/` (`ConnectingProgressBanner.jsx`, `TypingIndicatorBubble.jsx`, plus targeted updates to `InquiryConversationPanel.jsx` and `InquiryInboxSplitView.jsx`) so Client, Agent, and Broker portals stay in sync with zero duplicated views.

**Tech Stack:** React 19 · Tailwind CSS v4 · shadcn/ui · Express + TypeScript · Server-Sent Events (SSE) · Vitest

**Design Reference:** `DESIGN.md` (Teal `#0F766E`, Emerald `#10B981`, Amber `#F59E0B`, Slate `#F8FAFC`/`#E2E8F0`, Figtree typography, 8px spacing grid, `motion-safe` transitions)

## Global Constraints

- Strictly follow `DESIGN.md` tokens and `shadcn/ui` primitives in `frontend/src/components/ui/` — no arbitrary Tailwind values or unapproved hex colors.
- Run `npx eslint` on every edited/created frontend file and resolve all `design-guardrails/*` warnings.
- No database schema migrations required; typing state is ephemeral in-memory via SSE, and session connection state continues to derive from existing `chat_session` / `status` fields.
- Keep `ClientInquiries`, `AgentInquiries`, and `BrokerInquiries` on the single unified Split Inbox (`InquiryInboxSplitView` + `InquiryConversationPanel`).
- After code changes, run `graphify update .`.

---

## File Structure

- **Backend (Typing & Session Events):**
  - Modify: `backend/src/utils/inquiryStream.ts` — allow `inquiry:typing` and `inquiry:session` in `VISITOR_SAFE_EVENTS`.
  - Modify: `backend/src/routes/inquiry.routes.ts` — add `POST /:id/typing`.
  - Modify: `backend/src/controllers/inquiry.controller.ts` — add `emitTyping` handler.
  - Modify: `backend/src/services/inquiry.service.ts` — add `emitTyping(inquiryId, actor, isTyping)` with access check and SSE broadcast; include `assignedAgent` + `connectedBy` metadata in `connectChatSession` SSE payload.
  - Test: `backend/tests/inquiry-live-comm.test.ts` — verify typing broadcast, access control, and `connectChatSession` payload.

- **Frontend Services & Live Stream:**
  - Modify: `frontend/src/services/inquiryService.js` — add `sendTyping(inquiryId, isTyping)` (throttled/fire-and-forget).
  - Modify: `frontend/src/services/chatService.js` — listen for `inquiry:typing` and `inquiry:session` on visitor/client SSE stream and forward to callbacks.
  - Modify: `frontend/src/pages/portals/client/ClientInquiries.jsx` — wire `typingUser` state (auto-clear after 3s) and `onTypingChange`.
  - Modify: `frontend/src/pages/portals/agent/AgentInquiries.jsx` — subscribe to staff SSE stream for `inquiry:typing` + `inquiry:message`, wire `typingMap` and `onTypingChange`.
  - Modify: `frontend/src/pages/portals/broker/BrokerInquiries.jsx` — same staff SSE subscription + `onTakeOverAndConnect` when broker connects to another agent's assigned inquiry.

- **Frontend UI Components (High-UX):**
  - Create: `frontend/src/components/inquiries/ConnectingProgressBanner.jsx` — 3-step live stepper (`Request Sent` → `Notifying Agent` with live `m:ss` wait timer → `Connected` with 3s celebration fade-out + 3-minute calm fallback option).
  - Create: `frontend/src/components/inquiries/TypingIndicatorBubble.jsx` — compact `motion-safe` 3-dot typing bubble anchored above the composer.
  - Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx` — integrate `ConnectingProgressBanner`, Assigned Specialist header strip with live presence dot, Broker `Take Over & Connect` button, `TypingIndicatorBubble`, and `Sent` / `Seen` checkmarks on outgoing messages.
  - Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx` — float `waiting` inquiries to top for staff with Amber left accent bar + wait counter, and show inline `"Typing..."` preview text when active.
  - Test: `frontend/tests/ClientInquiries.live.test.jsx` — verify 3-step progression, typing indicator appearance/auto-clear, and delivery ticks.

---

### Task 1: Backend Typing & Session SSE Events

**Files:**
- Modify: `backend/src/utils/inquiryStream.ts:21-28`
- Modify: `backend/src/routes/inquiry.routes.ts:95-105`
- Modify: `backend/src/controllers/inquiry.controller.ts`
- Modify: `backend/src/services/inquiry.service.ts`
- Test: `backend/tests/inquiry-live-comm.test.ts`

**Interfaces:**
- Produces: `POST /api/inquiries/:id/typing` accepting `{ isTyping: boolean }`, returning `{ ok: true }`.
- Produces: SSE event `inquiry:typing` with payload `{ inquiryId, agentId, senderRole, senderName, isTyping, timestamp }`.
- Updates: `connectChatSession` SSE event payload to include `connectedBy: { id, name, role }`.

- [ ] **Step 1: Write the failing backend test**

Add a test in `backend/tests/inquiry-live-comm.test.ts` verifying that `InquiryService.emitTyping` validates access via `assertInquiryAccess` and publishes an `inquiry:typing` event, and that `connectChatSession` includes `connectedBy` in its published payload.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run tests/inquiry-live-comm.test.ts`
Expected: FAIL because `InquiryService.emitTyping` does not exist yet.

- [ ] **Step 3: Implement minimal backend typing endpoint & SSE whitelist**

1. Add `'inquiry:typing'` and `'inquiry:session'` to `VISITOR_SAFE_EVENTS` in `backend/src/utils/inquiryStream.ts`.
2. Add `InquiryService.emitTyping(inquiryId, actor, isTyping)` in `backend/src/services/inquiry.service.ts` (loads inquiry, calls `assertInquiryAccess`, calls `publishInquiryEvent('inquiry:typing', ...)`).
3. Add `connectedBy: { id: actor.actorId, name: actor.actorName, role: actor.actorRole }` to the `publishInquiryEvent` payload in `InquiryService.connectChatSession`.
4. Add `InquiryController.emitTyping` and route `router.post('/:id/typing', requireAuth, requireRole(['client', 'agent', 'broker'], strictRole), InquiryController.emitTyping)`.

- [ ] **Step 4: Run backend tests to verify pass**

Run: `cd backend; npx vitest run tests/inquiry-live-comm.test.ts tests/controllers/inquiry.controller.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add backend/src/utils/inquiryStream.ts backend/src/routes/inquiry.routes.ts backend/src/controllers/inquiry.controller.ts backend/src/services/inquiry.service.ts
git commit -m "feat(inquiries): add real-time typing SSE endpoint and connectedBy session metadata"
```

---

### Task 2: Connecting Progression Stepper (`ConnectingProgressBanner.jsx`)

**Files:**
- Create: `frontend/src/components/inquiries/ConnectingProgressBanner.jsx`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`
- Test: `frontend/tests/ClientInquiries.live.test.jsx`

**Interfaces:**
- Produces: `<ConnectingProgressBanner sessionStatus assignedAgentName createdAt onFallbackMessage />`
  - Renders 3 steps: `Request Sent` (Teal `#0F766E`) → `Notifying Agent` (Amber `#F59E0B` pulse + live `m:ss` elapsed timer) → `Connected` (Emerald `#10B981`, auto-collapses 3s after transition).
  - After 180 seconds in `waiting`, reveals a calm inline button `"Leave a message anyway"` (`onFallbackMessage`) so the client is never stranded.

- [ ] **Step 1: Write the failing frontend test**

In `frontend/tests/ClientInquiries.live.test.jsx`, assert that when a client opens a `waiting` inquiry, `ConnectingProgressBanner` displays all 3 steps (`Request Sent`, `Notifying Agent`, `Connected`) and switches to `Connected` when `chat_session.status` becomes `'ongoing'`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/ClientInquiries.live.test.jsx`
Expected: FAIL because the 3-step progression banner does not exist yet.

- [ ] **Step 3: Create `ConnectingProgressBanner.jsx` and wire into `InquiryConversationPanel.jsx`**

Build `ConnectingProgressBanner.jsx` using `DESIGN.md` semantic tokens (`bg-amber-50`, `text-amber-700`, `border-amber-200`, `bg-emerald-50`, `text-emerald-700`, `bg-primary`), `lucide-react` icons (`CheckCircle2`, `Clock`, `UserCheck`), and `ShadcnButton` for the 3-minute fallback action. Replace the static client waiting bar in `InquiryConversationPanel.jsx` with `<ConnectingProgressBanner />`.

- [ ] **Step 4: Lint and run test**

Run: `cd frontend; npx eslint src/components/inquiries/ConnectingProgressBanner.jsx src/components/inquiries/InquiryConversationPanel.jsx; npx vitest run tests/ClientInquiries.live.test.jsx`
Expected: 0 lint errors/warnings, tests PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/inquiries/ConnectingProgressBanner.jsx frontend/src/components/inquiries/InquiryConversationPanel.jsx
git commit -m "feat(inquiries): add 3-step live ConnectingProgressBanner for client waiting state"
```

---

### Task 3: Agent Assignment & Connection Ownership UX

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`
- Modify: `frontend/src/components/inquiries/InquiryOverviewShell.jsx`
- Modify: `frontend/src/pages/portals/broker/BrokerInquiries.jsx`

**Interfaces:**
- Consumes: `inquiry.assigned_agent_name`, `inquiry.assigned_agent_id`, `inquiry.assigned_agent_avatar`, `sessionStatus`, `viewerRole`, `onConnectSession`.
- Produces:
  1. **Client header Assigned Specialist Strip:** Avatar + specialist name + role badge (`Licensed Agent` / `Managing Broker`) + live status dot (Amber = `Notified`, Emerald = `In Chat`).
  2. **Staff thread list prioritization:** Sort `waiting` threads to the top in `InquiryInboxSplitView.jsx` with a `border-l-4 border-amber-400` accent and live wait time (`Waiting 1m`).
  3. **Broker Takeover Guard:** When `viewerRole === 'broker'` and the inquiry is assigned to another agent, display `"Assigned to <Agent Name>"` and label the Connect CTA `"Take Over & Connect"`.

- [ ] **Step 1: Implement Specialist Strip, Staff Waiting Priority, and Broker Takeover label**

Update `InquiryConversationPanel.jsx` header and `InquiryInboxSplitView.jsx` thread sorting + card styling strictly using `DESIGN.md` tokens and `shadcn/ui` `Avatar`, `Badge`, and `Button`.

- [ ] **Step 2: Lint & run frontend tests**

Run: `cd frontend; npx eslint src/components/inquiries/InquiryConversationPanel.jsx src/components/inquiries/InquiryInboxSplitView.jsx src/components/inquiries/InquiryOverviewShell.jsx src/pages/portals/broker/BrokerInquiries.jsx; npx vitest run tests/ClientInquiries.live.test.jsx`
Expected: 0 lint errors/warnings, tests PASS.

- [ ] **Step 3: Commit**

```powershell
git add frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/src/components/inquiries/InquiryOverviewShell.jsx frontend/src/pages/portals/broker/BrokerInquiries.jsx
git commit -m "feat(inquiries): add specialist header strip, waiting queue priority, and broker takeover cue"
```

---

### Task 4: Active Conversation Presence, Typing Indicator & Delivery Ticks

**Files:**
- Create: `frontend/src/components/inquiries/TypingIndicatorBubble.jsx`
- Modify: `frontend/src/services/inquiryService.js`
- Modify: `frontend/src/services/chatService.js`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`
- Modify: `frontend/src/pages/portals/client/ClientInquiries.jsx`
- Modify: `frontend/src/pages/portals/agent/AgentInquiries.jsx`
- Modify: `frontend/src/pages/portals/broker/BrokerInquiries.jsx`
- Test: `frontend/tests/ClientInquiries.live.test.jsx`

**Interfaces:**
- Consumes: `POST /api/inquiries/:id/typing` and SSE event `inquiry:typing` from Task 1.
- Produces:
  - `inquiryService.sendTyping(inquiryId, isTyping)` (throttled to max 1 call per 2s, silent catch so typing never blocks messaging).
  - `<TypingIndicatorBubble name />` with 3 `motion-safe:animate-bounce` dots above the composer; auto-hides after 3s of silence or on incoming message.
  - Inline `"Typing..."` preview in `InquiryInboxSplitView.jsx` thread row.
  - Outgoing message checkmarks: single `Check` (`Sent`) and Teal `CheckCheck` (`Seen` when `msg.read_at` or `msg.delivery_status === 'read'`).
  - Steady Emerald presence dot (`Online in chat`) in the conversation header when `sessionStatus === 'ongoing'`.

- [ ] **Step 1: Write the failing frontend test**

Add a test in `frontend/tests/ClientInquiries.live.test.jsx` that simulates an incoming `inquiry:typing` SSE event and asserts `TypingIndicatorBubble` renders `"Agent is typing..."` and clears when a message arrives or after 3 seconds.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/ClientInquiries.live.test.jsx`
Expected: FAIL because `TypingIndicatorBubble` and `onTyping` SSE wiring do not exist yet.

- [ ] **Step 3: Implement `TypingIndicatorBubble.jsx`, service methods, SSE wiring, and delivery ticks**

1. Create `TypingIndicatorBubble.jsx` (compact pill, `bg-slate-100 text-slate-600`, `motion-safe:animate-bounce` dots).
2. Add `sendTyping` in `inquiryService.js` and `inquiry:typing` listener in `chatService.js`.
3. Wire throttled typing emission in `InquiryConversationPanel.jsx` `onChange`, render `TypingIndicatorBubble` above the composer, add `Check`/`CheckCheck` delivery ticks on outgoing bubbles, and add the Emerald presence indicator when `ongoing`.
4. Wire `typingByInquiryId` state (with 3-second timeout cleanup) in `ClientInquiries.jsx`, `AgentInquiries.jsx`, and `BrokerInquiries.jsx`, passing `typingIndicator` to `InquiryInboxSplitView` and `InquiryConversationPanel`.

- [ ] **Step 4: Full Verification (Lint, Unit Tests, Production Build, Graphify)**

Run:
```powershell
cd backend; npx vitest run tests/inquiry-live-comm.test.ts tests/controllers/inquiry.controller.test.ts
cd ../frontend; npx eslint src/services/inquiryService.js src/services/chatService.js src/components/inquiries/TypingIndicatorBubble.jsx src/components/inquiries/InquiryConversationPanel.jsx src/components/inquiries/InquiryInboxSplitView.jsx src/pages/portals/client/ClientInquiries.jsx src/pages/portals/agent/AgentInquiries.jsx src/pages/portals/broker/BrokerInquiries.jsx
npx vitest run tests/ClientInquiries.live.test.jsx
npm run build
cd ..; graphify update .
```
Expected: All backend & frontend tests PASS, 0 ESLint errors/warnings, production build succeeds, graphify updated.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/inquiries/TypingIndicatorBubble.jsx frontend/src/services/inquiryService.js frontend/src/services/chatService.js frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/src/pages/portals/client/ClientInquiries.jsx frontend/src/pages/portals/agent/AgentInquiries.jsx frontend/src/pages/portals/broker/BrokerInquiries.jsx
git commit -m "feat(inquiries): add live typing indicator, presence dot, and message delivery ticks"
```
