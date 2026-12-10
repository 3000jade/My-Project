# Module 10: Dashboards, Notifications & Audit Trail (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-10`
* **Purpose:** Give each role a tailored operational dashboard, deliver timely in-app notifications for workflow events, and preserve a tamper-resistant audit trail of sensitive actions.
* **Primary Roles:** Client, Agent, Broker, Super Admin
* **Frontend Screens:** [ClientDashboard.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/client/ClientDashboard.jsx), [AgentDashboard.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/agent/AgentDashboard.jsx), [BrokerDashboard.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerDashboard.jsx), [BrokerNotifications.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerNotifications.jsx), [AdminAuditPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/super-admin/AdminAuditPage.jsx)
* **Backend Routes:** [dashboard.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/dashboard.routes.ts), [notification.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/notification.routes.ts), [audit.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/audit.routes.ts)

---

## Role-Based Access Matrix

| Role | View Own Role Dashboard | Read / Mark Own Notifications | View System Audit Logs | Modify / Delete Audit Logs |
| :--- | :---: | :---: | :---: | :---: |
| **Client** | Client Dashboard | Yes (own) | No | No |
| **Agent** | Agent Dashboard | Yes (own) | No | No |
| **Broker** | Broker Dashboard | Yes (own) | Yes (Brokerage scope) | No (Immutable) |
| **Super Admin** | Admin Oversight | Yes (own) | Yes (Full scope) | No (Immutable) |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-10.1** | Role-Based KPI Dashboards | Client, Agent, Broker | Each signed-in role must see a tailored summary dashboard displaying relevant KPIs (saved homes, active listings, open inquiries, upcoming viewings, sales volume). | Portal home navigation (`GET /api/dashboard/*`). | Accurate, role-scoped metrics and recent activity lists rendered cleanly. | Completeness, Appropriateness | Performance Efficiency (Time Behaviour), Usability (Learnability) | Metrics match underlying records; loading skeletons display while fetching. |
| **FR-10.2** | In-App Notification Center | Client, Agent, Broker, Super Admin | Users must receive notifications for key events (assignments, new messages, approval decisions, appointments) and be able to mark single or all items as read. | Workflow event trigger or Mark Read action in `BrokerNotifications.jsx` / header bell. | Unread badge count updates accurately and notifications persist read state. | Completeness, Correctness | Reliability (Availability), Usability (Operability) | Users only receive and read their own notifications (`notification-queue.test.ts`). |
| **FR-10.3** | Immutable Audit Trail | Super Admin (Full Portal), Broker (Listing Audit Modal) | Sensitive actions (agent verification, property approvals, role changes, email updates, communications) must be automatically logged with actor, timestamp, entity, and change metadata, and be filterable and exportable in `AdminAuditPage.jsx` (`/admin/audit`). | Audited backend service operation or filter query in `AdminAuditPage.jsx`. | Append-only audit entries stored and searchable; no update/delete endpoints exposed. | Completeness, Correctness | Security (Accountability, Non-repudiation, Integrity) | Audit entries record actor ID and action accurately (`audit.service.test.ts`, `AdminAuditPage.test.jsx`); non-broker/admin access returns `403`. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Security:** Append-only audit logs guarantee non-repudiation and accountability; notification endpoints strictly scope queries to `req.user.id`.
* **Performance Efficiency:** Dashboard queries aggregate metrics server-side to minimize client payload size.
* **Usability:** Consistent `DashboardHeader`, `BentoGrid`, and status badges follow `DESIGN.md`.
