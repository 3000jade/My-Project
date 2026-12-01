# Module 06: Agent Management, Invitations & Credentials (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-06`
* **Purpose:** Onboard real estate agents through secure email invitations, manage their biodata, branch assignments, permissions, availability, and team transfers, and verify PRC license credentials.
* **Primary Roles:** Broker, Agent
* **Frontend Screens:** [BrokerAgents.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerAgents.jsx), [BrokerAgentDetail.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerAgentDetail.jsx), [BrokerAgentEdit.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerAgentEdit.jsx), [AgentRegisterPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/auth/AgentRegisterPage.jsx), [AgentProfile.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/agent/AgentProfile.jsx)
* **Backend Routes:** [agent.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/agent.routes.ts), [invitation.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/invitation.routes.ts), [agentCredentials.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/agentCredentials.routes.ts)

---

## Role-Based Access Matrix

| Role | Send / Resend Agent Invitations | Complete Agent Onboarding | Edit Agent Permissions / Branch | Upload PRC Credentials | Approve / Reject Credentials |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Visitor / Client** | No | With valid invite token only | No | No | No |
| **Agent** | No | Yes (own invite) | View own only | Yes (own docs) | No |
| **Broker** | Yes | No | Yes (managed team) | View / Assist | Yes |
| **Super Admin** | Yes | No | Yes | View | Yes |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-06.1** | Secure Agent Invitations & Atomic Claim | Broker (Send), Invited Agent (Claim) | Brokers must be able to invite agents by email and resend pending invites; each invite token must be claimable only once atomically. | Invite email submitted in `BrokerAgents.jsx`; token claimed in `AgentRegisterPage.jsx`. | Single-use invitation token emailed and claimed atomically without race-condition duplicates. | Completeness, Correctness | Security (Authenticity, Integrity), Reliability (Fault Tolerance) | Concurrent claim attempts on the same token succeed only once (`invitation-concurrency.test.ts`). |
| **FR-06.2** | Agent Biodata, Branches & Permissions | Broker | Brokers must be able to view and edit agent profiles, branch assignments, granular permissions, and account status (Active / Suspended). | Form submission in `BrokerAgentEdit.jsx`. | Agent metadata and permissions saved and audited. | Completeness, Correctness | Security (Accountability, Confidentiality), Usability (Operability) | Permission changes take effect immediately on agent API calls. |
| **FR-06.3** | PRC Credentials Upload & Verification | Agent (Upload), Broker (Verify) | Agents must be able to upload license/credential documents, and brokers must review and approve/reject them to unlock listing eligibility. | Document upload via `agentCredentials.routes.ts`; broker verification action. | Verification status synced (`PENDING` -> `VERIFIED` / `REJECTED`) and eligibility checked before property assignment. | Completeness, Correctness | Security (Authenticity, Non-repudiation), Reliability | Unverified agents fail `agentEligibility.service.ts` checks (`agent-verification-rbac.test.ts`). |
| **FR-06.4** | Availability, Presence & Team Transfers | Agent, Broker | The system must track agent online presence and working availability slots, and allow brokers to transfer agents between teams or branches safely. | Presence heartbeat, availability schedule edit, or broker transfer action. | Accurate availability fed into lead routing and appointment booking; transfers preserve audit history. | Appropriateness, Correctness | Reliability (Availability), Security (Accountability) | Offline or unavailable agents are skipped by live routing (`agentPresence.service.test.ts`). |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Security:** Atomic invitation claim prevents token replay; RBAC prevents agents from self-verifying credentials.
* **Reliability:** Comprehensive unit test coverage across `agentEligibility`, `agentAvailability`, `agentPresence`, `agentCredentials`, and invitation concurrency.
* **Maintainability:** Split into focused services (`agent.service.ts`, `agentTeam.service.ts`, `agentTransfer.service.ts`, `agentCredentials.service.ts`).
