# Agent Inquiry Modals: Agent Details, General Details in Schedule, Notes Unification & Verified ID Upload Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the 6 refinements to the 3 inquiry form modals on `/agent/inquiries`:
1. Replace `Buyer Type` (`#modal-general-buyerclass`) in the General Client Detail modal with an editable **Agent Name** field pre-filled with the agent assigned to the inquiry (or the logged-in agent).
2. Standardize the notes field label to **Notes** across the General and Schedule modals.
3. Include the **General Inquiry Details** (Target Property card selector, Budget Range, Financing Mode, Target Timeline) in the **Schedule Inquiry** modal right above the Viewing Format, Date, and Time fields.
4. Add **Verified ID Upload & Preview** (JPG, PNG, WebP, or PDF up to 5MB, with live inline preview + Replace/Remove controls) inside the **Reservation Inquiry** modal and persist it in the client KYC record.
5. Add a compact **Assigned Agent** info card (name, email, phone, PRC license number if available) to both the **Schedule Inquiry** and **Reservation Inquiry** modals.

**Architecture:** Keep changes minimal and focused in `AgentInquiryFormModal.jsx` and `Stage3ReservationKycForm.jsx` (plus adding 3 optional Verified ID fields to `createEmptyReservationKyc` in `inquiryAutoFillHelper.js`). All buttons strictly follow `DESIGN.md` Section 5.6 (Button Protection Standards).

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, `useAuth`, `VisualAssignmentPickers`, `lucide-react`, `sonner`, ESLint (`design-guardrails/*`).

---

### Task 1: Extend `createEmptyReservationKyc` with Verified ID fields

**Files:**
- Modify: `frontend/src/components/inquiries/inquiryAutoFillHelper.js`

- [ ] **Step 1: Add `verifiedIdFileName`, `verifiedIdMimeType`, `verifiedIdDataUrl` default fields to `createEmptyReservationKyc`**
  - Default all 3 to `''` so existing drafts and KYC records hydrate safely.

---

### Task 2: Add Verified ID Upload & Preview to `Stage3ReservationKycForm.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/Stage3ReservationKycForm.jsx`

- [ ] **Step 1: Add a "Verified ID Document" section inside `Stage3ReservationKycForm.jsx`**
  - Accept JPG, PNG, WebP, or PDF files up to 5MB via a hidden `<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" />` triggered by a `shadcn/ui` `<Button type="button" variant="outline" className="min-h-11">`.
  - Validate file type and 5MB size limit (showing a `toast.error` if invalid).
  - Read the file via `FileReader.readAsDataURL` and store `verifiedIdFileName`, `verifiedIdMimeType`, and `verifiedIdDataUrl` via `onChange`.
  - Render an immediate preview card right below when a file is uploaded:
    - For images: render `<img src={kycState.verifiedIdDataUrl} alt="Verified ID preview" className="max-h-56 w-full object-contain rounded-lg border border-outline bg-background" />`
    - For PDFs: render an embedded `<iframe title="Verified ID PDF preview" src={kycState.verifiedIdDataUrl} className="w-full h-56 rounded-lg border border-outline bg-background" />` plus the file name badge.
  - Include **Replace ID** (`variant="outline"`, `type="button"`, `min-h-11`) and **Remove** (`variant="ghost"`, `type="button"`, `min-h-11`) actions.

---

### Task 3: Update `AgentInquiryFormModal.jsx` (Agent Details, General Details in Schedule, Notes Label)

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx`

- [ ] **Step 1: Resolve Assigned Agent details (inquiry agent with fallback to logged-in `useAuth().user`)**
  - Add `agentName` to `buildInitialDraft` (defaulting to `saved.agentName ?? inquiry?.agent_name ?? currentUser?.full_name ?? currentUser?.name ?? ''`).
  - Derive a compact `assignedAgent` object (`name`, `email`, `phone`, `prcLicense`) from `inquiry` + `formState.agentName` + `useAuth().user`.
  - Include `• Assigned Agent: ...` in `buildChatSummary` when present.
- [ ] **Step 2: General Client Detail modal updates**
  - Replace `#modal-general-buyerclass` (`Buyer Type` select) with `#modal-general-agent` (`Agent Name` text input bound to `formState.agentName`).
  - Change `Key Inquiry Notes` label to `Notes`.
- [ ] **Step 3: Schedule Inquiry modal updates**
  - Add a compact **Assigned Agent** info card (name, email, phone, PRC license if available) at the top of the Schedule form.
  - Include the **General Inquiry Details** (Target Property `SelectionTriggerButton`, Budget Range, Financing Mode, Target Timeline) right above the Viewing Format, Transactional Purpose, Preferred Date (blank), and Preferred Time (blank) fields.
  - Change `Meeting Notes & Instructions` label to `Notes` (keeping it bound to `formState.scheduleNotes`).
- [ ] **Step 4: Reservation Inquiry modal updates**
  - Add the same compact **Assigned Agent** info card at the top of the Reservation form alongside the linked property summary card.

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on modified files**
  - Command: `npx eslint src/components/inquiries/AgentInquiryFormModal.jsx src/components/inquiries/Stage3ReservationKycForm.jsx src/components/inquiries/inquiryAutoFillHelper.js` in `frontend/`
  - Expected: `0` errors and `0` `design-guardrails/*` warnings.
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
  - Expected: Clean build with exit code `0`.
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
