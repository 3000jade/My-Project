# Agent & Client Inquiries: Top-Sorted New Chats, New Chat Toast, Teal Quick Action & Interactive Client Form Modal Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver 4 upgrades across `/agent/inquiries` and `/client/inquiries`:
1. Sort the Conversations list so every new chat or newly messaged thread begins at the top (`InquiryInboxSplitView.jsx` + `AgentInquiries.jsx`).
2. Show a **New Client Chat** toast notification when a new inquiry or incoming client message arrives (`AgentInquiries.jsx`).
3. Style the **Quick Action** `<SelectTrigger>` button in solid Spruce Teal (`bg-primary text-white border-primary`) in `AgentInquiryQuickActionPanel.jsx`.
4. Turn sent inquiry forms into an interactive **Form Card** in chat that opens a **Client Inquiry Form Modal** (`ClientInquiryFormModal.jsx`) for the client to fill and submit, with clear status states: **`Open & Fill Form`** → **`Filling Form...`** → **`Submitted`** (for General Client Detail) or **`Pending Review`** (for Schedule or Reservation Inquiry).

**Architecture:**
- Backend: Allow `inquiry_form` / `inquiry_form_submission` attachment metadata in `postInquiryMessageSchema` (`backend/src/schemas/inquiry.schema.ts`).
- Frontend:
  - Create `ClientInquiryFormModal.jsx` (reusing `Stage3ReservationKycForm` and `Calendar` for Reservation & Schedule).
  - Update `AgentInquiryFormModal.jsx` to attach `{ type: 'inquiry_form', id, formType, formTitle, formData }` when sending a form to the client.
  - Update `InquiryConversationPanel.jsx` to render interactive `inquiry_form` cards with status badges (`Sent to Client` / `Open & Fill Form`, `Filling Form...`, `Submitted`, `Pending Review`) and mount `<ClientInquiryFormModal>`.
  - Update `InquiryInboxSplitView.jsx`, `AgentInquiries.jsx`, and `AgentInquiryQuickActionPanel.jsx` for top sorting, new-chat toast, and solid Spruce Teal trigger.

**Tech Stack:** TypeScript/Zod (`backend`), React 19, Tailwind CSS v4, `shadcn/ui`, `lucide-react`, `sonner` / `useToast`, ESLint (`design-guardrails/*`).

---

### Task 1: Allow `inquiry_form` Attachments in Backend Schema

**Files:**
- Modify: `backend/src/schemas/inquiry.schema.ts`

- [ ] **Step 1: Extend `postInquiryMessageSchema` attachment object**
  - Add optional `formId`, `formType`, `formTitle`, `formStatus`, `formData` (`z.record(z.string(), z.any()).optional()`) so interactive form cards and form submission receipts validate cleanly on `POST /api/inquiries/:id/messages`.

---

### Task 2: Sort New Chats to Top & Add New Chat Toast (`InquiryInboxSplitView.jsx` & `AgentInquiries.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`
- Modify: `frontend/src/pages/portals/agent/AgentInquiries.jsx`

- [ ] **Step 1: Sort `prioritizedItems` in `InquiryInboxSplitView.jsx` by latest activity descending**
  - Compute each item's latest timestamp from its newest message (`messages[messages.length - 1]?.timestamp || created_at`) or `updated_at || created_at`, and sort descending so every new or active chat starts at the top.
- [ ] **Step 2: Prepend new inquiries & show a toast in `AgentInquiries.jsx`**
  - In `handleInquiryAssigned`, prepend the new inquiry to the top and trigger `toast({ title: 'New Client Chat', description: ... })`.
  - In `handleIncomingMessage`, when a client message arrives (`msg.sender === 'client'`), update `updated_at`, move the inquiry to the top of the list, and show a `New Client Message` toast.

---

### Task 3: Style Quick Action Dropdown in Solid Spruce Teal (`AgentInquiryQuickActionPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`

- [ ] **Step 1: Update `<SelectTrigger>` and `<ActiveActionIcon>` styling**
  - Apply `bg-primary text-white border-primary hover:bg-primary/90 [&_svg]:text-white` on `<SelectTrigger>` and `text-white` on `<ActiveActionIcon>`.

---

### Task 4: Create `ClientInquiryFormModal.jsx` & Wire Interactive Form Cards (`AgentInquiryFormModal.jsx` & `InquiryConversationPanel.jsx`)

**Files:**
- Create: `frontend/src/components/inquiries/ClientInquiryFormModal.jsx`
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Create `ClientInquiryFormModal.jsx`**
  - Supports `formType`: `'general' | 'schedule' | 'reservation'`.
  - Pre-fills from the agent's `formData` and lets the client fill/update fields (General Details, Schedule Calendar + Start/End Time, or Reservation `Stage3ReservationKycForm` with Verified ID upload).
  - On submit: saves KYC (if reservation), calls `onSubmitForm(formData, summaryText, nextStatus)` where `nextStatus` is `'submitted'` for `'general'` and `'pending_review'` for `'schedule'` / `'reservation'`.
  - Enforces `DESIGN.md` Section 5.6 (single solid primary CTA `Submit Form`, loading spinner, disabled while submitting, `min-h-11`).
- [ ] **Step 2: Attach `inquiry_form` card when Agent clicks "Send to Client" (`AgentInquiryFormModal.jsx`)**
  - Pass `[formAttachment]` as the second argument to `onSendReply(summary, [formAttachment])` with `type: 'inquiry_form'`, unique `formId`, `formType`, `formTitle`, `formStatus: 'sent'`, and `formData`.
- [ ] **Step 3: Render interactive Form Cards with live statuses in `InquiryConversationPanel.jsx`**
  - Filter `inquiry_form` attachments separately from regular file attachments.
  - Determine live status per `formId` from `activeClientForm?.formId === formId` (`'filling'`) or any `inquiry_form_submission` attachment in `messages` (`'submitted'` or `'pending_review'`), defaulting to `'sent'`.
  - For clients: render **Open & Fill Form** button (opens `<ClientInquiryFormModal>`), **Filling Form...** while open, or disabled **Submitted** / **Pending Review** button once submitted.
  - For agents: render status badge (**Sent to Client**, **Filling Form...**, **Submitted**, or **Pending Review**).

---

### Task 5: Verification & Knowledge Graph Update

- [ ] **Step 1: Run backend TypeScript check (`npx tsc --noEmit` in `backend/`)**
- [ ] **Step 2: Run frontend ESLint on all created & modified frontend files**
- [ ] **Step 3: Run frontend production build (`npm run build` in `frontend/`)**
- [ ] **Step 4: Update graphify knowledge graph (`graphify update .`)**
