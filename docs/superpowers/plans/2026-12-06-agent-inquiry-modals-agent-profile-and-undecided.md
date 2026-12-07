# Agent Inquiry Modals: Read-Only Agent Profile Card with Avatar & "Undecided" Defaults Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refine `AgentInquiryFormModal.jsx` so that:
1. `AssignedAgentSummaryCard` displays the agent's profile picture (`Avatar` + `AvatarImage` with initials `AvatarFallback`, hydrated from `inquiry.agent_avatar || currentUser.avatar_url || currentUser.avatar`).
2. The editable `Agent Name` input (`#modal-general-agent`) is removed from General Client Detail, and the non-changeable `AssignedAgentSummaryCard` is rendered consistently across all 3 inquiry forms (General Client Detail, Schedule Inquiry, and Reservation Inquiry).
3. Both **Financing Mode** (`FINANCING_OPTIONS`) and **Target Timeline** (`TIMELINE_OPTIONS`) include `'Undecided'` as the first and default option for new inquiry forms.

**Architecture:** Single-file refinement in `frontend/src/components/inquiries/AgentInquiryFormModal.jsx` using `shadcn/ui` `Avatar` / `AvatarImage` / `AvatarFallback`. Zero backend changes required because `inquiryService` already hydrates `agent_avatar`, `agent_name`, `agent_email`, `agent_phone`, and `agent_prc_license_no`.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui` (`Avatar`, `Badge`, `NativeSelect`), `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Update `AgentInquiryFormModal.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx`

- [ ] **Step 1: Add `'Undecided'` as the first option and default in `FINANCING_OPTIONS` and `TIMELINE_OPTIONS`**
  - Update `FINANCING_OPTIONS` to start with `'Undecided'`.
  - Update `TIMELINE_OPTIONS` to start with `'Undecided'`.
  - Update `buildInitialDraft` defaults: `financingMode: saved.financingMode ?? 'Undecided'` and `purchaseTimeline: saved.purchaseTimeline ?? 'Undecided'`.
- [ ] **Step 2: Add agent profile picture (`Avatar`) to `AssignedAgentSummaryCard`**
  - Import `Avatar`, `AvatarFallback`, `AvatarImage` from `@/components/ui/avatar`.
  - Hydrate `avatar` in `assignedAgent` from `inquiry?.agent_avatar || currentUser?.avatar_url || currentUser?.avatar || ''`.
  - Render `<Avatar className="size-10 shrink-0">` with `<AvatarImage src={agent.avatar} alt={agent.name} />` and initials `<AvatarFallback className="bg-teal-100 text-primary font-semibold text-xs">` inside `AssignedAgentSummaryCard`.
  - Always derive `assignedAgent.name` from the read-only `inquiry?.agent_name || currentUser?.full_name || currentUser?.name || ''` (never editable).
- [ ] **Step 3: Apply the non-changeable `AssignedAgentSummaryCard` across all 3 inquiry forms**
  - Remove the editable `#modal-general-agent` input from the General Client Detail form and change the financing/timeline grid from `sm:grid-cols-3` to `sm:grid-cols-2`.
  - Render `<AssignedAgentSummaryCard agent={assignedAgent} />` once at the top of the modal body (right above the active form fields) so it appears consistently and read-only on General Client Detail, Schedule Inquiry, and Reservation Inquiry without duplication.

---

### Task 2: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on `AgentInquiryFormModal.jsx`**
  - Command: `npx eslint src/components/inquiries/AgentInquiryFormModal.jsx` in `frontend/`
  - Expected: `0` errors and `0` `design-guardrails/*` warnings.
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
  - Expected: Clean build with exit code `0`.
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
