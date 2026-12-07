# Agent Inquiries: Quick Action Divider, Orange Count Badge & Categorized Quick Response Bar Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply 3 UX refinements on `/agent/inquiries`:
1. Add a crisp visual divider line separating the **Quick Action** dropdown selector from the active action content/buttons in `AgentInquiryQuickActionPanel.jsx`.
2. Style the Conversations count `<Badge>` in `InquiryInboxSplitView.jsx` in orange (`bg-orange-100 text-orange-800 border border-orange-200`).
3. Replace the generic flat quick-reply chips for staff in `InquiryConversationPanel.jsx` with a compact inline **Quick Response** toggle button + **Category** dropdown (`General Details`, `Schedule Viewing`, `Reservation & KYC`). When open, it displays form-aligned question chips that fill the message box so the agent can collect the exact details needed for each inquiry form.

**Architecture:** Focused frontend-only updates in `AgentInquiryQuickActionPanel.jsx`, `InquiryInboxSplitView.jsx`, and `InquiryConversationPanel.jsx` using `shadcn/ui` (`Button`, `Badge`, `NativeSelect`, `Separator`). All buttons follow `DESIGN.md` Section 5.6.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Add Separating Divider Line in `AgentInquiryQuickActionPanel.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`

- [ ] **Step 1: Add a `border-t border-outline pt-3` separator between the Quick Action selector and the active panel content**
  - Wrap the active action content (`QuickActionListingTab`, 3 Inquiry Form buttons, `QuickActionScheduleTab`, `QuickActionSuggestionsTab`) in `<div className="border-t border-outline pt-3">` so there is a clear horizontal line separating the Quick Action dropdown from the buttons/content below.

---

### Task 2: Style Conversations Count Badge Orange in `InquiryInboxSplitView.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`

- [ ] **Step 1: Update the Conversations count `<Badge>`**
  - Change `<Badge variant="secondary" className="tabular-nums text-xs">` to `<Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-200 font-semibold tabular-nums text-xs">`.

---

### Task 3: Add Inline Quick Response Toggle & Category Dropdown in `InquiryConversationPanel.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Define categorized staff quick-response questions aligned with the 3 inquiry forms**
  - `general` (**General Details**):
    - `"May I ask your target budget range and preferred financing mode (Cash, Bank, Pag-IBIG, or In-House)?"`
    - `"What is your target timeline for moving or purchasing?"`
    - `"Could you confirm your preferred email address and mobile number for updates?"`
    - `"Are you looking at a specific unit/property, or would you like similar options?"`
  - `schedule` (**Schedule Viewing**):
    - `"Would you prefer an In-Person Site Visit, a Virtual Tour, or a Consultation?"`
    - `"What date and start time work best for your viewing?"`
    - `"Do you have a preferred end time or any special instructions for our meeting?"`
  - `reservation` (**Reservation & KYC**):
    - `"To prepare your reservation form, could you share your full legal name, date & place of birth, and civil status?"`
    - `"May we also have your TIN, primary Government ID type/number, and permanent address?"`
    - `"Please share a clear photo or PDF of your valid Government ID so we can attach it to your reservation."`
    - `"Could you share your occupation, employer/business name, and primary source of funds?"`
- [ ] **Step 2: Render inline Quick Response toggle button + Category dropdown above the composer**
  - For staff (`viewerRole !== 'client'`):
    - Render a compact inline row (`flex items-center gap-2 flex-wrap`) with:
      - **Quick Response** toggle button (`type="button"`, `variant={quickResponseOpen ? 'default' : 'outline'}`, `size="sm"`, `min-h-10`, `Sparkles` icon)
      - Inline **Category** dropdown (`NativeSelect` with `General Details`, `Schedule Viewing`, `Reservation & KYC`, `h-10 text-xs`)
    - When `quickResponseOpen` is `true`, render the category's clickable question chips (`Button type="button" variant="outline" size="sm"`) that populate `replyText` in the composer input.
  - Keep client quick-reply chips unchanged for `viewerRole === 'client'`.

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on all 3 modified files**
  - Command: `npx eslint src/components/inquiries/AgentInquiryQuickActionPanel.jsx src/components/inquiries/InquiryInboxSplitView.jsx src/components/inquiries/InquiryConversationPanel.jsx` in `frontend/`
  - Expected: `0` errors and `0` `design-guardrails/*` warnings.
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
  - Expected: Clean build with exit code `0`.
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
