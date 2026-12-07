# Property Status & Publication Lifecycle — Verification Testing Matrix

**Feature:** Reserved & Sold Property Lifecycle (Option C: Unpublished Reserved/Sold + TCP, Developer, Client & Proof of Transaction Gate)  
**Date:** 2026-12-05

---

## 1. Publication & Status Lifecycle Tests

| Test ID | Description | Test Data Input | Expected Output |
| :--- | :--- | :--- | :--- |
| **TC-PROP-01** | Reserve an `Active` listing as Broker | Property: `status = 'available'`, `standardStatus = 'Active'`<br>Action: Broker clicks **Mark as Reserved** (`PATCH /api/properties/:id/reserve`) | - HTTP `200 OK`<br>- Property updates to `standardStatus: 'Active Under Contract'`, `status: 'pending'`, `isPublished: false`<br>- Listing disappears from public `/properties` search<br>- Listing remains visible in Broker & Agent portals under **Reserved** |
| **TC-PROP-02** | Reserve an assigned `Active` listing as Assigned Agent | Property: `listAgentKey = <agentId>`, `standardStatus = 'Active'`<br>Action: Assigned Agent clicks **Reserve** (`PATCH /api/properties/:id/reserve`) | - HTTP `200 OK`<br>- Property updates to `Active Under Contract`, `isPublished: false`<br>- `property_reserved` audit log recorded |
| **TC-PROP-03** | Unassigned Agent tries to reserve another agent's listing | Property: `listAgentKey = 'agent-A'`<br>Actor: `'agent-B'` (`role: 'agent'`)<br>Action: `PATCH /api/properties/:id/reserve` | - HTTP `403 Forbidden`<br>- Error: `"Forbidden: You can only reserve listings assigned to you."`<br>- Property status and `isPublished` remain unchanged |
| **TC-PROP-04** | Batch reserve multiple listings in Broker portal | Selected: 2 `Active` listings<br>Action: Broker clicks **Set Reserved** in floating batch bar | - Both listings update to `Active Under Contract` and `isPublished: false`<br>- Toast: `"Updated 2 listings to \"RESERVED\""` |
| **TC-PROP-05** | Re-publish a Reserved listing back to Active | Property: `standardStatus = 'Active Under Contract'`, `isPublished = false`<br>Action: Broker updates status to `Active` (`Approve & Activate`) | - HTTP `200 OK`<br>- Property updates to `standardStatus: 'Active'`, `isPublished: true`<br>- Listing reappears in public `/properties` search |

---

## 2. Mark as Sold Validation & Gate Tests

| Test ID | Description | Test Data Input | Expected Output |
| :--- | :--- | :--- | :--- |
| **TC-SOLD-01** | Block direct `PUT /api/properties/:id` bypass to Sold | Endpoint: `PUT /api/properties/:id`<br>Body: `{ "standardStatus": "Closed", "status": "sold" }` | - HTTP `400 Bad Request`<br>- Error: `"Marking a property as Sold requires TCP, Developer, Client, and Proof of Transaction."`<br>- Property is NOT marked Sold |
| **TC-SOLD-02** | Reject Sold submission with TCP `<= 0` | Modal / `POST /api/properties/:id/mark-sold`:<br>`tcp: 0`, `developerName: "Ayala Land"`, `clientName: "Juan Dela Cruz"`, `proofOfTransactionUrl: "/api/drive/media/file-1"` | - Blocked on UI & API (`400 Bad Request`)<br>- Error: `"Total Contract Price (TCP) must be greater than zero."` |
| **TC-SOLD-03** | Reject Sold submission without Developer | Modal / `POST /api/properties/:id/mark-sold`:<br>`tcp: 25000000`, `developerName: ""`, `clientName: "Juan Dela Cruz"`, `proofOfTransactionUrl: "/api/drive/media/file-1"` | - Blocked on UI & API (`400 Bad Request`)<br>- Error: `"Please enter the developer name."` / `"Developer name is required."` |
| **TC-SOLD-04** | Reject Sold submission without Client (Buyer) | Modal / `POST /api/properties/:id/mark-sold`:<br>`tcp: 25000000`, `developerName: "Ayala Land"`, `clientName: ""`, `proofOfTransactionUrl: "/api/drive/media/file-1"` | - Blocked on UI & API (`400 Bad Request`)<br>- Error: `"Please enter the buyer (client) name."` / `"Client name is required."` |
| **TC-SOLD-05** | Reject Sold submission without Proof of Transaction | Modal / `POST /api/properties/:id/mark-sold`:<br>`tcp: 25000000`, `developerName: "Ayala Land"`, `clientName: "Juan Dela Cruz"`, `proofOfTransactionUrl: ""` | - Blocked on UI & API (`400 Bad Request`)<br>- Error: `"Please upload proof of transaction before marking this property as Sold."` |
| **TC-SOLD-06** | Reject oversized proof file (`> 15 MB`) | File: `contract.pdf` (`16 MB`) selected in `MarkSoldModal` | - Upload does not run<br>- Inline alert: `"Proof of transaction file must be 15 MB or smaller."` |
| **TC-SOLD-07** | Block multi-select batch **Set Sold** | Selected: 2 listings in `BrokerProperties`<br>Action: Click **Set Sold** in floating batch bar | - Blocked with toast: `"Select one property at a time to mark Sold (TCP and proof of transaction are required per listing)."` |

---

## 3. End-to-End Sold Execution & Sales Registry Sync Tests

| Test ID | Description | Test Data Input | Expected Output |
| :--- | :--- | :--- | :--- |
| **TC-E2E-01** | Mark `Active` or `Reserved` property as Sold with valid TCP, Developer, Client & Proof | Property: `Ayala Alabang Estate` (`Active`)<br>`tcp: 180000000`<br>`developerName: "Ayala Land Premier"`<br>`clientName: "Juan Dela Cruz"`<br>File: `deed-of-sale.pdf` (`1.2 MB`)<br>`notes: "Full payment verified"` | - Proof uploads via `POST /api/drive/upload` (`201 Created`)<br>- `POST /api/properties/:id/mark-sold` returns `200 OK`<br>- Property updates to `status: 'sold'`, `standardStatus: 'Closed'`, `isPublished: false`, `developerName: "Ayala Land Premier"`<br>- Listing is hidden from public `/properties`<br>- New `COMPLETED` row created in `public.sales` with `property_value: 180000000`, `developer_name: "Ayala Land Premier"`, `client_name: "Juan Dela Cruz"`, and `proof_of_transaction_url` |
| **TC-E2E-02** | Inspect Sold transaction in Broker Sales Registry | Navigate to **Broker Portal → Sales Registry**<br>Click **Inspect Record** on the newly sold property | - Inspection dialog shows:<br>  - Transaction Valuation: `₱180,000,000`<br>  - Purchasing Client: `Juan Dela Cruz`<br>  - Developer: `Ayala Land Premier`<br>  - Proof of Transaction: clickable link (`deed-of-sale.pdf`) opening the uploaded document |
| **TC-E2E-03** | Prevent marking an already-Sold property Sold again | Property: `standardStatus = 'Closed'`<br>Action: `POST /api/properties/:id/mark-sold` | - HTTP `400 Bad Request`<br>- Error: `"This property is already marked as Sold."`<br>- No duplicate row created in `public.sales` |
| **TC-E2E-04** | Prevent reserving an already-Sold property | Property: `standardStatus = 'Closed'`<br>Action: `PATCH /api/properties/:id/reserve` | - HTTP `400 Bad Request`<br>- Error: `"Sold properties cannot be moved back to Reserved."` |
