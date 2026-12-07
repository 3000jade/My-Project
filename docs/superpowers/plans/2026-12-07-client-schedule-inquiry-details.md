# Client Inquiries: Complete Scheduling Inquiry Details (Card & Modal) Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Display a clean scheduling details summary directly on the Schedule Inquiry Form chat card (property, purpose, viewing format, date, time, notes) and add the missing fields (Email, Mobile Number, Buyer Classification, Transactional Purpose) to `ClientInquiryFormModal.jsx` so the client Schedule Inquiry Form matches the agent's version completely.

**Architecture:** We include `inquiryType` in the `formData` sent by `AgentInquiryFormModal.jsx`, add Email, Mobile, Buyer Classification, and Transactional Purpose (`INQUIRY_TYPE_OPTIONS`) to the `schedule` view of `ClientInquiryFormModal.jsx` (and its summary text), and render a compact key-value scheduling summary grid inside the `inquiry_form` card in `InquiryConversationPanel.jsx` (showing submitted values once completed, or agent-provided values while pending).

**Tech Stack:** React 19, Tailwind CSS v4, shadcn/ui (`Input`, `Label`, `NativeSelect`, `PhoneNumberInput`, `Badge`, `Button`), Lucide React.

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards.
- Zero arbitrary Tailwind values; keep `npx eslint` (`design-guardrails/*`) and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Pass `inquiryType` in Agent Form Attachment (`AgentInquiryFormModal.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx:655-680`

- [ ] **Step 1: Add `inquiryType: formState.inquiryType` to `formAttachment.formData` in `handleSendToClient`**

---

### Task 2: Add Missing Schedule Fields to `ClientInquiryFormModal.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/ClientInquiryFormModal.jsx`

- [ ] **Step 1: Import `INQUIRY_TYPE_OPTIONS` and `getInquiryTypeMeta` from `@/utils/appointmentHelpers`**
- [ ] **Step 2: Add `inquiryType` to `formState` initialization and `useEffect` sync**
- [ ] **Step 3: Add `Buyer Classification`, `Email Address`, `Mobile Number`, and `Transactional Purpose` fields to the `formType === 'schedule'` section (respecting `disabled={isReadOnly}`)**
- [ ] **Step 4: Include `Email`, `Mobile`, and `Purpose` in `buildClientSummary` for `formType === 'schedule'`**

---

### Task 3: Render Scheduling Details Summary on the Chat Form Card (`InquiryConversationPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:935-990`

- [ ] **Step 1: Merge `formAtt.formData` with `submittedInfo?.formData` (when submitted) to compute `cardDetails`**
- [ ] **Step 2: For `formAtt.formType === 'schedule'`, render a clean rounded summary block inside the form card showing:**
  - Target Property (when linked)
  - Purpose (`getInquiryTypeMeta(cardDetails.inquiryType)?.label` when set)
  - Viewing Format (`cardDetails.viewingMode`)
  - Preferred Date (`cardDetails.scheduleDate || 'To be selected'`)
  - Preferred Time (`cardDetails.scheduleTime` + optional `cardDetails.scheduleEndTime`, or `'To be selected'`)
  - Notes (when provided, clamped to 2 lines)

---

### Task 4: Verify Lint, Build & Knowledge Graph

- [ ] **Step 1: Run `npx eslint` on all 3 modified files**
- [ ] **Step 2: Run `cd frontend; npm run build`**
- [ ] **Step 3: Run `graphify update .`**
