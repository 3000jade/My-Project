# Human Shelter Realty — Full Platform Traceability & Baseline Audit Matrix

**Plan:** [`docs/superpowers/plans/2026-12-10-functional-testing-and-ui-ux-verification.md`](../superpowers/plans/2026-12-10-functional-testing-and-ui-ux-verification.md)  
**Functional Spec:** [`docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`](../FUNCTIONAL_REQUIREMENTS_MATRIX.md) (`79` requirements)  
**UI/UX Spec:** [`docs/UI_UX_REQUIREMENTS_MATRIX.md`](../UI_UX_REQUIREMENTS_MATRIX.md) (`57` requirements)

---

## Baseline Execution Snapshot (2026-12-10)

| Check | Command | Result | Notes |
| :--- | :--- | :--- | :--- |
| Backend Vitest | `npm --prefix backend run test` | `94 passed / 11 failed (105 files)` · `519 / 530` tests | 11 failing assertions + 1 `EADDRINUSE :5000` in `inquiry-e2e-integration.test.ts` |
| Frontend Vitest | `npm --prefix frontend run test` | `101 passed / 60 failed / 1 skipped (162 files)` · `514 / 633` tests | Many pre-existing mock-drift & UI-copy-drift failures (e.g. `evaluateLicenseStatus`, CMS/Auth mocks) |
| Frontend ESLint | `npm --prefix frontend run lint` | `847 problems (8 errors, 839 warnings)` | 8 ESLint errors in `broker/*` files; 839 `design-guardrails/*` warnings |
| Monorepo Build | `npm run build` | `PASS` (exit code `0`) | `backend` (`tsc`) and `frontend` (`vite build` + legal prerender) both clean |

---

## Functional Requirements Traceability (`FR-1.1` – `FR-13.3`, Total: 79)

| Req ID | Feature | Backend Route / Service | Frontend Page / Component | Existing Test File(s) | Coverage Status | Planned Task |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `FR-1.1` | Edit Homepage Content | `/api/cms` (`cms.routes.ts`) | `AdminCmsPage.jsx` | `backend/tests/controllers/cms.controller.test.ts`, `frontend/tests/pages/portals/super-admin/AdminCmsPage.test.jsx` | Gap (FE test failing) | Task 5 |
| `FR-1.2` | Pre-Publication Live Preview | `/api/cms` | `AdminCmsPage.jsx` | `frontend/tests/e2e/live-preview-cms.spec.ts` | Covered | Task 5, Task 7 |
| `FR-1.3` | Edit About Us & Company Info | `/api/cms` | `AdminCmsPage.jsx`, `AboutPage.jsx` | `frontend/tests/pages/public/AboutAndContactCms.test.jsx`, `frontend/tests/components/ui/sections/PartnersAndAwardsCms.test.jsx` | Covered | Task 5 |
| `FR-1.4` | Mission & Vision Management | `/api/cms` | `AdminCmsPage.jsx`, `AboutPage.jsx` | `frontend/tests/components/cms/SecondaryPagesCmsEditors.test.jsx` | Covered | Task 5 |
| `FR-1.5` | Create & Edit Announcements | `/api/cms` | `AdminCmsPage.jsx` | `backend/tests/services/cms.service.test.ts`, `frontend/tests/AdminCmsPage.test.jsx` | Covered | Task 5 |
| `FR-1.6` | Preview, Publish & Unpublish Announcements | `/api/cms` | `AdminCmsPage.jsx` | `backend/tests/controllers/cms.controller.test.ts`, `frontend/tests/AdminCmsPage.test.jsx` | Covered | Task 5 |
| `FR-1.7` | Add, Edit & Delete FAQs | `/api/cms` | `AdminCmsPage.jsx` | `backend/tests/schemas/cms.schema.test.ts`, `frontend/tests/AdminCmsPage.test.jsx` | Covered | Task 5 |
| `FR-1.8` | Reorder FAQs | `/api/cms` | `AdminCmsPage.jsx` | `backend/tests/services/cms.service.test.ts` | Covered | Task 5 |
| `FR-1.9` | Manage Emails, Phones & Offices | `/api/cms` | `AdminCmsPage.jsx`, `ContactPage.jsx` | `frontend/tests/pages/public/AboutAndContactCms.test.jsx` | Gap (FE test failing) | Task 5 |
| `FR-1.10` | Manage Social Media Links | `/api/cms` | `AdminCmsPage.jsx`, `Footer.jsx` | `backend/tests/services/cms.service.test.ts` | Covered | Task 5 |
| `FR-1.11` | Upload & Replace Website Images | `/api/cms`, `/api/drive` | `AdminCmsPage.jsx` | `backend/tests/controllers/drive.controller.test.ts` | Covered | Task 5 |
| `FR-1.12` | Manage Real Estate Guides | `/api/cms` | `AdminCmsPage.jsx`, `GuidesPage.jsx` | `frontend/tests/components/cms/SecondaryPagesCmsEditors.test.jsx` | Covered | Task 5 |
| `FR-1.13` | Draft, Publish & Unpublish Control | `/api/cms` | `AdminCmsPage.jsx` | `backend/tests/services/cms.service.test.ts` | Covered | Task 5 |
| `FR-1.14` | Public Visitor Read-Only Access | `/api/cms` (public) | `Home.jsx`, `AboutPage.jsx`, `GuidesPage.jsx` | `backend/tests/controllers/cms.controller.test.ts` | Covered | Task 5 |
| `FR-2.1` | Email & Password Sign-Up / Login | `/api/auth` (`auth.routes.ts`) | `LoginPage.jsx`, `RegisterPage.jsx` | `backend/tests/controllers/auth.controller.test.ts`, `frontend/tests/pages/auth/LoginPage.test.jsx` | Gap (Lockout/FE drift) | Task 5 |
| `FR-2.2` | Google Sign-In | `/api/auth/google` | `GoogleAuthButton.jsx` | `backend/tests/controllers/googleAuth.controller.test.ts`, `backend/tests/services/googleAuth.service.test.ts` | Covered | Task 5 |
| `FR-2.3` | Email Verification (6-Digit Code) | `/api/auth` | `VerifyEmailPage.jsx`, `OtpInput.jsx` | `backend/tests/services/otp.service.test.ts`, `frontend/tests/components/auth/OtpInput.test.jsx`, `frontend/e2e/registration-otp.spec.ts` | Covered | Task 5, Task 7 |
| `FR-2.4` | Password Recovery | `/api/auth` | `ForgotPasswordPage.jsx`, `ResetPasswordPage.jsx` | `backend/tests/services/password-reset-email.test.ts`, `frontend/tests/pages/auth/ForgotPasswordPage.test.jsx` | Covered | Task 5 |
| `FR-2.5` | Role-Based Access & Auto Logout | `role.middleware.ts`, `session.service.ts` | `ProtectedRoute.jsx`, `SessionWatcher.jsx`, `SessionTimeoutModal.jsx` | `backend/tests/middleware/role.middleware.test.ts`, `frontend/tests/auth/SessionTimeoutModal.test.jsx`, `frontend/e2e/session-management.spec.ts` | Gap (1 BE test fail) | Task 5, Task 7 |
| `FR-2.6` | Profile & Photo Editing | `/api/profile` | `ClientProfile.jsx`, `AgentProfile.jsx`, `BrokerProfile.jsx` | `backend/tests/controllers/profile.controller.test.ts`, `frontend/tests/pages/portals/agent/AgentProfile.test.jsx` | Gap (FE mock drift) | Task 5 |
| `FR-2.7` | Dashboard Text Size & Density | `/api/profile` | `DashboardLayout.jsx` | `frontend/e2e/broker-dashboard-font-density.spec.ts`, `frontend/tests/scale.test.js` | Covered | Task 5, Task 7 |
| `FR-3.1` | Homepage Showcase | `/api/cms`, `/api/properties` | `Home.jsx` | `frontend/tests/ui/HomepageSectionsResponsive.test.jsx`, `frontend/tests/components/cms/homepageCmsDefaults.test.js` | Covered | Task 5 |
| `FR-3.2` | Property Search & Filters | `/api/properties` | `PropertiesPage.jsx` | `frontend/tests/pages/public/PropertiesPage.test.jsx`, `frontend/e2e/properties-page.spec.ts` | Covered | Task 5, Task 7 |
| `FR-3.3` | Interactive Property Map | `/api/maps`, `/api/properties` | `GooglePropertyMap.jsx` | `backend/tests/services/googleMaps.service.test.ts`, `frontend/tests/services/mapsService.test.js` | Covered | Task 5, Task 6 |
| `FR-3.4` | Property Detail Page | `/api/properties/:id` | `PropertyListingView.jsx` | `frontend/tests/pages/public/PropertyListingView.test.jsx`, `frontend/tests/amortization.test.js` | Covered | Task 5 |
| `FR-3.5` | Home Valuation Estimator | `/api/valuations` | `HomeValuation` components | `backend/src/routes/valuation.routes.ts` (no dedicated test file found) | Gap | Task 5 |
| `FR-3.6` | Company, Guides & Legal Pages | `/api/cms`, `/api/inquiries` | `AboutPage.jsx`, `GuidesPage.jsx`, `ContactPage.jsx`, `PrivacyPolicyPage.jsx`, `TermsOfServicePage.jsx` | `frontend/tests/pages/public/AboutAndContactCms.test.jsx`, `frontend/tests/ContactPage.test.jsx` | Gap (FE test failing) | Task 5 |
| `FR-4.1` | Multi-Step Listing Wizard | `/api/properties` | `BrokerCreateListings.jsx` | `frontend/tests/pages/portals/broker/BrokerCreateListings.test.jsx`, `frontend/e2e/house-and-lot-property-intake.spec.ts` | Covered | Task 5 |
| `FR-4.2` | Listing Inventory Console | `/api/properties` | `BrokerProperties.jsx` | `backend/tests/services/properties-data-table.test.ts`, `frontend/tests/pages/portals/broker/BrokerProperties.test.jsx` | Gap (1 BE test fail) | Task 5 |
| `FR-4.3` | Agent Assignment & Confirmation | `/api/properties` | `AgentAssignmentActionModal.jsx` | `backend/tests/services/property-assignment-confirmation.test.ts`, `frontend/e2e/property-agent-assignment-decoupling.spec.ts` | Covered | Task 5 |
| `FR-4.4` | Listing Edit Approval | `/api/properties` | `ProposalReviewDrawer.jsx`, `AgentProperties.jsx` | `backend/tests/controllers/property-edit-proposal.controller.test.ts`, `frontend/tests/pages/portals/agent/AgentProperties.test.jsx` | Covered | Task 5 |
| `FR-4.5` | Confidential Notes Protection | `property.service.ts` | `PropertyListingView.jsx` | `backend/tests/property.publicView.test.ts`, `backend/tests/services/property-security-audit.test.ts` | Covered | Task 5 |
| `FR-4.6` | Saved / Favorite Properties | `/api/properties` | `ClientSavedProperties.jsx` | `frontend/tests/pages/portals/client/ClientPortalPages.test.jsx` | Covered | Task 5 |
| `FR-5.1` | Subdivision & Lot Inventory | None mounted in `routes/index.ts` | None | None | Not Implemented | Task 4 |
| `FR-5.2` | Interactive Lot Map Editor | None mounted | None | None | Not Implemented | Task 4 |
| `FR-5.3` | AI-Assisted Lot Detection | None mounted | None | None | Not Implemented | Task 4 |
| `FR-5.4` | Pre-Publish Checks & Versioning | None mounted | None | None | Not Implemented | Task 4 |
| `FR-5.5` | Public Interactive Lot Viewer | None mounted | None | None | Not Implemented | Task 4 |
| `FR-5.6` | Bulk Listing Generation & Full Map | `/api/properties` (map only) | `BrokerFullViewMap.jsx` | `frontend/tests/pages/portals/broker/BrokerFullViewMap.test.jsx`, `frontend/tests/pages/portals/broker/BrokerFullViewMap.verification.test.jsx` | Partial (Full Map verified; bulk subdivision generation not implemented) | Task 4 |
| `FR-6.1` | Single-Use Agent Invitations | `/api/invitations` | `BrokerInviteModal.jsx`, `AgentRegisterPage.jsx` | `backend/tests/invitationRole.test.ts`, `backend/tests/services/invitation-concurrency.test.ts` | Gap (1 FE step-6 fail) | Task 5 |
| `FR-6.2` | Agent Roster & Permissions | `/api/agents` | `BrokerAgents.jsx`, `BrokerAgentEdit.jsx` | `backend/tests/controllers/agent-management.http.test.ts`, `frontend/tests/pages/portals/broker/BrokerAgents.test.jsx` | Covered | Task 5 |
| `FR-6.3` | PRC / DHSUD License Verification | `/api/agent-credentials` | `AgentCredentialDrawer` | `backend/tests/controllers/agentCredentials.controller.test.ts`, `backend/tests/services/agent-verification-rbac.test.ts` | Covered | Task 5 |
| `FR-6.4` | Availability & Online Status | `/api/agents` | `AvailabilitySchedulePanel.jsx` | `backend/tests/services/agentAvailability.service.test.ts`, `backend/tests/services/agentPresence.service.test.ts` | Covered | Task 5 |
| `FR-6.5` | Portfolio & Team Transfers | `/api/agents` | `BrokerAgents.jsx` | `backend/tests/agentTransferAndDeparture.test.ts` | Covered | Task 5 |
| `FR-7.1` | Inquiry Submission & Routing | `/api/inquiries` | `ContactInquiryForm.jsx`, `BrokerInquiries.jsx` | `backend/tests/controllers/inquiry.controller.test.ts`, `backend/tests/controllers/inquiry.cms-routing.test.ts` | Gap (1 BE slice fail) | Task 5 |
| `FR-7.2` | Live Messaging & Private Notes | `/api/inquiries` | `AgentInquiries.jsx`, `ClientInquiries.jsx` | `backend/tests/inquiry-live-comm.test.ts`, `frontend/tests/AgentInquiries.connection.test.jsx` | Covered | Task 5 |
| `FR-7.3` | AI Inquiry Summaries | `/api/inquiries` | `InquirySummaryModal.jsx` | `backend/tests/services/inquirySummary.service.test.ts` | Covered | Task 5 |
| `FR-7.4` | Public AI Chat & Live Handoff | `/api/chat` | `ChatWidget.jsx`, `ChatHandoffForm.jsx` | `backend/tests/controllers/chatLive.controller.test.ts`, `frontend/tests/ChatWidget.liveFlow.test.jsx` | Covered | Task 5 |
| `FR-7.5` | Email & WhatsApp Follow-Ups | `/api/mail`, `/api/whatsapp` | `InquiryConversationPanel.jsx` | `backend/tests/services/gmail.service.test.ts`, `backend/tests/controllers/whatsapp.controller.test.ts` | Covered | Task 5 |
| `FR-8.1` | Schedule Property Viewing | `/api/appointments` | `VisualSlotPicker.jsx`, `AppointmentsPanel.jsx` | `backend/tests/appointmentCalendarModule.test.ts`, `frontend/tests/AppointmentsPanel.test.jsx` | Covered | Task 5 |
| `FR-8.2` | Confirm, Reschedule & Cancel | `/api/appointments` | `ClientAppointments.jsx`, `AgentAppointments.jsx`, `BrokerAppointments.jsx` | `backend/tests/controllers/appointment.controller.test.ts` | Covered | Task 5 |
| `FR-8.3` | Public Approval Link | `/api/appointments` | `AppointmentApprovalPage.jsx` | `frontend/tests/VisualAppointmentComponents.test.jsx` | Covered | Task 5 |
| `FR-8.4` | Role-Scoped Viewing Calendar | `/api/appointments` | `AppointmentsPanel.jsx` | `backend/tests/appointmentCalendarModule.test.ts` | Covered | Task 5 |
| `FR-9.1` | Deal & Conveyance Logging | `/api/sales` | `BrokerSales.jsx` | `backend/tests/controllers/sale.controller.test.ts`, `frontend/tests/pages/portals/broker/BrokerSales.test.jsx` | Covered | Task 5 |
| `FR-9.2` | Commission Split Calculation | `/api/sales` | `BrokerSales.jsx` | `backend/tests/services/sales-pipeline-commission.test.ts` | Covered | Task 5 |
| `FR-9.3` | Sales Registry & Monitoring | `/api/sales` | `BrokerSales.jsx` | `backend/tests/salesMonitoring.service.test.ts`, `frontend/tests/salesExportUtils.test.js` | Covered | Task 5 |
| `FR-9.4` | Advanced Revenue Analytics | `/api/sales` | `BrokerSales.jsx` | `backend/tests/services/sales-pipeline-commission.test.ts` | Covered | Task 5 |
| `FR-10.1` | Sales Admin Overview Dashboard | `/api/sales-admin` | `SalesAdminDashboard.jsx` | None dedicated | Gap | Task 3, Task 4 |
| `FR-10.2` | Transaction & Reservation Review | `/api/sales-admin` | `SalesAdminTransactions.jsx`, `ReservationReviewSheet.jsx` | `backend/tests/controllers/salesAdmin.controller.test.ts`, `frontend/tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx` | Verified (Automated) | Task 3, Task 4 |
| `FR-10.3` | Sales Admin Analytics | `/api/sales-admin` | `SalesAdminAnalytics.jsx` | None dedicated | Gap | Task 3 |
| `FR-10.4` | Sales Admin Reports | `/api/sales-admin` | `SalesAdminReports.jsx` | None dedicated | Gap | Task 3 |
| `FR-10.5` | Communication & Notifications | `/api/sales-admin`, `/api/notifications` | `SalesAdminCommunication.jsx`, `SalesAdminNotifications.jsx` | None dedicated | Gap | Task 3 |
| `FR-11.1` | Role-Based Dashboards | `/api/dashboard` | `AgentDashboard.jsx`, `BrokerDashboard.jsx` | `frontend/tests/pages/portals/broker/BrokerDashboard.test.jsx` | Covered | Task 5 |
| `FR-11.2` | In-App Notification Center | `/api/notifications` | `BrokerNotifications.jsx`, `SalesAdminNotifications.jsx` | `backend/tests/controllers/notification.controller.test.ts`, `frontend/tests/pages/portals/broker/BrokerNotifications.test.jsx` | Covered | Task 5 |
| `FR-11.3` | Immutable Security Audit Log | `/api/audit-events` | `AdminAuditPage.jsx` | `backend/tests/services/audit.service.test.ts` | Covered | Task 5 |
| `FR-11.4` | Filtered Audit Console & Export | `/api/audit-events` | `AdminAuditPage.jsx` | `frontend/tests/pages/portals/super-admin/AdminAuditPage.test.jsx` | Covered | Task 5 |
| `FR-12.1` | User Overview Stats & Role Directory | `/api/admin` | `AdminUsersPage.jsx` | `backend/tests/admin.controller.test.ts`, `frontend/tests/pages/portals/super-admin/AdminUsersPage.test.jsx` | Covered | Task 5 |
| `FR-12.2` | Create Client & Practitioner Accounts | `/api/admin` | `AddClientModal.jsx`, `AddPractitionerModal.jsx` | `backend/tests/admin.controller.test.ts` | Covered | Task 5 |
| `FR-12.3` | Edit Sales Admin Credentials | `/api/admin` | `EditSalesAdminCredentialsModal.jsx` | `backend/tests/admin.controller.test.ts` | Covered | Task 5 |
| `FR-12.4` | Broker Workspace & Agent Credential Inspection | `/api/admin` | `AdminUsersPage.jsx` | `backend/tests/admin.controller.test.ts` | Covered | Task 5 |
| `FR-12.5` | Inactive Account Email Correction | `/api/admin` | `ChangeAccountEmailModal.jsx` | `frontend/tests/components/auth/ChangeAccountEmailModal.test.jsx` | Covered | Task 5 |
| `FR-12.6` | Reason-Gated Suspend, Archive & Permanent Delete | `/api/admin` | `UserActionConfirmationModal.jsx` | `backend/tests/accountDeletion.service.test.ts` | Covered | Task 5 |
| `FR-12.7` | Safe Role Change with Pre-Flight Check & Built-In Handoff | `/api/admin/users/:id/role*` | `RolePermissionEditor.jsx`, `UserActionConfirmationModal.jsx` | `backend/tests/services/roleChangeSafety.preview.test.ts`, `backend/tests/services/roleChangeSafety.execute.test.ts`, `backend/tests/routes/adminRoleChange.integration.test.ts` | Verified (Automated) | Task 7 (Live `TC-19`) |
| `FR-12.8` | Safe Agent Promotion Setup | `/api/admin/users/:id/role*` | `UserActionConfirmationModal.jsx` | `frontend/tests/components/UserActionConfirmationModal.roleChange.test.jsx` | Verified (Automated) | Task 7 (Live `TC-19`) |
| `FR-12.9` | Automatic Session Revocation & Role-Change Notifications | `/api/admin/users/:id/role` | `AdminUsersPage.jsx` | `backend/tests/routes/adminRoleChange.integration.test.ts` | Verified (Automated) | Task 7 (Live `TC-19`) |
| `FR-12.10` | Active Session Administration & Real-Time Live Updates | `/api/admin/sessions`, `adminUsersWs.service.ts` | `AdminSessionManagementPanel.jsx`, `useAdminUsersSocket.js` | `backend/tests/controllers/admin-sessions.test.ts`, `backend/tests/adminUsersWs.service.test.ts`, `frontend/tests/components/auth/AdminSessionManagementPanel.test.jsx` | Covered | Task 5 |
| `FR-13.1` | Central Data Management | `/api/data-management` | `AdminDataManagementPage.jsx` | `backend/tests/dataManagement.service.test.ts`, `frontend/tests/pages/portals/super-admin/AdminDataManagementPage.test.jsx` | Covered | Task 5 |
| `FR-13.2` | Media Upload & Streaming | `/api/drive` | Media uploaders | `backend/tests/controllers/drive.controller.test.ts`, `backend/tests/services/googleDrive.service.test.ts` | Covered | Task 5 |
| `FR-13.3` | System Health Check | `/api/health` | Health indicator | None dedicated | Gap | Task 3 |

---

## UI/UX Requirements Traceability (`UX-0.1` – `UX-13.3`, Total: 57)

| UX ID | Category | Applies To | Existing Test / Lint Check | Coverage Status | Planned Task |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `UX-0.1` | Visual Design & Brand Consistency | All Pages | `frontend/tests/designGuardrails.test.js`, `npm run lint` | Gap (839 lint warnings) | Task 2 |
| `UX-0.2` | Typography & Readability | All Pages | None automated for `Figtree` / `font-size: 100%` | Gap | Task 2, Task 6 |
| `UX-0.3` | Layout & Responsiveness | All Pages | `frontend/tests/ui/HomepageSectionsResponsive.test.jsx` (partial) | Gap (no cross-route E2E) | Task 6 |
| `UX-0.4` | Navigation & Information Hierarchy | All Portals & Public | Manual / `DashboardHeader` | Gap | Task 6, Task 7 |
| `UX-0.5` | Interaction, Feedback & Error Prevention | All Interactive Controls | Component-level tests | Gap | Task 4, Task 7 |
| `UX-0.6` | UI State Coverage | All Data Views | `frontend/e2e/broker-skeleton-loading.spec.ts` (partial) | Gap | Task 4, Task 6 |
| `UX-0.7` | Accessibility & Inclusion (WCAG AA) | All Pages | `design-guardrails/no-unpaired-outline-none`, `require-reduced-motion-safe` | Gap (no E2E Tab/aria-label check) | Task 2, Task 6 |
| `UX-0.8` | UX Copy & Clarity | All Forms & UI | `design-guardrails/no-slash-labels`, `frontend/tests/uiLabels.test.js` | Covered | Task 2 |
| `UX-1.1` | Interaction, Feedback & Error Prevention | Admin CMS Editor | `frontend/tests/AdminCmsPage.test.jsx` | Covered | Task 5 |
| `UX-1.2` | Layout & Responsiveness | Pre-Publication Live Preview | `frontend/tests/e2e/live-preview-cms.spec.ts` | Covered | Task 7 |
| `UX-1.3` | Accessibility & Inclusion | FAQ Reordering & Image Uploads | `frontend/tests/AdminCmsPage.test.jsx` | Covered | Task 5 |
| `UX-1.4` | UI State Coverage | Announcements & Guides Lists | `frontend/tests/pages/portals/super-admin/AdminCmsPage.test.jsx` | Gap (FE test failing) | Task 5 |
| `UX-2.1` | Interaction, Feedback & Error Prevention | Login, Sign-Up & Password Reset | `frontend/tests/pages/auth/LoginPage.test.jsx` | Covered | Task 5 |
| `UX-2.2` | Accessibility & Inclusion | 6-Digit OTP Verification | `frontend/tests/components/auth/OtpInput.test.jsx` | Covered | Task 5 |
| `UX-2.3` | Interaction, Feedback & Error Prevention | 15-Minute Idle Timeout Modal | `frontend/tests/auth/SessionTimeoutModal.test.jsx` | Covered | Task 5 |
| `UX-2.4` | Typography & Readability | Profile & Density Controls | `frontend/e2e/broker-dashboard-font-density.spec.ts` | Covered | Task 7 |
| `UX-3.1` | Layout & Responsiveness | Property Search & Filter Bar | `frontend/e2e/properties-page.spec.ts` | Gap (`375px` E2E) | Task 6 |
| `UX-3.2` | Visual Design & Brand Consistency | Interactive Property Map | None automated for `z-index` isolation | Gap | Task 6 |
| `UX-3.3` | Typography & Readability | Property Cards & Detail Page | `frontend/tests/pages/public/PropertyListingView.test.jsx` | Covered | Task 5 |
| `UX-3.4` | UX Copy & Clarity | Valuation & Loan Calculators | `frontend/tests/amortization.test.js` | Covered | Task 5 |
| `UX-4.1` | UX Copy & Clarity | Multi-Step Listing Wizard | `frontend/tests/pages/portals/broker/BrokerCreateListings.test.jsx` | Covered | Task 5 |
| `UX-4.2` | Interaction, Feedback & Error Prevention | Wizard Counters & Publish Checklist | `frontend/tests/pages/portals/broker/BrokerCreateListings.test.jsx` | Covered | Task 5 |
| `UX-4.3` | Navigation & Information Hierarchy | Broker Inventory Console | `frontend/tests/pages/portals/broker/BrokerProperties.test.jsx` | Covered | Task 5 |
| `UX-4.4` | Visual Design & Brand Consistency | Listing Edit Approval & Confidential Notes | `frontend/tests/pages/portals/agent/AgentProperties.test.jsx` | Covered | Task 5 |
| `UX-4.5` | UI State Coverage | Client Saved Properties | `frontend/tests/pages/portals/client/ClientPortalPages.test.jsx` | Covered | Task 5 |
| `UX-5.1` | Layout & Responsiveness | Subdivision Map Editor / Full Map | `frontend/tests/pages/portals/broker/BrokerFullViewMap.test.jsx` | Partial | Task 4 |
| `UX-5.2` | Interaction, Feedback & Error Prevention | Autosave, Undo/Redo & Pre-Publish Checks | None | Not Implemented | Task 4 |
| `UX-5.3` | Visual Design & Brand Consistency | Public Interactive Lot Viewer | None | Not Implemented | Task 4 |
| `UX-5.4` | UI State Coverage | Empty Editor & Sample Preset | None | Not Implemented | Task 4 |
| `UX-6.1` | UX Copy & Clarity | Agent Invitations | `frontend/tests/pages/portals/broker/BrokerAgents.test.jsx` | Covered | Task 5 |
| `UX-6.2` | Visual Design & Brand Consistency | PRC / DHSUD License Review | `frontend/tests/pages/portals/broker/BrokerAgentDetail.test.jsx` | Covered | Task 5 |
| `UX-6.3` | Interaction, Feedback & Error Prevention | Portfolio & Team Transfers | `frontend/tests/pages/portals/broker/BrokerAgents.test.jsx` | Covered | Task 5 |
| `UX-6.4` | Accessibility & Inclusion | Agent Availability & Blackout Dates | `frontend/tests/AvailabilitySchedulePanel.test.jsx` | Covered | Task 5 |
| `UX-7.1` | Layout & Responsiveness | Inquiry Inbox Split View | `frontend/tests/pages/portals/InquiryRoleParity.test.jsx` | Covered | Task 5 |
| `UX-7.2` | Visual Design & Brand Consistency | Public Replies vs. Private Internal Notes | `frontend/tests/pages/inquiry-communication-session.test.jsx` | Covered | Task 5 |
| `UX-7.3` | Interaction, Feedback & Error Prevention | Typing Indicator & AI Summaries | `frontend/tests/AgentInquiries.connection.test.jsx` | Covered | Task 5 |
| `UX-7.4` | Accessibility & Inclusion | Public AI Chat Widget | `frontend/tests/modules/Chat/ChatWidget.test.jsx` | Covered | Task 5 |
| `UX-8.1` | Interaction, Feedback & Error Prevention | Viewing Slot Picker | `frontend/tests/AppointmentsPanel.test.jsx` | Covered | Task 5 |
| `UX-8.2` | Visual Design & Brand Consistency | Role-Scoped Calendar | `frontend/tests/VisualAppointmentComponents.test.jsx` | Covered | Task 5 |
| `UX-8.3` | UX Copy & Clarity | Public Approval Link | `frontend/tests/VisualAppointmentComponents.test.jsx` | Covered | Task 5 |
| `UX-9.1` | Typography & Readability | Sales Registry & Commission Splits | `frontend/tests/pages/portals/broker/BrokerSales.test.jsx` | Covered | Task 5 |
| `UX-9.2` | Interaction, Feedback & Error Prevention | Deal Stage Transitions | `frontend/tests/pages/portals/broker/BrokerSales.test.jsx` | Covered | Task 5 |
| `UX-9.3` | Visual Design & Brand Consistency | Revenue Analytics Charts | `frontend/tests/pages/portals/broker/BrokerSales.test.jsx` | Covered | Task 5 |
| `UX-10.1` | Layout & Responsiveness | Sales Admin Bento Workspace | `frontend/tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx` | Verified (Automated) | Task 4, Task 7 |
| `UX-10.2` | Interaction, Feedback & Error Prevention | Reservation Approve / Reject Actions | `frontend/tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx` | Verified (Automated) | Task 4, Task 7 |
| `UX-10.3` | UI State Coverage | Sales Admin Reports & Alerts | `frontend/tests/pages/portals/sales-admin/SalesAdminTransactions.test.jsx` | Verified (Automated) | Task 4, Task 7 |
| `UX-11.1` | Visual Design & Brand Consistency | Portal KPI Strips (`KpiCard`) | `frontend/tests/pages/portals/broker/BrokerDashboard.test.jsx` | Covered | Task 5 |
| `UX-11.2` | Interaction, Feedback & Error Prevention | Notification Center | `frontend/tests/pages/portals/broker/BrokerNotifications.test.jsx` | Covered | Task 5 |
| `UX-11.3` | Layout & Responsiveness | Security Audit Console (`/admin/audit`) | `frontend/tests/pages/portals/super-admin/AdminAuditPage.test.jsx` | Covered | Task 5 |
| `UX-11.4` | UX Copy & Clarity | Audit Event Details | `frontend/tests/pages/portals/super-admin/AdminAuditPage.test.jsx` | Covered | Task 5 |
| `UX-12.1` | Navigation & Information Hierarchy | Admin Users & Sessions Console | `frontend/tests/pages/portals/super-admin/AdminUsersPage.test.jsx` | Covered | Task 5 |
| `UX-12.2` | Interaction, Feedback & Error Prevention | Guided Role-Change Modal | `frontend/tests/components/UserActionConfirmationModal.roleChange.test.jsx` | Verified (Automated) | Task 7 |
| `UX-12.3` | Interaction, Feedback & Error Prevention | Suspend, Archive, Delete & Email Correction | `frontend/tests/components/auth/ChangeAccountEmailModal.test.jsx` | Covered | Task 5 |
| `UX-12.4` | UI State Coverage | Active Sessions & Live Updates | `frontend/tests/components/auth/AdminSessionManagementPanel.test.jsx` | Covered | Task 5 |
| `UX-13.1` | Interaction, Feedback & Error Prevention | Central Data Management | `frontend/tests/pages/portals/super-admin/AdminDataManagementPage.test.jsx` | Covered | Task 5 |
| `UX-13.2` | UI State Coverage | Media Upload & Streaming | `frontend/tests/pages/portals/broker/BrokerCreateListings.test.jsx` | Covered | Task 5 |
| `UX-13.3` | UX Copy & Clarity | System Health Status | None dedicated | Gap | Task 3, Task 7 |
