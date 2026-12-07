# Agent Inquiry Modals: Medium Form Sizing & Document Title/Subtitle Hierarchy Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refine the 3 inquiry form modals (`AgentInquiryFormModal.jsx` and `Stage3ReservationKycForm.jsx`) so that:
1. The **Verified ID Document** header promotes the document title (`kycState.verifiedIdFileName` or `"Verified ID Document"`) to a clear title on top, with `"JPG, PNG, WebP, or PDF, max 5 MB"` as a subtitle right underneath.
2. The Stage 3 compliance header in `Stage3ReservationKycForm.jsx` uses a clean title + subtitle hierarchy.
3. All 3 inquiry modals use a comfortable **medium** scale (`max-w-3xl` dialog width, `h-10 text-sm` inputs and selects, `text-sm` labels, `text-sm` textareas).

**Architecture:** Frontend-only styling and hierarchy updates across `Stage3ReservationKycForm.jsx` and `AgentInquiryFormModal.jsx`.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, ESLint (`design-guardrails/*`).

---

### Task 1: Update `Stage3ReservationKycForm.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/Stage3ReservationKycForm.jsx`

- [ ] **Step 1: Promote document title & subtitle hierarchy**
  - In the Stage 3 header banner, render a clean title (`Stage 3: Client Reservation & KYC`) with a subtitle (`Broker & Sales Compliance`) below it.
  - In the **Verified ID Document** section, render the uploaded filename (or `"Verified ID Document"`) as a `text-sm font-semibold text-on-surface` title with `"Upload a valid government ID (JPG, PNG, WebP, or PDF, max 5 MB)"` as a `text-xs text-on-surface-variant` subtitle right below it.
- [ ] **Step 2: Upgrade all form elements to medium size**
  - Replace `h-9 text-xs` inputs and `NativeSelect` controls with `h-10 text-sm`.
  - Replace `text-xs font-medium` field `<Label>` elements with `text-sm font-medium`.
  - Upgrade `<Textarea>` (`#kyc-perm-addr`) to `text-sm` and `PhoneNumberInput` to `h-10 text-sm`.

---

### Task 2: Update `AgentInquiryFormModal.jsx` to Medium Scale

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx`

- [ ] **Step 1: Widen modal dialog to `max-w-3xl`**
  - Update `<DialogContent className="... max-w-3xl ...">`.
- [ ] **Step 2: Upgrade modal form labels and `NativeSelect` controls to medium size**
  - Upgrade field `<Label>` elements across General, Schedule, and Reservation modals from `text-xs font-medium` to `text-sm font-medium`.
  - Upgrade `<NativeSelect>` controls from `h-10 text-xs` to `h-10 text-sm`.
  - Upgrade `PhoneNumberInput` `selectClassName` from `h-10 text-xs` to `h-10 text-sm`.

---

### Task 3: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on modified files**
  - Command: `npx eslint src/components/inquiries/AgentInquiryFormModal.jsx src/components/inquiries/Stage3ReservationKycForm.jsx` in `frontend/`
  - Expected: `0` errors and `0` `design-guardrails/*` warnings.
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
  - Expected: Clean build with exit code `0`.
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
