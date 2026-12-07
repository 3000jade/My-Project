# Full-Stack Inquiry Integration & Multi-Line Chat Bubbles Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix multi-line chat bubble rendering across all conversations AND complete full-stack backend/frontend integration for `/agent/inquiries` and `/client/inquiries` with zero validation or persistence bugs.

**Architecture:**
1. **Chat Bubbles (`frontend/src/components/ui/bubble.jsx`):** Add `whitespace-pre-wrap` to `BubbleContent` so `\n` line breaks render as separate lines across every conversation (agent, client, broker, sales admin).
2. **Backend Validation & Persistence (`backend/src/schemas/inquiry.schema.ts`, `backend/src/services/inquiry.service.ts`):**
   - Allow both file attachments (`{ id, name, size, type, url, mimeType?, sizeBytes? }`) AND `property_card` attachments (`{ type: 'property_card', id, title, price, location, image, propertyType, status }`) in `postInquiryMessageSchema` so sending suggested property cards or chat attachments never fails with HTTP 400.
   - Extend `updateInquirySchema` and `InquiryService.updateInquiry` to accept `'reserved'` status plus `client_name`, `client_email`, `client_phone`, `property_id`, `property_title`, `preferred_date`, and `message`, persisting them to Supabase `inquiries`.
   - Extend `upsertReservationKycSchema` with optional `verifiedIdFileName`, `verifiedIdMimeType`, `verifiedIdDataUrl` so Verified ID uploads aren't stripped by Zod validation.
3. **Frontend Service & Modal Persistence (`frontend/src/services/inquiryService.js`, `frontend/src/components/inquiries/AgentInquiryFormModal.jsx`, `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`):**
   - Include `'RESERVED'` in `normalizeInquiry` status allowlist and preserve `preferred_date`, `preferred_time`, and `message`.
   - In `AgentInquiryFormModal.jsx`, call `inquiryService.updateInquiry(...)` when saving General Client Details, Schedule Inquiry (setting `status: 'scheduled'` + `preferred_date` when a date is set), and Reservation Inquiry (setting `status: 'reserved'` / persisting client & property updates).
   - In `QuickActionScheduleTab.jsx`, persist `preferred_date` / `status: 'scheduled'` via `inquiryService.updateInquiry(...)` when submitting an appointment for Broker review.

**Tech Stack:** TypeScript/Express/Zod/Supabase (`backend`), React 19/Tailwind v4 (`frontend`), ESLint, Vite.

---

### Task 1: Preserve Line Breaks Across All Chat Bubbles (`bubble.jsx`)

**Files:**
- Modify: `frontend/src/components/ui/bubble.jsx`

- [ ] **Step 1: Add `whitespace-pre-wrap` to `BubbleContent` className**
  - Ensures all multi-line messages (client messages, inquiry form summaries, schedule summaries) render on separate lines instead of collapsing into one line across every conversation view.

---

### Task 2: Fix Backend Schemas & `InquiryService.updateInquiry` (`backend/src/schemas/inquiry.schema.ts`, `backend/src/services/inquiry.service.ts`)

**Files:**
- Modify: `backend/src/schemas/inquiry.schema.ts`
- Modify: `backend/src/services/inquiry.service.ts`

- [ ] **Step 1: Fix `postInquiryMessageSchema` attachments validation**
  - Support both `property_card` attachments and flexible file/image attachments (`id?`, `name?`, `type?`, `size?`, `mimeType?`, `sizeBytes?`, `url?`, `title?`, `price?`, `location?`, `image?`, `propertyType?`, `status?`) while keeping `sizeBytes` max 10MB when provided.
- [ ] **Step 2: Extend `updateInquirySchema` and `upsertReservationKycSchema`**
  - Add `'reserved'` to `updateInquirySchema` status enum, plus optional `client_name`, `client_email`, `client_phone`, `property_id`, `property_title`, `preferred_date`.
  - Add optional `verifiedIdFileName`, `verifiedIdMimeType`, `verifiedIdDataUrl` to `upsertReservationKycSchema`.
- [ ] **Step 3: Persist updated client/property/schedule fields in `InquiryService.updateInquiry`**
  - Update in-memory item AND Supabase `inquiries` payload for `client_name`, `client_email`, `client_phone`, `property_id`, `property_title`, `message`, `preferred_date` (when present) and preserve `'reserved'` status cleanly.

---

### Task 3: Wire Frontend Full-Stack Persistence (`inquiryService.js`, `AgentInquiryFormModal.jsx`, `QuickActionScheduleTab.jsx`)

**Files:**
- Modify: `frontend/src/services/inquiryService.js`
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx`
- Modify: `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`

- [ ] **Step 1: Update `normalizeInquiry` in `inquiryService.js`**
  - Add `'RESERVED'` to `normalizedStatus` allowlist.
  - Preserve `preferred_date`, `preferred_time`, and `message` on the normalized inquiry object.
- [ ] **Step 2: Persist form updates to backend in `AgentInquiryFormModal.jsx`**
  - In `persistForm`:
    - `general`: call `inquiryService.updateInquiry(inquiry.id, { client_name, client_email, client_phone, property_id, property_title, message })`.
    - `schedule`: call `inquiryService.updateInquiry(inquiry.id, { client_name, client_email, client_phone, property_id, property_title, ...(scheduleDate ? { status: 'scheduled', preferred_date: scheduleDate } : {}) })`.
    - `reservation`: call `inquiryService.updateInquiry(inquiry.id, { client_name, property_id, property_title, status: 'reserved' })`.
- [ ] **Step 3: Persist schedule submission in `QuickActionScheduleTab.jsx`**
  - Call `inquiryService.updateInquiry(inquiry.id, { status: 'scheduled', preferred_date: savedDraft.scheduleDate })` when submitting an appointment for Broker review.

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run backend TypeScript check (`npx tsc --noEmit` in `backend/`)** — confirm zero new errors (only the 3 known pre-existing errors in `agent.controller.ts` / `property.service.ts`).
- [ ] **Step 2: Run frontend ESLint on all modified frontend files** — confirm `0` errors and `0` new warnings.
- [ ] **Step 3: Run frontend production build (`npm run build` in `frontend/`)** — confirm clean build.
- [ ] **Step 4: Update graphify knowledge graph (`graphify update .`)**
