# Agent Inquiry Right-Side Quick Action Control Panel Design

**Date:** 2026-12-03  
**Status:** Ready for Review  
**Scope:** Reusable right-side tabbed Quick Action Control Panel for the Agent Inquiry interface (both Split Inbox and Full Inquiry Detail), covering Property Listing Details, Property Search & Suggestions (up to 3 cards), Transactional Scheduling, and Auto-Fill / Auto-Generate Inquiry Form.

---

## 1. Goal & Problem Statement

Agents handling active client inquiries need to act quickly without jumping across multiple tabs or pages. Previously, the right-side pane in the Split Inbox only showed a static contact and property snapshot, and the Full Inquiry page had no right-side action panel at all.

This design introduces a unified, tabbed **Quick Action Control Panel** (`AgentInquiryQuickActionPanel`) on the right side of the agent's inquiry workspace—mounted in both `InquiryInboxSplitView` (Split Inbox) and `AgentInquiryDetail` (Full Inquiry page)—giving agents one-click access to:

1. **Property Listing Details**
2. **Property Search & Suggestions (up to 3 selectable cards, sent directly into chat + saved shortlist)**
3. **Schedule for Transactional Purpose (pre-filled `NewAppointmentModal` with Broker Approval Gate)**
4. **Auto-Fill & Auto-Generate Inquiry Form (chat-assisted quick form + official A4 `InquirySummaryModal`)**

---

## 2. Layout & Placement

### 2.1 Dual Placement (One Shared Component)
- **Split Inbox (`/agent/inquiries` via `InquiryInboxSplitView.jsx`):**
  - When `viewerRole === 'agent'`, Pane 3 (desktop collapsible right rail) and the mobile bottom `Drawer` render `AgentInquiryQuickActionPanel` instead of the basic static inspector.
  - Broker and Client views continue using the existing inspector untouched.
- **Full Inquiry Page (`/agent/inquiries/:id` via `AgentInquiryDetail.jsx`):**
  - Updates the main workspace body to a responsive 12-column grid (`grid-cols-1 xl:grid-cols-12 gap-6`):
    - Left/Main (`xl:col-span-8`): `InquiryPipelineActionBar` + existing Conversation / AI Summary & Tasks / Notes & Timeline tabs.
    - Right (`xl:col-span-4`): Sticky `AgentInquiryQuickActionPanel` so agents can inspect listing details, send property suggestions, schedule transactions, or auto-fill/generate the inquiry form right beside the conversation.

### 2.2 Panel Structure
- **Top Identity Strip:** Client avatar initials, client name, current `StatusBadge`, and inquiry reference code.
- **4-Tab Quick-Action Bar** (using `shadcn/ui` `Tabs` / `TabsList` / `TabsTrigger`):
  1. `Listing` — Property Listing Details & Client Contact
  2. `Suggest` — Property Search & Suggestions (displays live selection badge `N/3`)
  3. `Schedule` — Transactional Purpose Scheduler
  4. `Form` — Auto-Fill & Auto-Generate Inquiry Form

---

## 3. Tab-by-Tab Functional Specification

### 3.1 Tab 1: Listing (`QuickActionListingTab.jsx`)
- Resolves full listing metadata by matching `inquiry.property_id` against the loaded property catalog (falling back gracefully to fields already on `inquiry`).
- Displays:
  - Property thumbnail image (with clean fallback icon if missing)
  - Property title, price (tabular-nums), location, and listing status badge
  - Key specs strip: Bedrooms, Bathrooms, Floor/Lot Area, Property Type
  - Primary action: **View Full Listing** button linking to `/agent/properties/:property_id`
- Compact **Client Contact Card**: email, mobile number, and assigned consultant name.

### 3.2 Tab 2: Suggest (`QuickActionSuggestionsTab.jsx`)
- **Live Property Search:** Input field filtering the property catalog by title, location/city, property type, or price range (excluding the already-inquired property by default, or clearly tagging it if matched).
- **Selectable Property Cards (Max 3):**
  - Compact cards showing thumbnail, title, price, location, and selection checkbox/indicator.
  - Hard cap of **3 selected properties** (`MAX_SUGGESTIONS = 3`).
  - Live counter badge (`0/3`, `1/3`, `2/3`, `3/3 selected`). When 3 cards are selected, unselected cards are disabled with a clear `Max 3 properties selected` hint; deselecting any card immediately re-enables selection.
- **Send to Chat & Saved Shortlist:**
  - Clicking **Send Selected to Chat (`N`)** calls `onSendReply` with a clean intro message and `attachments` containing `suggested_properties` (array of up to 3 structured property objects: `{ id, title, price, location, image, propertyType, bedrooms, bathrooms, area }`).
  - Persists the sent/selected shortlist per `inquiry.id` in `localStorage` (`hsr_inquiry_suggestions_v1`) and displays a **Saved Shortlist** section at the top of the tab so the agent can see what was already recommended, remove items, or re-send.
- **Chat Card Rendering (`InquiryConversationPanel.jsx`):**
  - Messages containing `suggested_properties` (or property-card attachments) render a dedicated grid/stack of clickable property suggestion cards directly inside the message bubble, each showing thumbnail, title, price, location, and a link to `/agent/properties/:id` (or `/properties/:id` for clients).

### 3.3 Tab 3: Schedule (`QuickActionScheduleTab.jsx`)
- Reuses `INQUIRY_TYPE_OPTIONS`, `PIPELINE_STAGE_META`, `getInquiryPipelineState`, and `saveInquiryPipelineState` from `mockAppointmentScheduling.js`.
- **Transactional Purpose Selector:** 4 explicit options:
  1. `SITE_VISIT` — Request Site Visit
  2. `CONSULTATION` — Request Consultation
  3. `SITE_VISIT_CONSULTATION` — Site Visit & Consultation
  4. `DOCUMENTATION_RESERVATION` — Settle Documentation & Reservation
- **Live Pipeline Stage Display:** Shows current stage badge and any `broker_review_note` if a supervising broker returned the inquiry.
- **Broker Approval Gate Enforcement:**
  - For Types 1–3 (or when `pipeline_stage === 'BROKER_APPROVED'`): clicking **Open Scheduler** opens the existing `NewAppointmentModal` pre-filled with `client`, `property`, `agent`, and `inquiry_type`, landing directly on Step 2 (Date & Time).
  - For `DOCUMENTATION_RESERVATION` while `pipeline_stage === 'PENDING_BROKER_REVIEW'`: **Open Scheduler** is disabled and a clear amber notice explains *"Pending Broker Review — waiting for supervising broker approval before scheduling."*
  - Includes a one-click **Upgrade to Documentation & Reservation** action when currently on Types 1–3.
- When `NewAppointmentModal` confirms a booking, updates the inquiry's pipeline state to `SCHEDULED_PENDING_CLIENT`, links the appointment ID, and optionally posts a scheduling confirmation message into the chat.

### 3.4 Tab 4: Inquiry Form (`QuickActionInquiryFormTab.jsx`)
- **Auto-Fill from Chat (`inquiryAutoFillHelper.js`):**
  - Clicking **Auto-Fill from Chat** scans the inquiry record (`client_name`, `client_email`, `client_phone`, `property_title`, `property_location`, `property_price`, `inquiry_type`) and all chat messages to extract:
    - `budgetRange` (matches peso/million/k patterns like `₱5M`, `5.5 million`, `3,000,000`, or falls back to the target property's price)
    - `financingMode` (detects keywords for *Spot Cash*, *Deferred Cash*, *Bank Financing*, *Pag-IBIG Housing Loan*, *In-House Financing*)
    - `purchaseTimeline` (detects *Immediate (Within 30 days)*, *1–3 Months*, *3–6 Months*, *Just Browsing*)
    - `buyerClass` (*Direct Buyer*, *Representing a Buyer (SPA / Family)*, *Co-Broker / Referring Agent*)
    - `natureOfInquiry` (maps `inquiry_type` + chat keywords to the official A4 checkboxes)
    - `clientMessageSummary` (concise synthesis of the client's questions)
  - Displays a subtle feedback badge showing how many fields were auto-filled and which fields still need agent confirmation.
- **Editable Quick Form:**
  - Compact `shadcn/ui` inputs/selects inside the panel so the agent can review or adjust any auto-filled field. Drafts auto-save per `inquiry.id` in `localStorage` (`hsr_inquiry_form_draft_v1`).
- **Auto-Generate Official A4 Form:**
  - Clicking **Auto-Generate A4 Form** opens `InquirySummaryModal` with a new optional `formOverrides` prop so all auto-filled and edited values render directly inside the official printable/PDF **Property Inquiry Form & Acknowledgment Slip**.
  - Clicking **Send Summary to Chat** posts a structured summary of the inquiry form into the conversation so the client has a written record.

---

## 4. Component & File Map

| File | Action | Responsibility |
| :--- | :--- | :--- |
| `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx` | Create | Right-side container with client strip + 4-tab switcher |
| `frontend/src/components/inquiries/QuickActionListingTab.jsx` | Create | Property listing snapshot + client contact card |
| `frontend/src/components/inquiries/QuickActionSuggestionsTab.jsx` | Create | Live property search, max-3 card picker, saved shortlist, send to chat |
| `frontend/src/components/inquiries/QuickActionScheduleTab.jsx` | Create | Transactional purpose picker, Broker Gate lock, pre-filled `NewAppointmentModal` |
| `frontend/src/components/inquiries/QuickActionInquiryFormTab.jsx` | Create | Auto-fill from chat, editable quick form, A4 `InquirySummaryModal` trigger, send summary |
| `frontend/src/components/inquiries/inquiryAutoFillHelper.js` | Create | Pure helper extracting inquiry form fields from inquiry + chat messages + localStorage helpers |
| `frontend/src/components/appointments/InquirySummaryModal.jsx` | Edit | Accept optional `formOverrides` prop to populate the A4 form with agent auto-filled values |
| `frontend/src/components/inquiries/InquiryConversationPanel.jsx` | Edit | Render `suggested_properties` property cards inside chat message bubbles |
| `frontend/src/components/inquiries/InquiryInboxSplitView.jsx` | Edit | Render `AgentInquiryQuickActionPanel` in Pane 3 and mobile drawer when `viewerRole === 'agent'` |
| `frontend/src/pages/portals/agent/AgentInquiryDetail.jsx` | Edit | Add right-side column hosting `AgentInquiryQuickActionPanel` wired to inquiry state and `handleSendReply` |
| `frontend/src/pages/portals/agent/AgentInquiries.jsx` | Edit | Pass property suggestions / pipeline update callback cleanly to Split Inbox |

---

## 5. Edge Cases & Error Handling

1. **Max 3 Suggestions Enforced:** Selection state checks `selectedIds.length >= 3` before adding; UI disables unselected cards and shows `3/3 max selected`.
2. **Offline / Empty Property API Fallback:** If `propertyService.getProperties()` fails or returns empty, gracefully fall back to `mockProperties` so search and listing details always work.
3. **Switching Active Inquiries in Split Inbox:** Changing `inquiry.id` resets local search queries and hydrates the newly selected inquiry's saved shortlist, pipeline state, and form draft.
4. **Partial Auto-Fill:** When chat messages lack budget, financing, or timeline clues, Auto-Fill populates all known client/property metadata without overwriting already-edited agent inputs unless explicitly re-run, and highlights unconfirmed fields.
5. **Broker Gate Synchronization:** Pipeline state updates saved from `QuickActionScheduleTab` notify parent components so `InquiryPipelineActionBar` and the right panel stay in sync.

---

## 6. Verification Plan

- **Design System & Lint:** Run `npm run lint` in `frontend/` — 0 errors, 0 `design-guardrails/*` warnings; strictly adhere to `DESIGN.md` tokens and `shadcn/ui` primitives.
- **Unit & Integration Tests (Vitest + React Testing Library):**
  - `inquiryAutoFillHelper.test.js`: extracts budget, financing mode, timeline, and nature of inquiry from sample client messages; handles empty messages safely.
  - `AgentInquiryQuickActionPanel.test.jsx`:
    - Switches across all 4 tabs (`Listing`, `Suggest`, `Schedule`, `Form`).
    - Enforces the 3-card maximum in `Suggest` and sends selected property cards into chat via `onSendReply`.
    - Enforces Broker Approval Gate lock on `DOCUMENTATION_RESERVATION` and opens pre-filled `NewAppointmentModal` for allowed types.
    - Runs **Auto-Fill from Chat**, updates editable fields, and opens `InquirySummaryModal` with `formOverrides`.
- **Production Build:** `npm run build` in `frontend/` succeeds cleanly.
