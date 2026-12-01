# Module 01: Authentication, Sessions & Profiles (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-01`
* **Purpose:** Securely sign users up, verify their identity, enforce role-based portal access, manage active login sessions, and let users maintain their personal profile.
* **Primary Roles:** Visitor, Client, Agent, Broker, Super Admin
* **Frontend Screens:** [LoginPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/auth/LoginPage.jsx), [RegisterPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/auth/RegisterPage.jsx), [VerifyEmailPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/auth/VerifyEmailPage.jsx), [ForgotPasswordPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/auth/ForgotPasswordPage.jsx), [ResetPasswordPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/auth/ResetPasswordPage.jsx), [ClientProfile.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/client/ClientProfile.jsx), [AgentProfile.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/agent/AgentProfile.jsx), [BrokerProfile.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerProfile.jsx)
* **Backend Routes:** [auth.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/auth.routes.ts), [profile.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/profile.routes.ts)

---

## Role-Based Access Matrix

| Role | Register / Login | Email OTP & Password Reset | View / Edit Own Profile | Manage Own Sessions | Access Other Role Portals |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Visitor** | Yes | Yes | No | No | No |
| **Client** | Yes | Yes | Yes | Yes | No (Client only) |
| **Agent** | Yes | Yes | Yes | Yes | No (Agent only) |
| **Broker** | Yes | Yes | Yes | Yes | No (Broker only) |
| **Super Admin** | Yes | Yes | Yes | Yes | Admin + CMS Studio |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-01.1** | Email & Password Sign-Up / Login | Visitor, Client, Agent, Broker, Super Admin | Users must be able to create an account or sign in using a valid email and password. | Email, password, and registration fields submitted via login/register form. | Authenticated session token issued and user redirected to their role's dashboard. | Completeness, Correctness | Security (Authenticity, Confidentiality), Usability (Error Protection) | Valid credentials succeed (`200`/`201`); invalid password returns `401` without leaking whether the email exists. |
| **FR-01.2** | Google OAuth Sign-In | Visitor, Client, Agent, Broker | Users must be able to sign in or register using their Google account. | Google Identity credential token returned from Google sign-in button. | Backend verifies token, links or creates profile, and establishes a session. | Appropriateness, Correctness | Security (Authenticity), Compatibility (Interoperability) | Valid Google token logs user in; tampered or expired token is rejected (`401`). |
| **FR-01.3** | Email OTP Verification | Visitor, Client, Agent | New accounts must verify ownership of their email using a one-time passcode before full access. | 6-digit OTP entered on `VerifyEmailPage`. | Email marked verified and expired/reused codes rejected. | Correctness, Completeness | Security (Integrity, Authenticity) | Valid OTP verifies account once; expired or wrong OTP returns clear error. |
| **FR-01.4** | Password Recovery | All Users | Users who forget their password must be able to request a reset link and set a new password. | Email submitted on `ForgotPasswordPage`, then new password + token on `ResetPasswordPage`. | Password updated securely and previous reset tokens invalidated. | Completeness, Appropriateness | Security (Confidentiality, Integrity), Usability (Error Protection) | Reset works with valid token; reused or expired token returns `400`/`401`. |
| **FR-01.5** | Role-Based Portal Guard & Sessions | Client, Agent, Broker, Super Admin | The system must enforce role-based route protection and revoke/expire inactive or logged-out sessions. | Protected API call or portal navigation with session token. | Authorized role proceeds; unauthorized role receives `403` or redirect to `/unauthorized`. | Correctness | Security (Confidentiality, Accountability), Reliability (Availability) | Client token calling `/api/cms/admin/*` or broker endpoints returns `403`. |
| **FR-01.6** | Profile & Avatar Management | Client, Agent, Broker, Super Admin | Signed-in users must be able to view and update their display name, phone number, and profile photo. | Profile form submission or avatar upload. | Updated profile saved and reflected immediately in header and portal pages. | Completeness, Appropriateness | Usability (Operability), Security (Integrity) | Updated fields persist after page reload; invalid file types rejected. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Security:** Passwords hashed, JWT/session tokens validated on every protected route, rate limiting on auth endpoints (`rateLimiter.middleware.ts`), and strict role middleware (`role.middleware.ts`).
* **Usability:** Clear inline form validation and plain-English error messages (`SmartAuthFlow.jsx`).
* **Reliability:** Session watcher gracefully handles expired tokens by redirecting to login without crashing.
