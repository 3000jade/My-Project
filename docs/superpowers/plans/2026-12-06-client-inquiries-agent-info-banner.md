# Client Inquiries Agent Info Strip & Connected State Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `<ConnectingProgressBanner>` on `/client/inquiries` with a compact **Agent Information Strip** (avatar, name, verified status dot, clickable phone & email, PRC license number) and remove the "Connecting / Waiting" state and composer lock whenever a client already has an assigned agent.

**Architecture:** Hydrate assigned agent contact metadata (`email`, `phone`, `avatar_url`, `prc_license_no`, `verification_status`) in the existing single `profiles` query inside `InquiryService` (`backend/src/services/inquiry.service.ts`), pass those fields through `normalizeInquiry` (`frontend/src/services/inquiryService.js`), treat client inquiries with an assigned agent as connected in `InquiryConversationPanel.jsx` / `InquiryInboxSplitView.jsx`, and render a clean `DESIGN.md`-compliant Agent Info Strip in place of `<ConnectingProgressBanner>` for client viewers.

**Tech Stack:** TypeScript / Express / Supabase (`backend/`), React 19 / Tailwind CSS v4 / `shadcn/ui` / `lucide-react` (`frontend/`).

## Global Constraints

- Follow `DESIGN.md` tokens (`bg-surface`, `bg-background`, `border-outline`, `text-on-surface`, `text-on-surface-variant`, `text-primary`), 8-point spacing grid (`gap-2`, `gap-4`, `px-4`, `py-3`), and Section 5.6 Button Protection Standards.
- Leave the floating AI `ChatWidget` "Talk to an Agent" button unchanged (scoped strictly to `/client/inquiries`).
- Keep staff (`broker` / `agent`) waiting/connect behavior intact in `InquiryConversationPanel.jsx`.
- Zero new ESLint errors or `design-guardrails/*` warnings in modified files.

---

### Task 1: Hydrate Assigned Agent Contact Details in Backend `InquiryService`

**Files:**
- Modify: `backend/src/services/inquiry.service.ts:741-840` and `backend/src/services/inquiry.service.ts:960-1005`

**Interfaces:**
- Consumes: `public.profiles` columns (`id, full_name, display_name, email, phone, avatar_url, prc_license_no, verification_status`)
- Produces: `agent_email`, `agent_phone`, `agent_avatar`, `agent_prc_license_no`, `agent_verified` fields on `InquiryItem` returned by `listInquiries`, `getClientInquiries`, and `getInquiryById`.

- [ ] **Step 1: Expand `resolveAgentNamesMap` into `resolveAgentInfoMap` in `backend/src/services/inquiry.service.ts`**
  - Select `id, full_name, display_name, email, phone, avatar_url, prc_license_no, verification_status` from `public.profiles`.
  - Return a `Map<string, { name: string; email: string; phone: string; avatar: string; prc_license_no: string; verified: boolean }>`.
- [ ] **Step 2: Attach agent info fields in `listInquiries` and `getInquiryById` (and `getClientInquiries` sanitizer if present)**
  - Populate `agent_email`, `agent_phone`, `agent_avatar`, `agent_prc_license_no`, `agent_verified` on each mapped inquiry object.
- [ ] **Step 3: Run backend typecheck**
  - Run: `Set-Location "backend"; npx tsc --noEmit | Select-String "inquiry\.service"`
  - Expected: 0 errors in `inquiry.service.ts`.

---

### Task 2: Normalize Agent Info Fields in `frontend/src/services/inquiryService.js`

**Files:**
- Modify: `frontend/src/services/inquiryService.js:40-65`

**Interfaces:**
- Consumes: Backend inquiry payload (`agent_email`, `agent_phone`, `agent_avatar`, `agent_prc_license_no`, `agent_verified`)
- Produces: Normalized frontend inquiry fields (`agent_email`, `agent_phone`, `agent_avatar`, `agent_prc_license_no`, `agent_verified`).

- [ ] **Step 1: Add the 5 normalized agent fields inside `normalizeInquiry`**
  - Map both snake_case and camelCase fallbacks cleanly (`raw.agent_email || raw.agentEmail || ''`, etc.).

---

### Task 3: Replace `<ConnectingProgressBanner>` with Compact Agent Info Strip & Hide Client Waiting State

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:111-165` and `225-295`
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:320-396`

**Interfaces:**
- Consumes: Normalized `inquiry` (`agent_id`, `agent_name`, `agent_email`, `agent_phone`, `agent_avatar`, `agent_prc_license_no`, `agent_verified`)
- Produces:
  - Client inquiries with an assigned agent (`inquiry.agent_id || inquiry.agent_name`) are treated as connected (`clientHasAssignedAgent`) — composer is immediately unlocked and no "Waiting" / "Connecting" banner or button is shown.
  - Compact Agent Info Strip at the top of `InquiryConversationPanel` when `viewerRole === 'client'`:
    - When assigned: `Avatar` (photo or initials), Agent Name, `● Verified Specialist` (or `Assigned Specialist`) dot + plain text, clickable `tel:` phone link, clickable `mailto:` email link, and `PRC #...` (when present).
    - When unassigned: calm single-line notice (`Assigning a licensed specialist to your inquiry...`) without the 3-step connecting timer banner.
  - In `InquiryInboxSplitView.jsx`, when `viewerRole === 'client'` and the thread has an assigned agent, show `Connected` (emerald) instead of `Waiting` (amber).

- [ ] **Step 1: Update client connected state & composer lock in `InquiryConversationPanel.jsx`**
  - Compute `hasAssignedAgent = Boolean(inquiry.agent_id || inquiry.agent_name)`.
  - For `viewerRole === 'client'`, unlock composer whenever `!isSessionEnded && (hasAssignedAgent || !isWaitingForConnect)`.
  - Render the Compact Agent Info Strip in place of `<ConnectingProgressBanner>` for `viewerRole === 'client'`.
- [ ] **Step 2: Update client thread badge in `InquiryInboxSplitView.jsx`**
  - For `viewerRole === 'client'`, treat threads with `item.agent_id || item.agent_name` (and not `ended`) as connected rather than `Waiting`.
- [ ] **Step 3: Run ESLint, frontend production build, and `graphify update .`**
  - Run: `Set-Location "frontend"; npx eslint src/components/inquiries/InquiryConversationPanel.jsx src/components/inquiries/InquiryInboxSplitView.jsx src/services/inquiryService.js`
  - Run: `Set-Location "frontend"; npm run build`
  - Run: `graphify update .`
