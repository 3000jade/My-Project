# Chat Widget Live Agent Handoff, 1-Minute Timeout & End-Session UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align the public/client `ChatWidget` with the complete 5-stage live inquiry UX: Bot vs. Agent entry, Waiting state (with locked composer and 60-second timer), 1-minute timeout actions (Return to Online Agents or Send General Inquiry), Connected live chat (unlocked composer + typing indicator), and graceful End Chat confirmation + wrap-up card synced with the backend.

**Architecture:** Add a visitor-safe `POST /api/chat/live/:inquiryId/end` endpoint (accepting either guest HMAC `liveChatToken` or authenticated JWT) and ensure `InquiryService.endChatSession` broadcasts a `chat_closed` SSE event to both staff and clients. On the frontend, manage explicit widget session states (`idle` | `carousel` | `waiting` | `timeout` | `connected` | `ended` | `handoff_offline`) in `ChatWidget.jsx`, backed by focused UI sub-components (`ChatWaitingStatusCard.jsx` and `ChatEndedSummaryCard.jsx`) reusing `DESIGN.md` tokens and `shadcn/ui` primitives.

**Tech Stack:** React 19 · Tailwind CSS v4 · shadcn/ui · Express + TypeScript · Server-Sent Events (SSE) · Vitest

**Design Reference:** `DESIGN.md` (Teal `#0F766E`, Emerald `#10B981`, Amber `#F59E0B`, Slate `#F8FAFC`/`#E2E8F0`, Figtree typography, 8px spacing grid, `motion-safe` transitions)

## Global Constraints

- Strictly follow `DESIGN.md` semantic tokens and `shadcn/ui` components (`frontend/src/components/ui/`) — no arbitrary Tailwind values or unapproved hex colors.
- Run `npx eslint` on all touched/created frontend files and resolve any `design-guardrails/*` warnings.
- No database schema migrations required.
- Both guest visitors (with `liveChatToken`) and logged-in clients must be able to wait, connect, and end their live chat cleanly.
- After code changes, run `graphify update .`.

---

## File Structure

- **Backend (Live Chat End & `chat_closed` SSE Broadcast):**
  - Modify: `backend/src/services/inquiry.service.ts` — publish `chat_closed` SSE event in `endChatSession` (including `endedBy: { name, role }`, `endedAt`, and system message) so both Client and Staff portals transition to `Ended` in real time.
  - Modify: `backend/src/controllers/chatLive.controller.ts` — add `endLiveChat(req, res)` validating guest `liveChatToken` (or `req.user`) and calling `InquiryService.endChatSession`.
  - Modify: `backend/src/routes/chat.routes.ts` — mount `POST /live/:inquiryId/end`.
  - Test: `backend/tests/inquiry-live-comm.test.ts` — verify `endChatSession` publishes `chat_closed` to both staff and visitor SSE streams.

- **Frontend Services:**
  - Modify: `frontend/src/services/chatService.js` — add `endLiveChat(inquiryId, liveChatToken)` and listen for `chat_closed` (`onChatClosed`) on `subscribeLiveChat`.

- **Frontend Chat Widget UX Components:**
  - Create: `frontend/src/modules/Chat/ChatWaitingStatusCard.jsx` — compact 3-step waiting card (`Request Sent` → `Notifying [Agent]` with `0:00 / 1:00` countdown → `Connected`); at 60 seconds switches to the 1-minute timeout view with **Return to Online Agents**, **Send a General Inquiry**, and quiet **Keep waiting** actions.
  - Create: `frontend/src/modules/Chat/ChatEndedSummaryCard.jsx` — calm conversation wrap-up card showing *"Your chat transcript is saved in My Inquiries"* plus **Start a New Chat** and (when logged in) **View in My Inquiries** / **Book a Viewing** actions.
  - Modify: `frontend/src/modules/Chat/ChatLiveAgentCarousel.jsx` — accept `busyAgentIds = []` so an agent who timed out after 1 minute is shown as *"Busy"* when the user returns to agent selection.
  - Modify: `frontend/src/modules/Chat/ChatWidget.jsx` — wire explicit `liveSessionStatus` (`waiting` | `connected` | `ended`), lock composer while `waiting` or `ended`, unlock + auto-focus composer when staff connects (`chatSession.status === 'ongoing'`), show `TypingIndicatorBubble` on `onTyping`, add inline **End Chat** confirmation bar (`End Chat` / `Keep Chatting`), and render `ChatEndedSummaryCard` when ended by either side.
  - Test: `frontend/tests/ChatWidget.liveFlow.test.jsx` — verify waiting state + locked composer, 60-second timeout action buttons, transition to connected on SSE, and End Chat confirmation → backend call → wrap-up card.

---

### Task 1: Backend End Live Chat Endpoint & `chat_closed` SSE Event

**Files:**
- Modify: `backend/src/services/inquiry.service.ts` (`endChatSession`)
- Modify: `backend/src/controllers/chatLive.controller.ts`
- Modify: `backend/src/routes/chat.routes.ts:22-29`
- Test: `backend/tests/inquiry-live-comm.test.ts`

**Interfaces:**
- Produces: `POST /api/chat/live/:inquiryId/end` accepting `{ reason? }` with `x-live-chat-token` header (or JWT auth), returning `{ success: true, data: session }`.
- Produces: SSE event `chat_closed` with payload `{ inquiryId, agentId, sessionId, endedBy: { name, role }, endedAt, message }`.

- [ ] **Step 1: Write the failing backend test**

Add a test in `backend/tests/inquiry-live-comm.test.ts` verifying that `InquiryService.endChatSession` sets `chatSession.status = 'ended'`, appends a system message (`"Conversation ended by ..."`), and publishes `chat_closed` to both the assigned Agent/Broker stream and the matching Client visitor stream.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run tests/inquiry-live-comm.test.ts`
Expected: FAIL because `endChatSession` does not publish `chat_closed` yet.

- [ ] **Step 3: Implement `chat_closed` broadcast in `endChatSession` and add `POST /api/chat/live/:inquiryId/end`**

1. In `InquiryService.endChatSession`, append a system message (`"Conversation ended by ${actor.actorName}."`) and call `publishInquiryEvent('chat_closed', { inquiryId: item.id, agentId: item.agentId || item.agent_id || null, sessionId: session.id, endedBy: { name: actor.actorName, role: actor.actorRole }, endedAt: nowIso, message: systemMessage })`.
2. In `backend/src/controllers/chatLive.controller.ts`, add `endLiveChat` reusing the same visitor token / auth validation helper used by `postLiveMessage`, then calling `InquiryService.endChatSession`.
3. Mount `router.post('/live/:inquiryId/end', chatRateLimiter, endLiveChat)` in `backend/src/routes/chat.routes.ts`.

- [ ] **Step 4: Run backend tests to verify pass**

Run: `cd backend; npx vitest run tests/inquiry-live-comm.test.ts tests/controllers/inquiry.controller.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add backend/src/services/inquiry.service.ts backend/src/controllers/chatLive.controller.ts backend/src/routes/chat.routes.ts
git commit -m "feat(chat): add visitor-safe live chat end endpoint and broadcast chat_closed SSE event"
```

---

### Task 2: Frontend `chatService` End & `chat_closed` Listener + Waiting/Ended Cards

**Files:**
- Modify: `frontend/src/services/chatService.js`
- Create: `frontend/src/modules/Chat/ChatWaitingStatusCard.jsx`
- Create: `frontend/src/modules/Chat/ChatEndedSummaryCard.jsx`
- Modify: `frontend/src/modules/Chat/ChatLiveAgentCarousel.jsx`

**Interfaces:**
- Produces: `chatService.endLiveChat(inquiryId, liveChatToken)` calling `POST /chat/live/${inquiryId}/end`.
- Produces: `onChatClosed` callback on `chatService.subscribeLiveChat`.
- Produces:
  - `<ChatWaitingStatusCard agentName createdAt onReturnToAgents onSendGeneralInquiry onKeepWaiting />`
  - `<ChatEndedSummaryCard endedBy isLoggedIn inquiryId propertyId onStartNewChat />`
  - `busyAgentIds` prop on `<ChatLiveAgentCarousel />` dimming timed-out agents with a `"Busy"` badge.

- [ ] **Step 1: Add `endLiveChat` and `chat_closed` listener in `chatService.js`**

Update `subscribeLiveChat` to accept `onChatClosed` and register `es.addEventListener('chat_closed', ...)`. Add `endLiveChat(inquiryId, liveChatToken)` sending `x-live-chat-token` header when provided.

- [ ] **Step 2: Create `ChatWaitingStatusCard.jsx` and `ChatEndedSummaryCard.jsx`**

- `ChatWaitingStatusCard.jsx`: Tracks elapsed seconds (0 → 60s). Shows 3-step progression (`Request Sent` → `Notifying [Agent]` with `0:14 / 1:00` timer → `Connected`). At 60 seconds (unless user clicked *"Keep waiting"*), displays the calm 1-minute timeout panel with **Return to Online Agents** (primary/outline), **Send a General Inquiry** (primary Teal), and a subtle **Keep waiting** button.
- `ChatEndedSummaryCard.jsx`: Displays `"Conversation Ended"` with who ended it, reassurance that the transcript is saved in **My Inquiries**, and clear buttons: **Start a New Chat** and (when logged in + `inquiryId`) **View in My Inquiries**.

- [ ] **Step 3: Add `busyAgentIds` support to `ChatLiveAgentCarousel.jsx`**

Display a neutral `"Busy"` pill on agents present in `busyAgentIds` while still allowing the user to pick other online agents immediately.

- [ ] **Step 4: Lint new and updated files**

Run: `cd frontend; npx eslint src/services/chatService.js src/modules/Chat/ChatWaitingStatusCard.jsx src/modules/Chat/ChatEndedSummaryCard.jsx src/modules/Chat/ChatLiveAgentCarousel.jsx`
Expected: 0 errors, 0 new warnings.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/services/chatService.js frontend/src/modules/Chat/ChatWaitingStatusCard.jsx frontend/src/modules/Chat/ChatEndedSummaryCard.jsx frontend/src/modules/Chat/ChatLiveAgentCarousel.jsx
git commit -m "feat(chat): add 1-minute waiting timeout card, ended wrap-up card, and chat_closed service wiring"
```

---

### Task 3: Wire Full 5-Stage Flow into `ChatWidget.jsx`

**Files:**
- Modify: `frontend/src/modules/Chat/ChatWidget.jsx`
- Test: `frontend/tests/ChatWidget.liveFlow.test.jsx`

**Interfaces:**
- Consumes: `ChatWaitingStatusCard`, `ChatEndedSummaryCard`, `TypingIndicatorBubble`, `chatService.endLiveChat`, `onTyping`, `onChatClosed`.
- Produces:
  1. New live handoff starts in `liveSessionStatus = 'waiting'` with locked composer and `ChatWaitingStatusCard` visible.
  2. At 60s timeout: **Return to Online Agents** marks current agent in `busyAgentIds` and re-opens `ChatLiveAgentCarousel`; **Send a General Inquiry** switches cleanly to `ChatHandoffForm` keeping `attachedProperty`.
  3. On incoming staff message or `chatSession.status === 'ongoing'`: flips `liveSessionStatus = 'connected'`, unlocks + auto-focuses composer, and shows `Online in chat` in header + `TypingIndicatorBubble` when agent types.
  4. Clicking **End Chat** opens a compact inline confirmation (`End this live chat?` → **End Chat** / **Keep Chatting**). Confirming calls `chatService.endLiveChat`, flips `liveSessionStatus = 'ended'`, locks composer, and shows `ChatEndedSummaryCard` (also triggered automatically if staff ends the session via `chat_closed` SSE).

- [ ] **Step 1: Write the failing frontend test**

Create `frontend/tests/ChatWidget.liveFlow.test.jsx` covering:
1. Starting a live handoff puts the widget in `waiting` state with a locked message input and 3-step progress card.
2. Advancing fake timers by 60 seconds reveals **Return to Online Agents** and **Send a General Inquiry**.
3. Receiving a staff connect SSE event unlocks the composer and shows `Online in chat`.
4. Clicking **End Chat** shows confirmation, calls `chatService.endLiveChat`, and renders `ChatEndedSummaryCard`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/ChatWidget.liveFlow.test.jsx`
Expected: FAIL before `ChatWidget.jsx` is updated.

- [ ] **Step 3: Update `ChatWidget.jsx` to wire all 5 stages**

Wire `liveSessionStatus`, `busyAgentIds`, `confirmingEndChat`, `typingAgentName`, `composerInputRef`, `ChatWaitingStatusCard`, `TypingIndicatorBubble`, inline End Chat confirmation bar, and `ChatEndedSummaryCard`.

- [ ] **Step 4: Run full verification (Backend tests, ESLint, Frontend tests, Build, Graphify)**

Run:
```powershell
cd backend; npx vitest run tests/inquiry-live-comm.test.ts tests/controllers/inquiry.controller.test.ts
cd ../frontend; npx eslint src/modules/Chat/ChatWidget.jsx src/modules/Chat/ChatWaitingStatusCard.jsx src/modules/Chat/ChatEndedSummaryCard.jsx src/modules/Chat/ChatLiveAgentCarousel.jsx src/services/chatService.js
npx vitest run tests/ChatWidget.liveFlow.test.jsx tests/ClientInquiries.live.test.jsx
npm run build
cd ..; graphify update .
```
Expected: All tests PASS, 0 ESLint errors, production build succeeds, graphify updated.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/modules/Chat/ChatWidget.jsx
git commit -m "feat(chat): wire 5-stage live agent flow, 1-minute timeout actions, and end-session wrap-up in ChatWidget"
```
