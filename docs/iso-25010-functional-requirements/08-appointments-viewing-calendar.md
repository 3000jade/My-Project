# Module 08: Appointments & Viewing Calendar (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-08`
* **Purpose:** Coordinate property viewing requests, confirmations, rescheduling, and cancellations between buyers, agents, and brokers while respecting agent availability.
* **Primary Roles:** Client, Agent, Broker
* **Frontend Screens:** Integrated into Property Detail, Client/Agent/Broker Inquiry Detail, and Dashboard calendar views
* **Backend Routes:** [appointment.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/appointment.routes.ts)

---

## Role-Based Access Matrix

| Role | Request Viewing | Confirm / Reschedule | Cancel Appointment | View Calendar |
| :--- | :---: | :---: | :---: | :---: |
| **Client** | Yes | Request Reschedule | Yes (own) | Own appointments |
| **Agent** | Yes (for leads) | Yes (assigned) | Yes (assigned) | Assigned schedule |
| **Broker** | Yes | Yes (team-wide) | Yes (team-wide) | Team-wide schedule |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-08.1** | Schedule Property Viewing | Client, Agent, Broker | Users must be able to request a viewing date and time for a specific property against the assigned agent's available slots. | Property ID, preferred date/time, and notes submitted to `appointment.routes.ts`. | Appointment created (`PENDING` or `CONFIRMED`), preventing double-booked overlapping slots. | Completeness, Correctness | Usability (Error Protection), Reliability (Fault Tolerance) | Past dates or conflicting time slots are rejected with a clear validation message. |
| **FR-08.2** | Appointment Lifecycle Management | Client, Agent, Broker | Authorized participants must be able to confirm, reschedule, mark completed, or cancel appointments with status tracking. | Status update action (`CONFIRMED`, `RESCHEDULED`, `COMPLETED`, `CANCELLED`). | Status updated, calendar refreshed, and notifications dispatched to both parties. | Completeness, Appropriateness | Security (Accountability), Usability (Operability) | Unauthorized users cannot alter someone else's appointment (`403`). |
| **FR-08.3** | Calendar Feed & Reminders | Client, Agent, Broker | Users must be able to view upcoming and past appointments ordered chronologically with property and contact context. | Calendar view fetch (`GET /api/appointments`). | Scoped list of appointments returned for the signed-in user's role. | Completeness, Correctness | Performance Efficiency (Time Behaviour), Security (Confidentiality) | Clients see only their own bookings; agents see only their assigned viewings. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Correctness:** Time-slot conflict checks and valid state transitions prevent double-booking and orphaned appointments.
* **Security:** Strict participant checks ensure only the client, assigned agent, or supervising broker can view or modify a booking.
* **Usability:** Clear status badges and instant notifications keep buyers and agents aligned.
