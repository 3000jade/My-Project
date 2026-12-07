# Agent Inquiries: Symmetrical Dropdowns, Conversation Scrolling & Quick Message Icon Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 3 UI/UX issues on `/agent/inquiries` (and across all forms):
1. Make `Select` dropdowns symmetrically aligned directly under their trigger button across all forms by updating `SelectContent` defaults in `frontend/src/components/ui/select.jsx` (`align = "start"`, `alignItemWithTrigger = false`, `sideOffset = 6`, `rounded-xl`).
2. Fix conversation scrolling when messages grow longer by clamping the chat grid column height (`min-h-0 overflow-hidden`) in `InquiryInboxSplitView.jsx` and fixing `CardContent` padding (`p-0 sm:p-0`) + `data-lenis-prevent="true"` on the scrollable `MessageScrollerViewport` in `InquiryConversationPanel.jsx`.
3. Replace the `Quick Response` button with a clean icon-only **Quick Message** button (`MessageSquareText`, `size-11`, matching the paperclip button right next to it) with `title="Quick Message"` and `aria-label="Quick Message"`.

**Architecture:** Minimal, surgical fixes in `select.jsx`, `InquiryInboxSplitView.jsx`, and `InquiryConversationPanel.jsx`.

**Tech Stack:** React 19, Tailwind CSS v4, `@base-ui/react/select`, `shadcn/ui`, `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Symmetrically Align Dropdowns Across All Forms (`select.jsx`)

**Files:**
- Modify: `frontend/src/components/ui/select.jsx`

- [ ] **Step 1: Update `SelectContent` defaults**
  - Change `align = "center"` to `align = "start"`.
  - Change `alignItemWithTrigger = true` to `alignItemWithTrigger = false` so the dropdown menu always opens symmetrically below the trigger with exact matching width (`w-(--anchor-width)`), rather than shifting up/over the trigger.
  - Change `sideOffset = 4` to `sideOffset = 6` and popup `rounded-3xl` to `rounded-xl` (and `SelectItem` `rounded-2xl` to `rounded-lg`) so the dropdown matches the trigger border radius cleanly.

---

### Task 2: Fix Conversation Scroll Container (`InquiryInboxSplitView.jsx` & `InquiryConversationPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Clamp Pane 2 (Chat Thread) grid cell height in `InquiryInboxSplitView.jsx`**
  - Add `min-h-0 overflow-hidden` to the Pane 2 wrapper `<div className="min-w-0 min-h-0 overflow-hidden flex flex-col h-full ...">` so CSS Grid never lets the chat card expand past the viewport height.
- [ ] **Step 2: Fix `CardContent` padding and `MessageScrollerViewport` scroll in `InquiryConversationPanel.jsx`**
  - Update `<CardContent className="p-0 sm:p-0 flex-1 min-h-0 flex flex-col overflow-hidden">`.
  - Ensure `<MessageScrollerViewport data-lenis-prevent="true" className="p-4 h-full overflow-y-auto custom-scrollbar">` scrolls smoothly when conversations grow long.

---

### Task 3: Replace Quick Response Button with Icon-Only Quick Message Button (`InquiryConversationPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`

- [ ] **Step 1: Replace `Sparkles` text button with icon-only `MessageSquareText` button**
  - Import `MessageSquareText` from `lucide-react`.
  - Update the button next to the paperclip to `size="icon"`, `className="size-11 shrink-0"`, `aria-label="Quick Message"`, `title="Quick Message"`, rendering `<MessageSquareText className="size-4 text-primary" />`.
  - Update modal header title/icon to **Quick Message** with `MessageSquareText`.

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on all 3 modified files**
  - Command: `npx eslint src/components/ui/select.jsx src/components/inquiries/InquiryInboxSplitView.jsx src/components/inquiries/InquiryConversationPanel.jsx` in `frontend/`
- [ ] **Step 2: Run production frontend build**
  - Command: `npm run build` in `frontend/`
- [ ] **Step 3: Update graphify knowledge graph**
  - Command: `graphify update .` in workspace root.
