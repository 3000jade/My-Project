# Module 04: Property Listings & Approval Workflow (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-04`
* **Purpose:** Manage the full lifecycle of real estate listings—from multi-step creation and media uploads to agent assignment confirmation, broker edit approval, and client bookmarking.
* **Primary Roles:** Broker, Agent, Client
* **Frontend Screens:** [BrokerProperties.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerProperties.jsx), [BrokerCreateListings.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerCreateListings.jsx), [AgentProperties.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/agent/AgentProperties.jsx), [AgentPropertyDetail.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/agent/AgentPropertyDetail.jsx), [ClientSavedProperties.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/client/ClientSavedProperties.jsx)
* **Backend Routes:** [property.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/property.routes.ts)

---

## Role-Based Access Matrix

| Role | Create Listing | Edit Listing | Approve Agent Edits | Assign / Confirm Agent | Save Favorite Listing |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Client** | No | No | No | No | Yes |
| **Agent** | Assigned / Guided | Propose Edit (Needs Approval) | No | Accept / Decline Assignment | No |
| **Broker** | Yes | Yes (Direct) | Yes | Assign Agent | No |
| **Super Admin** | Oversight | Oversight | Yes | Oversight | No |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-04.1** | Multi-Step Listing Creation Wizard | Broker | Brokers must be able to create listings through structured steps: identity & pricing, PSGC location & map pin, specs & features, partnered banks, media studio uploads, and final review. | Step-by-step form data in `BrokerCreateListings.jsx`. | Validated property record persisted with structured location, media links, and pricing. | Completeness, Appropriateness | Usability (Learnability, Error Protection), Security (Integrity) | Invalid prices, missing required specs, or unsupported media types are blocked before submission. |
| **FR-04.2** | Property Table Filtering & Bulk Management | Broker | Brokers must be able to filter, search, inspect, and update listing statuses (Available, Reserved, Sold, Archived) from a central data table. | Table search, status filters, and row actions in `BrokerProperties.jsx`. | Listings list updates accurately and reflects live inventory state. | Completeness, Correctness | Performance Efficiency (Time Behaviour), Usability (Operability) | Status updates persist and reflect immediately on public `/properties` visibility. |
| **FR-04.3** | Agent Assignment & Confirmation | Broker, Agent | Brokers must be able to assign eligible verified agents to a property, and the assigned agent must confirm or decline the assignment. | Broker assigns agent; agent responds in `AgentProperties.jsx`. | Assignment state transitions cleanly (`PENDING` -> `ACCEPTED` / `DECLINED`) with notification sent. | Completeness, Correctness | Security (Accountability), Reliability (Fault Tolerance) | Unverified or ineligible agents cannot be assigned; acceptance is recorded with timestamp. |
| **FR-04.4** | Agent Edit Approval Workflow | Agent, Broker | When an agent proposes changes to an assigned property, the edits must be held for broker review before updating the live listing. | Agent submits edit request; broker approves or rejects. | Approved edits apply to the property; rejected edits leave live data unchanged with reason logged. | Correctness, Appropriateness | Security (Integrity, Accountability) | Live listing remains unchanged until broker approval succeeds. |
| **FR-04.5** | Client Saved Properties | Client | Signed-in clients must be able to bookmark properties and view/remove them in their saved list. | Bookmark toggle on listing card or `ClientSavedProperties.jsx`. | Saved property list stays synced per client account. | Completeness, Appropriateness | Usability (Operability), Security (Confidentiality) | Clients can only view and modify their own saved listings. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Security:** Strict RBAC prevents agents from bypassing broker approval or editing unassigned listings.
* **Usability:** Wizard breaks complex real estate metadata into manageable steps with live preview card (`ListingPreviewCard.jsx`).
* **Maintainability:** Modular form step components under `broker/components/property-form/` and dedicated backend service tests (`property.service.test.ts`).
