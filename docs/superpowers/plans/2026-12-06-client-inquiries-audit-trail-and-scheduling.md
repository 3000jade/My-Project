# Client Inquiries: Audit Trail (Transaction & Scheduling) Right-Side Panel Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the client's right-side **Inquiry Details** card in `InquiryInboxSplitView.jsx` on `/client/inquiries` with a clean **Audit Trail & Scheduling** panel showing:
1. Header title changed from `"Inquiry Details"` to `"Audit Trail"` when `viewerRole === 'client'`.
2. A chronological **Transaction & Scheduling Audit Trail** timeline built from the inquiry's real data (`created_at`, `assignment_history`, `agent_name`, `preferred_date` / `preferred_time` / `appointment_type`, `status` milestones, `closed_at` / `closure_reason`, and any reservation/appointment messages).
3. A compact **Scheduling & Linked Property** summary card right below so the client can see their upcoming viewing date/time/format and linked property at a glance.

**Architecture:** Focused frontend-only update in `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`. Uses existing inquiry fields without extra network calls.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, `lucide-react`, ESLint (`design-guardrails/*`).

---

### Task 1: Replace Client Right-Side Card with Audit Trail & Scheduling (`InquiryInboxSplitView.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`

- [ ] **Step 1: Add `buildClientAuditTrail(inq)` helper**
  - Builds a clean chronological list of milestone events:
    1. **Inquiry Submitted** (`inq.created_at`, linked property if any)
    2. **Agent Assigned** (from `inq.assignment_history` entries or `inq.agent_name`)
    3. **Viewing / Appointment Scheduled** (when `inq.status === 'SCHEDULED'` or `inq.preferred_date` or schedule reply exists in `inq.messages`)
    4. **Reservation Submitted** (when `inq.status === 'RESERVED'` or reservation reply exists in `inq.messages`)
    5. **Inquiry Closed / Resolved** (when `inq.status === 'RESOLVED' || inq.status === 'CLOSED'`, showing `inq.closed_at` and `inq.closure_reason` if present)
- [ ] **Step 2: Update Pane 3 header & mobile drawer title for `viewerRole === 'client'`**
  - Show `"Audit Trail"` instead of `"Inquiry Details"`.
- [ ] **Step 3: Render the Audit Trail timeline + compact Scheduling & Linked Property card in `renderInspectorContent` when `viewerRole === 'client'`**
  - Timeline rows with vertical connector line, semantic dot/icon, milestone title, detail text, and timestamp.
  - Compact **Scheduling** card showing viewing status, date, time (or `"No viewing scheduled yet"`), and **Linked Property** link when a property is attached.

---

### Task 2: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on `InquiryInboxSplitView.jsx`**
- [ ] **Step 2: Run production frontend build (`npm run build` in `frontend/`)**
- [ ] **Step 3: Update graphify knowledge graph (`graphify update .`)**
