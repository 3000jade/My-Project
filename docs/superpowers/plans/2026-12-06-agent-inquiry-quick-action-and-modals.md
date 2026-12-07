# Agent Inquiries Quick Action Dropdown & 3-Form Modal Refinements Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update `/agent/inquiries` right-side panel (`AgentInquiryQuickActionPanel.jsx`) to use a **Quick Action** dropdown (`Listing Details`, `Inquiry Form`, `Appointment Scheduling`, `Suggest Properties`), where selecting `Inquiry Form` shows the 3 form triggers (`General Client Detail`, `Schedule Inquiry`, `Reservation Inquiry`). Also refine `AgentInquiryFormModal.jsx` so Preferred Date & Time in `Schedule Inquiry` start blank, and `General Client Detail` uses our visual Property Card Selector (`SelectionTriggerButton` + `PropertyPickerModal`) in place of the `Current City` input.

**Architecture:**
- `AgentInquiryQuickActionPanel.jsx` restores the `Quick Action` `<Select>` dropdown with 4 options (`listing`, `form`, `schedule`, `suggest`). When `form` is active, it renders the 3 modal trigger buttons (`General Client Detail`, `Schedule Inquiry`, `Reservation Inquiry`). It passes `catalog` (normalized properties) into `AgentInquiryFormModal` so the Property Card Selector has the live property list.
- `AgentInquiryFormModal.jsx` leaves `scheduleDate` and `scheduleTime` blank (`''`) by default, allows saving/sending the Schedule Inquiry Form with blank date/time (only calling `appointmentService.createAppointment` when `scheduleDate` is filled in), and replaces `#modal-general-city` with `SelectionTriggerButton` + `PropertyPickerModal`.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui` (`Select`, `Dialog`, `Button`, `Input`, `Label`, `NativeSelect`, `Textarea`, `Badge`, `Alert`, `PhoneNumberInput`), `VisualAssignmentPickers` (`SelectionTriggerButton`, `PropertyPickerModal`), `lucide-react`, `sonner`, ESLint (`design-guardrails/*`).

---

### Task 1: Update `AgentInquiryQuickActionPanel.jsx` to Quick Action Dropdown

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`

- [ ] **Step 1: Replace `activeSecondaryTab` with `activeAction` dropdown state (`'listing' | 'form' | 'schedule' | 'suggest'`, default `'listing'`)**
  - Restore `Select`, `SelectContent`, `SelectGroup`, `SelectItem`, `SelectTrigger`, `SelectValue` from `@/components/ui/select`.
  - Restore `QuickActionScheduleTab` import.
  - Render the `Quick Action` label and `<Select value={activeAction} onValueChange={setActiveAction}>` with 4 items:
    1. `listing`: **Listing Details** (`Building2` icon)
    2. `form`: **Inquiry Form** (`FileText` icon)
    3. `schedule`: **Appointment Scheduling** (`CalendarPlus` icon)
    4. `suggest`: **Suggest Properties** (`Search` icon, with `(count/max)` when `selectedCount > 0`)
- [ ] **Step 2: Conditionally render the active Quick Action view**
  - `activeAction === 'listing'` → `<QuickActionListingTab ... />`
  - `activeAction === 'form'` → The 3 Inquiry Form modal trigger buttons (**General Client Detail**, **Schedule Inquiry**, **Reservation Inquiry**), each `type="button"` and `min-h-11`
  - `activeAction === 'schedule'` → `<QuickActionScheduleTab ... />`
  - `activeAction === 'suggest'` → `<QuickActionSuggestionsTab ... />`
- [ ] **Step 3: Pass `properties={catalog}` to `<AgentInquiryFormModal>`**

---

### Task 2: Refine `AgentInquiryFormModal.jsx` (Blank Date/Time + Property Card Selector)

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryFormModal.jsx`

- [ ] **Step 1: Leave `scheduleDate` and `scheduleTime` blank by default**
  - In `buildInitialDraft`, set `scheduleDate: saved.scheduleDate ?? ''` and `scheduleTime: saved.scheduleTime ?? ''`.
  - In `persistForm` for `'schedule'`: remove the required `scheduleDate` check so agents can save or send even when date/time are left blank. Call `appointmentService.createAppointment(...)` only when `formState.scheduleDate` is non-empty; otherwise save client details via `submitClientInquiryRecord` and update pipeline stage to `'AGENT_REVIEWING'` (or `'PENDING_BROKER_REVIEW'` if `typeMeta.requiresBrokerApproval`).
  - In `buildChatSummary` for `'schedule'`: display `To be confirmed` when `scheduleDate` or `scheduleTime` is blank.
- [ ] **Step 2: Replace `Current City` input (`#modal-general-city`) with visual Property Card Selector**
  - Accept `properties = []` prop on `AgentInquiryFormModal`.
  - Add `propertyPickerOpen` state (`false`) and `selectedProperty` lookup matching `formState.targetPropertyId` or `formState.targetReference` against `properties` (falling back to `property`).
  - Replace the `Current City` field in the General Client Detail form with `<SelectionTriggerButton label="Target Property" icon={Building2} ... onClick={() => setPropertyPickerOpen(true)} />` and mount `<PropertyPickerModal open={propertyPickerOpen} onOpenChange={setPropertyPickerOpen} properties={properties} selectedPropertyId={selectedProperty?.id || ''} onSelect={...} />`.
  - Selecting a property card updates `targetPropertyId`, `targetReference` (title), `location`, and `budgetRange` (formatted price if present).

---

### Task 3: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on modified files**
  - Command: `npx eslint src/components/inquiries/AgentInquiryQuickActionPanel.jsx src/components/inquiries/AgentInquiryFormModal.jsx` in `frontend/`
  - Expected: `0` errors and `0` `design-guardrails/*` warnings.
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
  - Expected: Clean build with exit code `0`.
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
