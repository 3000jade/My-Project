# Module 09: Sales Pipeline & Commissions (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-09`
* **Purpose:** Track real estate transactions from reservation through closing and calculate/record broker and agent commission splits accurately.
* **Primary Roles:** Broker, Agent
* **Frontend Screens:** [BrokerSales.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerSales.jsx)
* **Backend Routes:** [sale.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/sale.routes.ts)

---

## Role-Based Access Matrix

| Role | Create / Update Sale Deal | Advance Pipeline Stage | Calculate / Edit Commissions | View Sales Reports |
| :--- | :---: | :---: | :---: | :---: |
| **Client** | No | No | No | No |
| **Agent** | View assigned deals | No | View own commission | Own closed deals |
| **Broker** | Yes | Yes | Yes | Full brokerage pipeline |
| **Super Admin** | Oversight | Oversight | Oversight | Full platform |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-09.1** | Sales Deal Creation & Pipeline Tracking | Broker | Brokers must be able to create sales records linked to a property, buyer, and agent, and move deals through pipeline stages (Reservation → Financing → Closed / Cancelled). | Sale creation or stage update in `BrokerSales.jsx`. | Deal persisted with accurate stage timestamps and linked property status sync. | Completeness, Correctness | Security (Integrity, Accountability) | Invalid negative prices or missing property/agent references fail `sale.schema.ts` validation. |
| **FR-09.2** | Commission Calculation & Splits | Broker, Agent (Read-only) | The system must calculate gross commission and broker/agent split amounts accurately based on deal price and commission rate. | Sale price and commission percentages submitted. | Exact computed commission totals stored and displayed (`sales-pipeline-commission.test.ts`). | Correctness, Appropriateness | Reliability (Maturity), Security (Integrity) | Commission math matches expected decimal precision with zero rounding drift; split percentages cannot exceed 100%. |
| **FR-09.3** | Sales Summary & Deal History | Broker | Brokers must be able to filter deals by stage, date range, or agent to review total sales volume and earned commissions. | Filter controls in `BrokerSales.jsx`. | Aggregated revenue, commission totals, and filtered deal rows displayed. | Completeness, Appropriateness | Performance Efficiency (Time Behaviour), Usability (Operability) | Totals match the sum of filtered closed deals accurately. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Correctness:** Validated via `sale.schema.ts` and `sales-pipeline-commission.test.ts` to protect financial accuracy.
* **Security:** Only Brokers/Admins can modify deal amounts or commission rates; changes are auditable.
* **Usability:** Clear pipeline stages and tabular filters make deal status easy to scan at a glance.
