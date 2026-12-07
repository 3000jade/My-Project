# Client Inquiries: Complete Forms, Full-Stack Audit Trail & Collapsible Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ensure all 3 client inquiry forms in chat match the agent's fields with full validation, server persistence, and read-only detail viewing; connect the client's right-hand Audit Trail & Scheduling panel to real backend timeline and appointment records; and make that right-hand panel collapsible via a toggle button on the right edge of the client chat header.

**Architecture:** We extend the backend inquiry message and timeline endpoints so form sends/submissions automatically persist updated client details and record audit events, allow owning clients to save Stage 3 Reservation KYC, and return linked appointments alongside the participant timeline. On the frontend, we pass `attachments` end-to-end in `ClientInquiries` and `clientUserService`, complete `ClientInquiryFormModal` (including read-only view mode), fetch live server timeline + appointments in `InquiryInboxSplitView`, and add the right-aligned collapse/expand button to the client header in `InquiryConversationPanel`.

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui (`Button`, `Badge`, `Dialog`, `Avatar`, `Calendar`, `NativeSelect`, `Input`, `Textarea`), Lucide React, Express + TypeScript, Zod, Supabase.

## Global Constraints
- Strictly follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"`, `min-h-11` touch targets, loading spinner `motion-safe:animate-spin` during async actions, at most one solid primary CTA per modal/footer, `aria-label` on icon-only buttons).
- Use `shadcn/ui` components from `@/components/ui/*` first; zero arbitrary Tailwind values.
- Keep `npm run lint` (`design-guardrails/*`) and `npm run build` in `frontend/`, plus `npx tsc --noEmit` on modified files in `backend/`, clean.
- Run `graphify update .` after code edits.

---

### Task 1: Backend Full-Stack Form Persistence, Client KYC Access & Enriched Timeline

**Files:**
- Modify: `backend/src/routes/inquiry.routes.ts:173-179`
- Modify: `backend/src/services/inquiry.service.ts:1304-1425` (and `upsertReservationKyc` ownership check)
- Modify: `backend/src/services/audit.service.ts:159-214`
- Modify: `backend/src/controllers/inquiry.controller.ts:811-830`

**Interfaces:**
- Consumes: `AuditService.recordEvent`, `AuditService.getInquiryActivityTimeline`, `AppointmentService.listAppointments`, `InquiryService.assertInquiryAccess`
- Produces:
  - `PUT /api/inquiries/:id/reservation-kyc` accessible to `['client', 'agent', 'broker']` (owning client verified)
  - `POST /api/inquiries/:id/messages` persists `inquiry_form_submission` fields (`name`, `email`, `phone`, `preferredDate`, `message`, `status`) and logs `inquiry.form_sent` / `inquiry.form_submitted` audit events
  - `GET /api/inquiries/:id/timeline` returns `{ events: ActivityTimelineItem[], appointments: AppointmentItemDTO[] }`

- [ ] **Step 1: Allow `'client'` role on `PUT /:id/reservation-kyc` in `backend/src/routes/inquiry.routes.ts`**

Update line 176 so `'client'` can submit their own reservation KYC form:

```ts
router.put(
  '/:id/reservation-kyc',
  requireAuth,
  requireRole(['client', 'agent', 'broker'], strictRole),
  validateBody(upsertReservationKycSchema),
  InquiryController.upsertReservationKyc
);
```

- [ ] **Step 2: Verify client ownership in `InquiryService.upsertReservationKyc` and persist form submissions + audit events in `InquiryService.addMessage` (`backend/src/services/inquiry.service.ts`)**

In `InquiryService.upsertReservationKyc`, verify `actor.role === 'client'` matches `this.assertInquiryAccess(item, 'client', actor.id)` before saving.

In `InquiryService.addMessage` (right after `item.messages.push(newMsg)`):
- Inspect `messageData.attachments` for `type === 'inquiry_form'` and call `AuditService.recordEvent` with `eventType: 'inquiry.form_sent'`, `newValues: { formType, formTitle }`.
- Inspect `messageData.attachments` for `type === 'inquiry_form_submission'`:
  - Persist `formData.fullName` -> `item.name`, `formData.email` -> `item.email`, `formData.mobile` -> `item.phone`, `formData.scheduleDate` -> `item.preferredDate`, `formData.clientMessage || formData.scheduleNotes` -> `item.message`, and if `formType === 'reservation'` set `item.status = 'reserved'`.
  - Sync updated fields to Supabase `inquiries` table (wrapped in `try/catch` with `logger.warn` fallback).
  - Call `AuditService.recordEvent` with `eventType: 'inquiry.form_submitted'`, `newValues: { formType, formStatus }`.

- [ ] **Step 3: Add friendly event labels in `AuditService.getInquiryActivityTimeline` (`backend/src/services/audit.service.ts`)**

Add mappings for:
- `inquiry.form_sent` -> `'Inquiry Form Sent'`
- `inquiry.form_submitted` -> `'Inquiry Form Submitted'`
- `inquiry.reservation_kyc_submitted` -> `'Reservation KYC Submitted'`
- `inquiry.reservation_kyc_reviewed` -> `'Reservation Reviewed'`
- `inquiry.closed` -> `'Inquiry Closed'`

- [ ] **Step 4: Return linked appointments alongside timeline events in `InquiryController.getTimeline` (`backend/src/controllers/inquiry.controller.ts`)**

In `InquiryController.getTimeline`:
- Look up the inquiry and verify access for clients.
- Fetch `timeline = await AuditService.getInquiryActivityTimeline(id, role)`.
- Fetch `allAppointments = await AppointmentService.listAppointments()` and filter to `a.inquiry_id === id`.
- Return `{ events: timeline, appointments: linkedAppointments }` in `data`.

- [ ] **Step 5: Verify backend TypeScript compilation**

Run: `cd backend; npx tsc --noEmit`
Expected: `0` errors in `inquiry.routes.ts`, `inquiry.service.ts`, `audit.service.ts`, and `inquiry.controller.ts`.

---

### Task 2: Wire Client Attachments & Server Timeline/Appointments in Frontend Services

**Files:**
- Modify: `frontend/src/services/clientUserService.js:213-258`
- Modify: `frontend/src/services/inquiryService.js:240-255`
- Modify: `frontend/src/pages/portals/client/ClientInquiries.jsx:35-69`

**Interfaces:**
- Consumes: `inquiryService.addMessage(id, content, requestId, attachments)`, `GET /api/inquiries/:id/timeline`
- Produces:
  - `clientUserService.addInquiryMessage(inquiryId, messageText, attachments = [])`
  - `inquiryService.getTimeline(inquiryId)` returning `{ events: Array, appointments: Array }`

- [ ] **Step 1: Pass `attachments` through `clientUserService.addInquiryMessage`**

Update `addInquiryMessage(inquiryId, messageText, attachments = [])` in `frontend/src/services/clientUserService.js` to pass `attachments` into `inquiryService.addMessage(inquiryId, messageText, requestId, attachments)` and preserve `attachments` on the local fallback message.

- [ ] **Step 2: Pass `attachments` in `ClientInquiries.jsx` `handleSendReply`**

Update line 48 of `frontend/src/pages/portals/client/ClientInquiries.jsx`:
```js
await clientUserService.addInquiryMessage(inquiryId, text, attachments);
```
And when `attachments` contains an `inquiry_form_submission`, merge updated `client_name`, `client_email`, `client_phone`, `preferred_date`, `preferred_time`, and `status` (`RESERVED` if reservation) into the local inquiry state immediately so the UI reflects changes without a reload.

- [ ] **Step 3: Normalize `{ events, appointments }` in `inquiryService.getTimeline`**

Update `inquiryService.getTimeline(inquiryId)` in `frontend/src/services/inquiryService.js` so it returns `{ events, appointments }` whether the backend responds with `{ events, appointments }` or a plain array.

---

### Task 3: Complete Client Inquiry Form Modal (Match Agent Fields, Strict Validation, Read-Only View Mode)

**Files:**
- Modify: `frontend/src/components/inquiries/ClientInquiryFormModal.jsx`
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx:648-671`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:253-286` and `791-897`

**Interfaces:**
- Consumes: `Stage3ReservationKycForm`, `inquiryService.saveReservationKyc`, `submitClientInquiryRecord`, `Avatar`, `Badge`, `Calendar`
- Produces:
  - `ClientInquiryFormModal` with `readOnly` prop (when viewing an already-submitted form)
  - Complete `formData` carried in `inquiry_form` (including `buyerClass`, `propertyTitle`, `propertyPrice`, `propertyLocation`) and returned in `inquiry_form_submission`

- [ ] **Step 1: Include complete context fields when Agent sends an `inquiry_form` (`AgentInquiryFormModal.jsx`)**

In `handleSendToClient`, add `buyerClass: formState.buyerClass`, `propertyId: formState.propertyId`, `propertyTitle: property?.title || inquiry?.property_title || ''`, `propertyPrice: property?.price || inquiry?.property_price || ''`, and `propertyLocation: property?.location || ''` to `formAttachment.formData`.

- [ ] **Step 2: Complete `ClientInquiryFormModal.jsx` to match all 3 agent forms + validation + read-only view**

Update `ClientInquiryFormModal.jsx`:
1. Add read-only **Assigned Agent** header strip (avatar, name, phone, email, PRC #) and **Target Property** summary strip (when linked) at the top of all 3 forms.
2. Add **Buyer Classification** (`Direct Buyer`, `Representing a Buyer (SPA or Family)`, `Co-Broker or Referring Agent`) to the **General Client Detail** form.
3. Enforce complete validation before submitting:
   - **General:** require `fullName`, `email`, and `mobile`.
   - **Schedule:** require `fullName`, `viewingMode`, `scheduleDate`, and `scheduleTime`.
   - **Reservation:** require all existing KYC fields (`legalFirstName`, `legalLastName`, `dateOfBirth`, `placeOfBirth`, `spouseFullName` if Married, `tin`, `govIdNumber1`, `permanentAddress`) **plus** `verifiedIdFileName` (or `verifiedIdDataUrl`) so a Verified ID is always attached.
4. Support `readOnly = false` prop: disable all inputs/controls, hide the primary submit button, and show a clean `Close` button so clients can inspect their submitted details anytime.
5. Pass the full `formData` object in `onSubmitForm` so `inquiry_form_submission` preserves every submitted field.

- [ ] **Step 3: Allow viewing submitted form details from the chat card (`InquiryConversationPanel.jsx`)**

Update `submittedFormById` (storing both `formStatus` and submitted `formData`) in `InquiryConversationPanel.jsx`. On each `inquiry_form` card:
- Keep the clear status badge (`Action Required` / `Filling Form...` / `Submitted` / `Pending Review`).
- When completed (`submitted` or `pending_review`), render an enabled `outline` button (`View Submitted Details`) that opens `ClientInquiryFormModal` in `readOnly` mode populated with the submitted `formData`, instead of a dead disabled button.

---

### Task 4: Full-Stack Audit Trail & Collapsible Right Panel with Right-Aligned Header Toggle

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:350-456` and `780-797`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:368-450`

**Interfaces:**
- Consumes: `inquiryService.getTimeline(inquiryId)`, `inspectorOpen`, `onToggleInspector`
- Produces:
  - Live server-backed Audit Trail & Scheduling panel in `InquiryInboxSplitView` (defaults to `inspectorOpen = true` on desktop)
  - Right-aligned collapse/expand toggle button (`Hide Trail` / `Audit Trail` with `PanelRightClose` / `PanelRightOpen` icon) in `InquiryConversationPanel` for `viewerRole === 'client'`

- [ ] **Step 1: Fetch real server timeline & appointments in `InquiryInboxSplitView.jsx` for clients**

When `viewerRole === 'client'` and `selectedInquiry?.id` changes (or when `selectedInquiry.messages.length` / `selectedInquiry.status` changes):
- Call `inquiryService.getTimeline(selectedInquiry.id)` and store `{ events, appointments, loading }` in state.
- Render server `events` in the **Transaction Audit Trail** card (falling back cleanly to `buildClientAuditTrail(inq)` only if the server returns zero events for a legacy local inquiry).
- Render live `appointments` (date, time, viewing format/type, and broker approval status badge such as `Pending Broker Review`, `Confirmed`, `Completed`, `Cancelled`) in the **Scheduling** card, falling back to `inq.preferred_date` when no appointment record exists yet.

- [ ] **Step 2: Place the collapsible toggle button on the right of the client chat header (`InquiryConversationPanel.jsx`)**

In `InquiryConversationPanel.jsx` inside `data-testid="client-agent-info-banner"` (lines 368-449):
- Keep the clickable Agent Profile on the left (`flex-1 min-w-0`).
- On the right (`shrink-0 flex items-center gap-2`), render the collapse/expand button whenever `onToggleInspector` is provided:
  ```jsx
  {onToggleInspector && (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onToggleInspector}
      aria-label={inspectorOpen ? 'Hide audit trail' : 'Show audit trail'}
      className="min-h-11 px-3 gap-1.5 shrink-0"
    >
      {inspectorOpen ? (
        <PanelRightClose className="size-4" aria-hidden="true" />
      ) : (
        <PanelRightOpen className="size-4" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">
        {inspectorOpen ? 'Hide Trail' : 'Audit Trail'}
      </span>
    </Button>
  )}
  ```
- Also render this right-aligned button even when no agent is assigned yet (`!hasAssignedAgent`), so the client can always collapse/expand the Audit Trail panel.

---

### Task 5: Full Verification & Knowledge Graph Update

**Files:**
- Verify all modified files in `backend/` and `frontend/`

- [ ] **Step 1: Run backend TypeScript check**

Run: `cd backend; npx tsc --noEmit`
Expected: Zero errors in modified backend files.

- [ ] **Step 2: Run frontend ESLint on modified files**

Run: `cd frontend; npx eslint src/components/inquiries/ClientInquiryFormModal.jsx src/components/inquiries/AgentInquiryFormModal.jsx src/components/inquiries/InquiryConversationPanel.jsx src/components/inquiries/InquiryInboxSplitView.jsx src/pages/portals/client/ClientInquiries.jsx src/services/clientUserService.js src/services/inquiryService.js`
Expected: `0` errors, `0` new warnings.

- [ ] **Step 3: Run frontend production build**

Run: `cd frontend; npm run build`
Expected: Clean production build with exit code `0`.

- [ ] **Step 4: Update project knowledge graph**

Run: `graphify update .`
Expected: Completes cleanly with exit code `0`.
