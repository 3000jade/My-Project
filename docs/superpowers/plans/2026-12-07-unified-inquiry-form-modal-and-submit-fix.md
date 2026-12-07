# Unified Inquiry Form Modal (Client, Agent & Broker) & Submit Fix Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the broken "Submit for Review" button on `/client/inquiries` (caused by a double-mounted modal inside the chat `<form>` and unmounted `sonner` toasts) and unify all 3 inquiry forms (**General Client Detail**, **Schedule Inquiry**, **Reservation Inquiry**) into a single shared `UnifiedInquiryFormModal` used consistently across **Client**, **Agent**, and **Broker** portals.

**Architecture:** We extend `AgentInquiryFormModal.jsx` into a single shared `UnifiedInquiryFormModal.jsx` supporting `mode="agent" | "client" | "review"` (so Agent, Client, and Broker render the exact same 3 form bodies, fields, Assigned Agent card, Target Property selector/card, Calendar + Time pickers, and Stage 3 Reservation KYC form). We replace unmounted `sonner` calls with inline `Alert` validation errors + the app's real `useToast()` from `@/components/ui`, remove the accidental duplicate `<ClientInquiryFormModal>` and `<PublicAgentProfileModal>` mount inside `<form>` in `InquiryConversationPanel.jsx`, and allow Clients, Agents, and Brokers to click form cards in chat to fill or review the exact same unified modal.

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui (`Dialog`, `Alert`, `Button`, `Badge`, `Avatar`, `Calendar`, `Input`, `Label`, `NativeSelect`, `PhoneNumberInput`, `Textarea`, `useToast`).

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"`, `min-h-11`, `motion-safe:animate-spin`, at most one solid primary CTA per modal footer).
- Zero arbitrary Tailwind values; zero `sonner` imports in inquiry modals; keep `npx eslint` (`design-guardrails/*`) and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Create Single Shared `UnifiedInquiryFormModal.jsx` (Used by Agent, Client & Broker)

**Files:**
- Create: `frontend/src/components/inquiries/UnifiedInquiryFormModal.jsx`
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx` (re-export `UnifiedInquiryFormModal` so existing imports keep working cleanly)
- Modify: `frontend/src/components/inquiries/ClientInquiryFormModal.jsx` (re-export `UnifiedInquiryFormModal` with `mode="client"` default)

**Interfaces:**
- Props of `UnifiedInquiryFormModal`:
  - `open: boolean`, `onOpenChange: (open: boolean) => void`
  - `mode: 'agent' | 'client' | 'review'` (defaults to `'agent'`)
  - `formType: 'general' | 'schedule' | 'reservation'` (or derived from `formCard?.formType`)
  - `formCard?: object | null` (when opened from a chat form card)
  - `readOnly?: boolean` (true for `mode === 'review'` or `formCard?.readOnly`)
  - `inquiry: object`, `property?: object | null`, `availableProperties?: Array`
  - `onSendReply?: (text, attachments) => Promise<void>` (for agent send)
  - `onSubmitForm?: ({ formId, formType, formStatus, formData, summaryText }) => Promise<void>` (for client submit)
  - `sendingReply?: boolean`, `submittingExternal?: boolean`
  - `onSaved?: (data) => void`

- [ ] **Step 1: Build `UnifiedInquiryFormModal.jsx` from the exact 3 form bodies of `AgentInquiryFormModal.jsx`**
  - Renders the exact same 3 forms (**General Client Detail**, **Schedule Inquiry**, **Reservation Inquiry**) for Agent, Client, and Broker:
    - Read-only **Assigned Agent** profile card at the top of all 3 forms.
    - **Target Property** selector (interactive `SelectionTriggerButton` + `PropertyPickerModal` for Agent; read-only visual card for Client/Broker).
    - **General:** Full Name, Buyer Classification, Email, Mobile, Budget Range, Financing Mode (`Undecided` default), Target Timeline (`Undecided` default), Notes.
    - **Schedule:** Full Name, Buyer Classification, Email, Mobile, Transactional Purpose (`INQUIRY_TYPE_OPTIONS`), Viewing Format (`Site Visit (In-Person)`, `Virtual Tour`, `Consultation`), inline `Calendar` + Start Time + optional End Time (with Clear buttons), Notes.
    - **Reservation:** `Stage3ReservationKycForm` (with Verified ID upload & preview).
  - Replace all `sonner` `toast.*` calls with:
    - `useToast()` from `@/components/ui` (which is mounted on all 3 portals), AND
    - An inline `Alert` (`variant="destructive"`) inside the modal whenever validation or submission fails, auto-scrolling to top / clearing on field edit so errors are 100% visible.
  - Role-specific footers:
    - `mode === 'agent'`: `Save as Client Info` (outline) + `Send to Client` (solid primary CTA).
    - `mode === 'client'` (editable): `Cancel` (ghost) + `Submit Details` / `Submit for Review` (solid primary CTA).
    - `readOnly` / `mode === 'review'`: single `Close` (outline) button with all inputs disabled.
  - In `ClientInquiries.jsx` `handleSendReply`, re-throw errors after showing toast so `UnifiedInquiryFormModal` knows if submission failed and stays open with an error banner instead of closing silently.

- [ ] **Step 2: Turn `AgentInquiryFormModal.jsx` and `ClientInquiryFormModal.jsx` into thin wrappers around `UnifiedInquiryFormModal.jsx`**

---

### Task 2: Fix Double-Mounted Modal Bug & Wire Unified Form Review for Client, Agent & Broker

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`
- Modify: `frontend/src/pages/portals/client/ClientInquiries.jsx:35-85`

- [ ] **Step 1: Remove the duplicate `<ClientInquiryFormModal>` and `<PublicAgentProfileModal>` accidentally nested inside `<form>` (lines 1256-1283 of `InquiryConversationPanel.jsx`)**
- [ ] **Step 2: Replace the single remaining `<ClientInquiryFormModal>` mount with `<UnifiedInquiryFormModal>`**
  - Works for ALL roles (`viewerRole === 'client'`, `'agent'`, or `'broker'`):
    - `mode={viewerRole === 'client' && !activeFormCard?.readOnly ? 'client' : 'review'}`
    - `readOnly={viewerRole !== 'client' || Boolean(activeFormCard?.readOnly)}`
- [ ] **Step 3: Enable clicking form cards in chat for Agent and Broker too (`InquiryConversationPanel.jsx`)**
  - For Client: `Open & Fill Form` (editable) before submitting, `View Submitted Details` (read-only) after submitting.
  - For Agent & Broker: `View Form Details` / `Review Submitted Form` button on every form card in chat opening `UnifiedInquiryFormModal` in read-only review mode populated with the latest submitted (or sent) details.
- [ ] **Step 4: Re-throw errors in `ClientInquiries.jsx` `handleSendReply` so failed form submissions surface cleanly in the modal**

---

### Task 3: Verify Lint, Build & Knowledge Graph

- [ ] **Step 1: Run `cd frontend; npx eslint` on all created/modified files**
- [ ] **Step 2: Run `cd frontend; npm run build`**
- [ ] **Step 3: Run `graphify update .`**
