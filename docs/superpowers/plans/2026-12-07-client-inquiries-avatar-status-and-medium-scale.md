# Client Inquiries: Avatar Active Indicator, Remove Specialist Label & Medium UI Scale Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the `"Verified Specialist"` / `"Assigned Specialist"` inline label from the client chat header, add an active status indicator (`AvatarBadge`) on the agent's avatar, and adjust `/client/inquiries` components to a comfortable medium scale.

**Architecture:** We update `InquiryConversationPanel.jsx` and `InquiryInboxSplitView.jsx` (scoped to `viewerRole === 'client'` where appropriate so other portals are unaffected) using existing `shadcn/ui` primitives (`AvatarBadge`, `Button`, `Badge`, `Card`).

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui, Lucide React.

## Global Constraints
- Follow `DESIGN.md` tokens, spacing, and Section 5.6 Button Protection Standards (`type="button"`, `min-h-11` on primary interactive touch targets where required, `aria-label` on icon-only buttons).
- Zero arbitrary Tailwind values; keep `npx eslint` (`design-guardrails/*`) and `npm run build` clean.
- Run `graphify update .` after code edits.

---

### Task 1: Remove Specialist Text & Add Active AvatarBadge in Client Chat Header

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:1-50` and `375-465`

- [ ] **Step 1: Import `AvatarBadge` from `@/components/ui/avatar`**
- [ ] **Step 2: Remove the `"Verified Specialist"` / `"Assigned Specialist"` inline span next to the agent name (`lines 402-405`)**
- [ ] **Step 3: Add `<AvatarBadge />` inside `<Avatar size="lg">` on the agent header, colored by live session state (`bg-emerald-500` when active/ongoing, `bg-amber-500` when waiting, `bg-slate-400` when ended)**

---

### Task 2: Adjust `/client/inquiries` Components to Medium Scale

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx`
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`

- [ ] **Step 1: Medium scale in `InquiryConversationPanel.jsx` (when `viewerRole === 'client'`)**
  - Header bar: `px-4 py-3.5`, agent `<Avatar size="lg">`, agent name `text-base font-semibold`, contact metadata `text-sm` (`size-4` icons), **Hide Trail / Audit Trail** button `h-10 min-h-10 text-sm px-3.5`.
  - Message bubbles & cards: ensure readable medium body copy (`text-sm` for message bubbles, inquiry form cards, and composer textarea `text-sm min-h-11`).
- [ ] **Step 2: Medium scale in `InquiryInboxSplitView.jsx` (when `viewerRole === 'client'`)**
  - Thread list cards: `<Avatar size="lg">`, thread title `text-sm font-semibold`, subtitle `text-xs`, preview line `text-sm line-clamp-1`, `px-4 py-3.5`.
  - Right-hand Audit Trail & Scheduling panel: comfortable `p-4` card padding, `text-sm` milestone titles and scheduling details, `text-xs` timestamps/labels, `size-3` timeline dots.

---

### Task 3: Verify Lint, Build & Knowledge Graph

- [ ] **Step 1: Run `npx eslint` on modified frontend files**
- [ ] **Step 2: Run `npm run build` in `frontend/`**
- [ ] **Step 3: Run `graphify update .`**
