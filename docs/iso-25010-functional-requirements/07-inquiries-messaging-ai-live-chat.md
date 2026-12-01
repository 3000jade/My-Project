# Module 07: Inquiries, Messaging & AI Live Chat (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-07`
* **Purpose:** Capture buyer inquiries, route leads to available agents, support real-time two-way messaging with internal notes and AI summaries, and provide a public AI chat assistant with live-agent handoff and Email/WhatsApp outreach.
* **Primary Roles:** Visitor, Client, Agent, Broker
* **Frontend Screens:** [ClientInquiries.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/client/ClientInquiries.jsx), [ClientInquiryDetail.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/client/ClientInquiryDetail.jsx), [AgentInquiries.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/agent/AgentInquiries.jsx), [AgentInquiryDetail.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/agent/AgentInquiryDetail.jsx), [BrokerInquiries.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerInquiries.jsx), [BrokerInquiryDetail.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerInquiryDetail.jsx), [InquiryMessagesPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/InquiryMessagesPage.jsx), `ChatWidget` in [App.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/App.jsx)
* **Backend Routes:** [inquiry.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/inquiry.routes.ts), [chat.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/chat.routes.ts), [mail.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/mail.routes.ts), [whatsapp.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/whatsapp.routes.ts)

---

## Role-Based Access Matrix

| Role | Submit Inquiry / Use AI Chat | View Own Inquiries & Reply | Add Internal Notes | Reassign / Oversee All Inquiries | Send Email / WhatsApp |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Visitor** | Yes | No | No | No | No |
| **Client** | Yes | Yes (own only) | No | No | No |
| **Agent** | No | Yes (assigned only) | Yes | No | Yes (assigned) |
| **Broker** | No | Yes (all team) | Yes | Yes | Yes |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-07.1** | Inquiry Submission & Routing | Visitor, Client, Broker | Buyers must be able to submit inquiries on properties or contact pages, automatically routing leads to the assigned/available agent. | Inquiry form submitted. | Inquiry record created, agent notified, and lead visible in agent/broker portals. | Completeness, Correctness | Reliability (Availability), Performance Efficiency | Inquiries always link to valid property/user context and notify the assigned agent. |
| **FR-07.2** | Real-Time Messaging & Internal Notes | Client, Agent, Broker | Participants must exchange live messages via Server-Sent Events (SSE), while agents/brokers can record private internal notes hidden from clients. | Message or internal note posted in `InquiryConversationPanel`. | Live message delivered instantly via `inquiryStream.ts`; internal notes never exposed to clients. | Completeness, Correctness | Security (Confidentiality), Performance Efficiency (Time Behaviour) | Client API response strictly excludes internal notes; SSE delivers messages without refresh. |
| **FR-07.3** | AI Inquiry Summarization | Agent, Broker | Agents and brokers must be able to view concise AI-generated summaries of long inquiry threads. | Summary request on inquiry detail screen. | Structured summary generated via `inquirySummary.service.ts`. | Appropriateness | Usability (Learnability), Reliability (Fault Tolerance) | Graceful fallback returned if AI service is temporarily unavailable. |
| **FR-07.4** | Public AI Chat Assistant & Live Handoff | Visitor, Buyer, Agent | Visitors must be able to ask property questions in `ChatWidget` (backed by guardrails and listing search tools) and seamlessly request handoff to a live online agent. | Chat prompt or "Talk to Agent" request in `ChatWidget`. | Accurate, on-topic real estate answer or live agent routing via `liveAgentRouting.service.ts`. | Completeness, Appropriateness | Security (Integrity), Usability (Operability) | Prompt injection / off-topic prompts blocked by `chatGuardrails.service.ts`; handoff routes to online agent. |
| **FR-07.5** | Email (Gmail) & WhatsApp Outreach | Agent, Broker | Authorized staff must be able to send structured email templates or WhatsApp follow-ups tied to customer inquiries. | Outbound send action via `mail.routes.ts` or `whatsapp.routes.ts`. | Message dispatched and communication event logged for audit. | Completeness | Compatibility (Interoperability), Security (Accountability) | Invalid recipients rejected; delivery failures reported cleanly without crashing. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Security:** Guardrails (`chatGuardrails.service.ts`) protect the AI assistant; strict inquiry ownership checks isolate client threads and hide internal notes.
* **Performance Efficiency:** SSE streaming (`inquiryStream.ts`) enables real-time updates without heavy polling.
* **Compatibility:** Integrates Gmail API and WhatsApp messaging cleanly alongside in-app chat.
