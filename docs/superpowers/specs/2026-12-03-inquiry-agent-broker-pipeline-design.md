# Inquiry → Agent → Broker Scheduling Pipeline Design

**Date:** 2026-12-03  
**Status:** Approved for Implementation Planning  
**Scope:** Unified Inquiry-to-Appointment pipeline across Client, Agent, and Broker portals with 4 explicit Inquiry Types and an automatic Broker approval gate for Documentation & Reservation.

---

## 1. Goal & Problem Statement

Clients contact Human Shelter Realty for four distinct reasons—ranging from routine site viewings to formal documentation and reservation. Previously, inquiries and scheduled appointments operated as disconnected records, and there was no explicit distinction between routine agent-handled visits and reservation-stage inquiries that require Licensed Real Estate Broker oversight under Philippine brokerage practice (RA 9646).

This design unifies **Client Inquiry → Agent Processing → Broker Review Gate → Appointment Scheduling & Client Approval (Email Link / 6-Digit OTP)** into a single traceable record, while reusing the existing `NewAppointmentModal` and A4 `InquirySummaryModal` components.

---

## 2. The 4 Inquiry Types & Routing Rules

| Key | Display Label | Default First Owner | Broker Approval Gate Before Scheduling? |
| :--- | :--- | :--- | :--- |
| `SITE_VISIT` | **Request Site Visit** | Listing's Assigned Agent | No (Broker has live visibility & reassign rights) |
| `CONSULTATION` | **Request Consultation** | Listing's Assigned Agent | No |
| `SITE_VISIT_CONSULTATION` | **Site Visit & Consultation** | Listing's Assigned Agent | No |
| `DOCUMENTATION_RESERVATION` | **Settle Documentation & Reservation** | **Broker** (Assigned Agent copied) | **Yes — Mandatory** |

### Routing Fallback
- If a property listing has **no assigned agent**, any of the 4 inquiry types routes directly to the Broker's **Unassigned Queue** so the Broker can assign an agent or schedule directly.

---

## 3. Unified Workflow State Machine

A single inquiry record carries both `inquiry_type` and `pipeline_stage`:

```mermaid
flowchart TD
    C["Client Submits Inquiry\n(Picks 1 of 4 Inquiry Types)"] --> T{"Inquiry Type?"}
    T -->|"Request Site Visit\nRequest Consultation\nSite Visit & Consultation"| A["AGENT_REVIEWING\n(Assigned Agent owns)"]
    T -->|"Settle Documentation\n& Reservation"| B["PENDING_BROKER_REVIEW\n(Broker Approval Gate)"]
    A -->|"Agent clicks Process & Schedule"| M["NewAppointmentModal\n(Pre-filled Client, Property, Agent, Type)"]
    A -->|"After Viewing:\nUpgrade to Documentation & Reservation"| B
    B -->|"Broker clicks Approve & Schedule"| M
    B -->|"Broker clicks Approve for Agent"| BA["BROKER_APPROVED\n(Agent may now schedule)"]
    BA -->|"Agent clicks Process & Schedule"| M
    B -->|"Broker clicks Return to Agent (Needs Info)"| A
    M --> P["SCHEDULED_PENDING_CLIENT\n(Calendar slot held; Link + 6-digit OTP sent)"]
    P -->|"Client clicks Email Link\nor provides 6-digit OTP"| K["CONFIRMED\n(A4 Acknowledgment Slip updated)"]
    K -->|"Viewing / Reservation Complete"| D["COMPLETED"]
```

### In-Place Upgrade Rule
- When a buyer starts with `SITE_VISIT`, `CONSULTATION`, or `SITE_VISIT_CONSULTATION` and later decides to reserve, the Agent clicks **Upgrade to Documentation & Reservation** inside the same inquiry.
- The record's `inquiry_type` updates to `DOCUMENTATION_RESERVATION`, `pipeline_stage` transitions to `PENDING_BROKER_REVIEW`, and the Broker receives an immediate review banner—preserving the full history and A4 Property Inquiry Form & Acknowledgment Slip in one place.

---

## 4. UI & Component Changes

### 4.1 Client Portal / Public Property Listing (`PropertyListingView.jsx`)
- Add a clear 4-option **Inquiry Type** selector (*Request Site Visit*, *Request Consultation*, *Site Visit & Consultation*, *Settle Documentation & Reservation*) on the inquiry submission form.
- Persist the selected `inquiry_type` on inquiry creation and surface it on the Client's inquiry detail view.

### 4.2 Agent Inquiry Detail (`AgentInquiryDetail.jsx`)
- Render an **Inquiry Pipeline Action Bar** displaying the current **Inquiry Type** badge and **Pipeline Stage**.
- For Types 1–3 (or `BROKER_APPROVED`):
  - Primary action: **Process & Schedule** → opens `NewAppointmentModal` pre-filled with `client`, `property`, `agent`, and `inquiry_type`, starting directly on **Step 2 (Date & Start/End Time)**.
  - Secondary action: **Upgrade to Documentation & Reservation** → escalates the inquiry in-place to `PENDING_BROKER_REVIEW`.
- When `pipeline_stage === 'PENDING_BROKER_REVIEW'`:
  - Disable scheduling and show a clear notice: *"Pending Broker Review — waiting for supervising broker approval before scheduling."*
  - If the Broker returned the inquiry with feedback, display the Broker's return note prominently so the Agent can address it and re-submit.

### 4.3 Broker Inquiry Detail (`BrokerInquiryDetail.jsx`)
- For `PENDING_BROKER_REVIEW` inquiries, render a high-visibility **Broker Review Action Bar**:
  - **View A4 Inquiry Slip** (opens `InquirySummaryModal` with the A4 Property Inquiry Form & Acknowledgment Slip).
  - **Approve & Schedule** (approves and immediately opens pre-filled `NewAppointmentModal`).
  - **Approve for Agent** (sets `pipeline_stage = 'BROKER_APPROVED'` so the Assigned Agent can schedule).
  - **Return to Agent** (prompts for a brief reason and moves stage back to `AGENT_REVIEWING`).
- For all other stages, Broker retains full access to **Process & Schedule**, **View A4 Inquiry Slip**, and **Reassign Agent / Property**.

### 4.4 Shared Scheduling & A4 Slip Components
- **`NewAppointmentModal.jsx`**:
  - Accept an optional `prefillInquiry` prop (`{ inquiry_id, inquiry_type, client, property, agent }`).
  - When `prefillInquiry` is provided, lock/pre-select the Client, Property, and Agent, display the **Inquiry Type** badge, and open directly at **Step 2 (Date & Time)** (with Back still available if the Broker wants to adjust).
- **`InquirySummaryModal.jsx` & `mockAppointmentScheduling.js`**:
  - Map `inquiry_type` directly to the checked **Nature of Inquiry** options on the A4 **Property Inquiry Form & Acknowledgment Slip**, and reflect `pipeline_stage` on the **Inquiry Status** row.

---

## 5. Data Model Additions (Frontend Mock First, Backend Ready)

```ts
type InquiryType =
  | 'SITE_VISIT'
  | 'CONSULTATION'
  | 'SITE_VISIT_CONSULTATION'
  | 'DOCUMENTATION_RESERVATION';

type InquiryPipelineStage =
  | 'NEW'
  | 'AGENT_REVIEWING'
  | 'PENDING_BROKER_REVIEW'
  | 'BROKER_APPROVED'
  | 'SCHEDULED_PENDING_CLIENT'
  | 'CONFIRMED'
  | 'COMPLETED';
```

Additional fields on inquiry records:
- `inquiry_type: InquiryType`
- `pipeline_stage: InquiryPipelineStage`
- `broker_review_note?: string`
- `linked_appointment_id?: string`

---

## 6. Edge Cases & Verification Plan

### Edge Cases
1. **Unassigned Listing:** Routes to Broker's Unassigned Queue; Broker can assign an agent or schedule directly.
2. **Broker Returns Reservation Request:** Moves back to `AGENT_REVIEWING` with `broker_review_note`; Agent can re-submit once resolved.
3. **Slot Conflict on Handoff:** `VisualSlotPicker` warns on overlapping start/end windows; holding the slot as `PENDING_APPROVAL` prevents double-booking while waiting for the client's email link or 6-digit OTP.

### Verification
- ESLint (`design-guardrails/*` + standard rules): 0 warnings, 0 errors across all touched files.
- Unit tests (Vitest + React Testing Library):
  - Agent can click **Process & Schedule** for `SITE_VISIT` and lands on pre-filled Step 2 of `NewAppointmentModal`.
  - Agent sees **Pending Broker Review** lock for `DOCUMENTATION_RESERVATION` and can upgrade a `SITE_VISIT` inquiry in-place.
  - Broker can **Approve & Schedule**, **Approve for Agent**, or **Return to Agent** with a note.
- Production frontend build (`npm run build`) passes cleanly.
