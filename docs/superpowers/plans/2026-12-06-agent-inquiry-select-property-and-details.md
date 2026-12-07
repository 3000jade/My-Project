# Agent Inquiries: Select Property Modal Trigger, Clean Inquiry Details & Disabled Empty Property Buttons Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the 4 refinements on `/agent/inquiries`:
1. Inside the **Suggest Properties** Quick Action view (`AgentInquiryQuickActionPanel.jsx`), replace the inline property list with a clean **Select Property** button that opens `PropertyPickerModal` (public `PropertyCard` grid), saves the selected property to the inquiry's shortlist, and sends the property card into the client chat thread.
2. Rename **"Client Inquiry Message"** to **"Inquiry Details"** in `AgentInquiryQuickActionPanel.jsx`.
3. Remove the `"Visitor requested an agent via AI Assist..."` (`inquiryMessage`) paragraph from the **Inquiry Details** card so it cleanly shows Budget, Financing, and Target Timeline.
4. In `QuickActionListingTab.jsx`, when no property is selected on the inquiry, disable the **Property Summary** and **View Full Listing** buttons and show a clear `"No property selected"` state.

**Architecture:** Focused frontend-only updates in `AgentInquiryQuickActionPanel.jsx` and `QuickActionListingTab.jsx`, reusing `PropertyPickerModal` and `saveInquirySuggestions`.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, `PropertyPickerModal`, `lucide-react`, `sonner`, ESLint (`design-guardrails/*`).

---

### Task 1: Update `AgentInquiryQuickActionPanel.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`

- [ ] **Step 1: Rename `"Client Inquiry Message"` to `"Inquiry Details"` and remove the `inquiryMessage` paragraph**
  - Cleanly display the `Inquiry Details` heading with `ClipboardList` / `MessageSquareText` icon and the Budget, Financing, and Target Timeline fields.
- [ ] **Step 2: Track `hasSelectedProperty` accurately**
  - Distinguish between a real linked property (`matchById`, `matchByTitle`, or explicit non-generic `inquiry.property_id` + `inquiry.property_title`) vs no property selected (e.g. AI Assist / general inquiry with no listing).
  - Pass `hasProperty={hasSelectedProperty}` to `<QuickActionListingTab>`.
- [ ] **Step 3: Replace `<QuickActionSuggestionsTab>` in `activeAction === 'suggest'` with a `"Select Property"` button + `PropertyPickerModal`**
  - Add `suggestPickerOpen` state and render a clean card with a full-width **Select Property** button (`type="button"`, `min-h-11`, `Search` icon) and count of already-suggested properties (if any).
  - Mount `<PropertyPickerModal open={suggestPickerOpen} onOpenChange={setSuggestPickerOpen} properties={catalog} onSelect={handleSelectSuggestedProperty} />`.
  - When the agent picks a property card, save it via `saveInquirySuggestions` (up to `MAX_SUGGESTED_PROPERTIES`), update `selectedCount`, and send the rich `property_card` attachment directly to the client chat via `onSendReply` with a success toast.

---

### Task 2: Disable Buttons When No Property Is Selected (`QuickActionListingTab.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/QuickActionListingTab.jsx`

- [ ] **Step 1: Accept `hasProperty = true` prop**
  - When `!hasProperty`:
    - Do not make the card clickable (`cursor-default`, no `onClick`).
    - Show `"No property selected"` as the title and `"Link a property from an inquiry form or suggest one."` as the helper line.
    - Render **Property Summary** with `disabled` and **View Full Listing** as a `disabled` button (`type="button"`).

---

### Task 3: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on `AgentInquiryQuickActionPanel.jsx` and `QuickActionListingTab.jsx`**
- [ ] **Step 2: Run production frontend build (`npm run build` in `frontend/`)**
- [ ] **Step 3: Update graphify knowledge graph (`graphify update .`)**
