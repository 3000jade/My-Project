# Inquiry Forms Cleanup & Target Property Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the modal subtitle and `"Saved in Client Information"` alert from all inquiry forms, replace the internal Stage 3 header label in the Reservation form with `"Buyer Information & Reservation Details"`, and unify Target Property selection plus a **View Property** link button (opening `/properties/:id` in a new tab) across General, Schedule, and Reservation forms.

**Architecture:** All three inquiry forms (General, Schedule, Reservation) render inside `UnifiedInquiryFormModal.jsx`, with the Reservation KYC fields inside `Stage3ReservationKycForm.jsx`. We remove the subtitle and saved-client alert (along with its now-unused state/event listener), extract a small local `TargetPropertyField` helper inside `UnifiedInquiryFormModal.jsx` that renders `SelectionTriggerButton` plus an outlined `View Property` link button opening `/properties/${id}` in a new tab, and simplify the Reservation header block in `Stage3ReservationKycForm.jsx`.

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui (`Button`, `Dialog`, `Alert`), Lucide React (`Building2`, `ExternalLink`, `ShieldCheck`).

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, border radii, and Section 5.6 Button Protection Standards (`type="button"` on non-submit buttons, `min-h-11` touch targets, at most one solid primary CTA per modal footer/view — `View Property` must be `variant="outline"`).
- Do not add subtitles under titles; keep `<DialogDescription className="sr-only">` only for screen-reader accessibility so it is visually hidden.
- Zero arbitrary Tailwind values; keep `npx eslint` (`design-guardrails/*`) and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Update `UnifiedInquiryFormModal.jsx` (Remove Subtitle & Client Alert, Add Unified Target Property Selector + View Property Link)

**Files:**
- Modify: `frontend/src/components/inquiries/UnifiedInquiryFormModal.jsx`

- [ ] **Step 1: Clean up imports and unused `submittedRecord` state**
  - Add `ExternalLink` to the `lucide-react` import and remove `CheckCircle2` (only used in the deleted alert).
  - Remove `CLIENT_RECORDS_UPDATED_EVENT` and `getSubmittedClientRecord` from the `./inquiryAutoFillHelper` import.
  - Remove the `submittedRecord` state, its reset in the `useEffect`, the `CLIENT_RECORDS_UPDATED_EVENT` listener `useEffect`, and the `setSubmittedRecord(saved)` calls (keep `submitClientInquiryRecord(...)` calls intact so saving still persists client records).

- [ ] **Step 2: Hide modal subtitle across all forms**
  - In `<DialogHeader>`, change `<DialogDescription className="text-xs text-on-surface-variant">{meta.description}</DialogDescription>` to `<DialogDescription className="sr-only">{meta.description}</DialogDescription>` so no subtitle is visible on General, Schedule, or Reservation forms while preserving Radix Dialog accessibility.

- [ ] **Step 3: Remove the `"Saved in Client Information"` alert banner**
  - Delete the `{isAgentMode && submittedRecord && (<Alert>...</Alert>)}` block (`lines 858-882`).

- [ ] **Step 4: Add a reusable Target Property + View Property block on all 3 forms**
  - Compute `const selectedPropertyId = selectedPropertyCard?.id || formState.targetPropertyId || property?.id || inquiry?.property_id || '';`.
  - Render a clean Target Property section on General, Schedule, and Reservation (replacing the static property box in Reservation):
    - Uses `<SelectionTriggerButton>` with `onClick={() => isAgentMode && setPropertyPickerOpen(true)}`.
    - When `selectedPropertyId` is truthy, renders an outlined `<Button variant="outline" asChild className="w-full sm:w-auto min-h-11">` wrapping `<a href={`/properties/${selectedPropertyId}`} target="_blank" rel="noopener noreferrer">` with `<ExternalLink data-icon="inline-start" />` and `<span>View Property</span>`.

---

### Task 2: Replace Internal Stage 3 Label in `Stage3ReservationKycForm.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/Stage3ReservationKycForm.jsx:75-88`

- [ ] **Step 1: Replace `"Stage 3: Client Reservation & KYC"` / `"Broker & Sales Compliance"` with `"Buyer Information & Reservation Details"`**
  - Update the header box to show `<ShieldCheck className="size-4 text-primary shrink-0" />` alongside a single `<p className="text-sm font-semibold text-on-surface">Buyer Information &amp; Reservation Details</p>` with no subtitle underneath.

---

### Task 3: Verify Lint, Production Build & Knowledge Graph

- [ ] **Step 1: Run ESLint on both modified files**
  - Run: `cd frontend; npx eslint src/components/inquiries/UnifiedInquiryFormModal.jsx src/components/inquiries/Stage3ReservationKycForm.jsx`
  - Expected: `0 errors`, `0 warnings` (or no new warnings).
- [ ] **Step 2: Run frontend production build**
  - Run: `cd frontend; npm run build`
  - Expected: exits with code `0`.
- [ ] **Step 3: Update the knowledge graph**
  - Run: `graphify update .`
  - Expected: exits with code `0`.
