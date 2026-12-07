# Agent Inquiries 3-Type Inquiry Form Modals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `Quick Action` dropdown in `AgentInquiryQuickActionPanel.jsx` on `/agent/inquiries` with 3 inquiry form triggers (**General Client Detail**, **Schedule Inquiry**, and **Reservation Inquiry**) that each open a review modal where the agent can fill in fields, save the data as client information, and send a formatted summary directly to the client chat thread—while keeping **Listing Details** and **Suggest Properties** accessible right below.

**Architecture:** Extract the 3 modal workflows into a single focused component (`AgentInquiryFormModal.jsx`) backed by existing `inquiryAutoFillHelper`, `Stage3ReservationKycForm`, `appointmentService`, `inquiryService`, and `saleService`. `AgentInquiryQuickActionPanel.jsx` renders the top client summary card, the 3 inquiry form buttons, and a secondary two-tab switcher for `Listing Details` and `Suggest Properties`. All buttons strictly follow `DESIGN.md` Section 5.6 (Button Protection Standards).

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui` (`Dialog`, `Button`, `Input`, `Label`, `NativeSelect`, `Textarea`, `Badge`, `Alert`, `PhoneNumberInput`), `lucide-react`, `sonner` toasts, Vite, ESLint (`design-guardrails/*`).

---

## File Structure

- **Modify:** `frontend/src/components/inquiries/Stage3ReservationKycForm.jsx` — add optional `hideSubmitButton = false` prop so the modal footer owns the Save / Send buttons without duplicating a submit button inside the form.
- **Create:** `frontend/src/components/inquiries/AgentInquiryFormModal.jsx` — reusable modal supporting `formType`: `'general' | 'schedule' | 'reservation'`, with `Save as Client Info` and `Send to Client` footer actions, loading states, validation, and auto-fill.
- **Modify:** `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx` — replace the `Quick Action` `<Select>` dropdown with the 3 inquiry form buttons + secondary `Listing Details` / `Suggest Properties` tabs, wired to `<AgentInquiryFormModal>`.

---

### Task 1: Add `hideSubmitButton` prop to `Stage3ReservationKycForm`

**Files:**
- Modify: `frontend/src/components/inquiries/Stage3ReservationKycForm.jsx`

- [ ] **Step 1: Add `hideSubmitButton = false` prop and conditionally render the internal submit button**
  - Update function signature to accept `hideSubmitButton = false`.
  - Wrap the bottom `<Button type="button" onClick={onSaveKyc} ...>` in `{!hideSubmitButton && (...)}`.
- [ ] **Step 2: Verify no regressions in existing callers**
  - Default value `false` preserves existing behavior in `QuickActionInquiryFormTab.jsx`.

---

### Task 2: Create `AgentInquiryFormModal.jsx`

**Files:**
- Create: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx`

- [ ] **Step 1: Scaffold the modal shell with `shadcn/ui` `Dialog`**
  - Props: `open`, `onOpenChange`, `formType` (`'general' | 'schedule' | 'reservation' | null`), `inquiry`, `property`, `onSendReply`, `sendingReply = false`, `onPipelineChange`.
  - Use `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter` with `DESIGN.md` tokens (`bg-surface border-outline rounded-2xl max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden`) and `data-lenis-prevent="true"` on the scrollable body.
  - Display clear title & short description for each of the 3 form types:
    - `general`: **General Client Detail Inquiry Form**
    - `schedule`: **Schedule Inquiry Form**
    - `reservation`: **Reservation Inquiry Form**
- [ ] **Step 2: Wire form state, draft persistence, and auto-fill**
  - Initialize client form state from `loadInquiryFormDraft(inquiry?.id)` or inquiry/property defaults (including `scheduleDate`, `scheduleTime`, `viewingType`, `inquiryType`, `scheduleNotes`, and `reservationKyc`).
  - Hydrate `reservationKyc` from `inquiryService.getReservationKyc(inquiry.id)` when `inquiry?.id` changes.
  - Persist edits via `saveInquiryFormDraft(inquiry.id, next)`.
  - Provide an **Auto-Fill from Chat** button in the General form header using `extractAutoFillFromInquiry(inquiry, property)`.
- [ ] **Step 3: Render the 3 form bodies**
  - **General (`general`):** Full Name, Email, Mobile (`PhoneNumberInput`), Current City, Budget Range, Financing Mode, Target Timeline, Buyer Classification, Key Inquiry Notes, plus broker review status alert if already submitted.
  - **Schedule (`schedule`):** Client Name, Email, Mobile, Target Property, Viewing Mode (`Site Visit (In-Person)`, `Virtual Tour`, `Office Consultation`), Transactional Purpose (`INQUIRY_TYPE_OPTIONS`), Preferred Date, Preferred Time, Meeting Notes.
  - **Reservation (`reservation`):** `<Stage3ReservationKycForm hideSubmitButton kycState={...} onChange={...} />` plus reservation summary notice showing linked property and financing mode.
- [ ] **Step 4: Implement `Save as Client Info` and `Send to Client` handlers**
  - **`handleSaveOnly` (`Save as Client Info`):**
    - `general`: Validates `fullName`, calls `submitClientInquiryRecord(inquiry, formState, property)` so the client summary card updates live, shows success toast.
    - `schedule`: Validates `fullName` + `scheduleDate`, saves client details via `submitClientInquiryRecord`, schedules appointment via `appointmentService.createAppointment(...)` (gracefully updating pipeline via `onPipelineChange` even if optional backend fields differ), shows success toast.
    - `reservation`: Validates required KYC fields (`legalFirstName`, `legalLastName`, `dateOfBirth`, `placeOfBirth`, `spouseFullName` if Married, `tin`, `govIdNumber1`, `permanentAddress`), saves via `inquiryService.saveReservationKyc(inquiry.id, kyc)`, saves client record via `submitClientInquiryRecord`, submits reservation sale record via `saleService.createSale(...)` (if not already requested for this inquiry), shows success toast.
  - **`handleSendToClient` (`Send to Client`):**
    - Runs the same save logic first; if validation fails, stops without sending.
    - Formats a clean, plain-text summary tailored to `general`, `schedule`, or `reservation` and sends it into the chat thread via `await onSendReply(summaryText)`.
    - Shows a success toast and closes the modal (`onOpenChange(false)`).
- [ ] **Step 5: Enforce `DESIGN.md` Section 5.6 Button Protection Standards**
  - Modal footer contains:
    - `Cancel` (`variant="ghost"`, `type="button"`, `min-h-11`)
    - `Save as Client Info` (`variant="outline"`, `type="button"`, `min-h-11`, `Loader2` spinner when `savingMode === 'save'`)
    - `Send to Client` (`variant="default"`, `type="button"`, `min-h-11`, `Loader2` spinner when `savingMode === 'send'`) — the single solid primary CTA in the footer.
  - All action buttons disable while `isBusy` (`Boolean(savingMode) || sendingReply`) to prevent double-clicks.

---

### Task 3: Update `AgentInquiryQuickActionPanel.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`

- [ ] **Step 1: Replace the `Quick Action` `<Select>` dropdown with the 3 Inquiry Form buttons**
  - Add `activeFormModal` state (`null | 'general' | 'schedule' | 'reservation'`).
  - Keep `activeSecondaryTab` state (`'listing' | 'suggest'`, defaulting to `'listing'`).
  - Render an **Inquiry Forms** section with 3 clear `Button variant="outline"` triggers (`type="button"`, `min-h-11`, `justify-between`, `gap-2`):
    1. `General Client Detail` (`FileText` icon)
    2. `Schedule Inquiry` (`CalendarPlus` icon)
    3. `Reservation Inquiry` (`BookmarkCheck` icon)
- [ ] **Step 2: Keep `Listing Details` and `Suggest Properties` as compact secondary tabs below**
  - Render a two-button segmented bar (`Listing Details` and `Suggest Properties` with count badge when `selectedCount > 0`), each `type="button"` and `min-h-11`.
  - Render `<QuickActionListingTab>` or `<QuickActionSuggestionsTab>` underneath.
- [ ] **Step 3: Mount `<AgentInquiryFormModal>`**
  - Pass `open={Boolean(activeFormModal)}`, `onOpenChange={(open) => { if (!open) setActiveFormModal(null); }}`, `formType={activeFormModal}`, `inquiry`, `property={activeProperty}`, `onSendReply`, `sendingReply`, `onPipelineChange`.
- [ ] **Step 4: Remove unused imports (`Select*`, `QuickActionScheduleTab`, `QuickActionInquiryFormTab`)**

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on modified and created files**
  - Command: `npx eslint src/components/inquiries/AgentInquiryQuickActionPanel.jsx src/components/inquiries/AgentInquiryFormModal.jsx src/components/inquiries/Stage3ReservationKycForm.jsx` in `frontend/`
  - Expected: `0` errors and `0` `design-guardrails/*` warnings.
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
  - Expected: Clean build with exit code `0`.
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
