# Agent Inquiries: Remove Upgrade Button, Replicate Public PropertyCard & Quick Response Modal Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the 4 refinements on `/agent/inquiries`:
1. Remove the **Upgrade to Reservation** button (and unused handler/import) from `QuickActionScheduleTab.jsx`.
2. Replicate the public properties card design inside `PropertyPickerModal` (`VisualAssignmentPickers.jsx`) by rendering our existing public `<PropertyCard />` (`@/components/ui/cards/PropertyCard`).
3. Keep the chat UI unstretched in `InquiryConversationPanel.jsx` by removing the inline quick-response chips row and inline `<NativeSelect>`, and moving the categorized Quick Response selector + prompts into a clean **Quick Response Modal** (`Dialog`) triggered by a compact **Quick Response** icon/button right in the single-row composer.

**Architecture:** Frontend-only updates in `QuickActionScheduleTab.jsx`, `VisualAssignmentPickers.jsx`, and `InquiryConversationPanel.jsx`. Reuses existing `<PropertyCard />` and `shadcn/ui` `Dialog`, `Button`, `NativeSelect`, `Badge`.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, `PropertyCard`, `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Remove "Upgrade to Reservation" from `QuickActionScheduleTab.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`

- [ ] **Step 1: Remove `Upgrade to Reservation` button, `handleUpgradeToReservation`, and unused `ArrowUpRight` import**

---

### Task 2: Replicate Public `PropertyCard` in `PropertyPickerModal`

**Files:**
- Modify: `frontend/src/components/appointments/VisualAssignmentPickers.jsx`

- [ ] **Step 1: Import `PropertyCard` from `@/components/ui/cards/PropertyCard`**
- [ ] **Step 2: Render `<PropertyCard />` inside `PropertyPickerModal` grid**
  - Replace the custom inline button markup in `PropertyPickerModal` with `<PropertyCard key={prop.id} property={prop} isSelected={isSelected} onSelect={() => { onSelect?.(prop); onOpenChange?.(false); }} />`.
  - Clean up any now-unused imports in `VisualAssignmentPickers.jsx` if ESLint reports them.

---

### Task 3: Move Quick Response + Category Selector to a Modal in `InquiryConversationPanel.jsx`

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Remove inline quick-response row and inline category `<NativeSelect>` above the message input**
  - Keeps the chat composer a compact single row so the conversation viewport never stretches.
- [ ] **Step 2: Add a compact `Quick Response` button in the composer row for staff (`viewerRole !== 'client'`)**
  - Placed right next to the paperclip attachment button (`type="button"`, `variant="outline"`, `size="icon"` or compact `min-h-11` button with `Sparkles` icon and `aria-label="Open quick responses"`).
- [ ] **Step 3: Render a Quick Response `Dialog` modal**
  - Includes a Category `<NativeSelect>` (`General Details`, `Schedule Viewing`, `Reservation & KYC`) + clickable prompt cards showing each prompt's title and full message preview.
  - Clicking a prompt fills `replyText` in the composer and closes the modal so the agent can review/edit and send.

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on all 3 modified files**
  - Command: `npx eslint src/components/inquiries/QuickActionScheduleTab.jsx src/components/appointments/VisualAssignmentPickers.jsx src/components/inquiries/InquiryConversationPanel.jsx` in `frontend/`
  - Expected: `0` errors and `0` new `design-guardrails/*` warnings.
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
  - Expected: Clean build with exit code `0`.
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
