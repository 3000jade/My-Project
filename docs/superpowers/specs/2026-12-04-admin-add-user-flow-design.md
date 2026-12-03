# Admin User Management: Add Broker, Agent, and Admin Flow

**Date:** 2026-12-04  
**Status:** Approved Design — Ready for Implementation Plan  
**Scope:** Super Admin User Management (`AdminUsersPage` / `RolePermissionEditor`), Backend Admin User Creation (`POST /api/admin/users`), and Role-Aware Invitation & Onboarding (`InvitationService`, `AgentRegistrationService`, `AgentRegisterPage`)

---

## 1. Goal

Allow Super Admins on the **User Management** screen (`frontend/src/pages/portals/super-admin/AdminUsersPage.jsx` -> `frontend/src/components/auth/RolePermissionEditor.jsx`) to add a new **Broker**, **Agent**, or **Admin** using a familiar **Add User** button patterned after the Broker Portal's **Add Agent** flow (`AddAgentModal.jsx`).

Admins can choose either:
1. **Create Account (Quick Add):** Create the user immediately with an auto-generated temporary password that is emailed to the user and shown once to the Admin with a copy button.
2. **Send Invite (Self-Onboarding):** Send a 72-hour single-use email invitation link so the invited Broker, Agent, or Admin can complete their own signup.

---

## 2. Frontend Design

### 2.1 Entry Point in `RolePermissionEditor.jsx`
- Add a primary teal **Add User** button (`bg-primary hover:bg-primary-hover text-white` using shadcn `Button` from `@/components/ui/button` and `UserPlus` icon) in the top-right header action bar next to **Refresh**.
- Clicking **Add User** opens `AddUserModal`.
- On successful user creation or invite dispatch, refresh both `fetchUsers()` and `fetchStats()`, and show confirmation feedback via `AuthFeedback`.

### 2.2 New Component: `frontend/src/components/auth/AddUserModal.jsx`
Built with `DashboardModal` and shadcn primitives (`Button`, `Input`, `Field`, `FieldLabel`, `Badge`, `Alert`, `AlertDescription`) following `DESIGN.md` tokens and 8px spacing.

#### Mode 1: `choose` (Default)
Two side-by-side interactive cards matching `AddAgentModal`:
- **Create Account** (`Quick Add` badge) — "Enter the user's details and create their account right away with a temporary password."
- **Send Invite** (`Self-Onboarding` badge) — "Send a 72-hour email sign-up link so they can set their own password and profile."

#### Mode 2: `create` (Direct Account Creation)
- **Role selector** (required, segmented buttons or select): `Broker`, `Agent`, `Admin`.
- **Common fields (all roles):**
  - Full Name (required)
  - Email Address (required)
  - Phone Number (required)
- **Role-conditional fields:**
  - `broker`: Optional PRC Broker License Number (`prc_license_no`).
  - `agent`: Optional PRC License Number (`prc_license_no`), plus optional listing permission toggles (`can_create_listings`, `can_edit_listings`).
  - `admin`: No extra license or listing fields.
- **Submission:** Calls `POST /api/admin/users`.
- **One-Time Password Result View (`created` state):**
  - Displays the created user's name, email, role badge, and the generated temporary password in a copyable box with a **Copy Password** button.
  - Clearly indicates whether the welcome email was sent (`emailSent: true`) or failed (`emailSent: false` — prompting the Admin to share the temporary password manually).
  - Closes cleanly via a **Done** button (password is cleared from component state on close).

#### Mode 3: `invite` (72-Hour Email Invite)
- **Role selector** (required): `Broker`, `Agent`, `Admin`.
- **Fields:**
  - Email Address (required)
  - Brokerage / Branch Name (shown for `broker` and `agent`, defaults to `Human Shelter Realty Manila`)
  - Optional Welcome Note (`message`)
- **Submission:** Calls `invitationService.createInvitation({ email, role, brokerAgency, message, allowReissue })`.
- **Duplicate active invite handling:** If an active pending invitation already exists for that email, displays an inline **Re-issue Invite** action (same behavior as `AddAgentModal` / `BrokerInviteModal`).
- **Delivery failure handling:** If the invite record is created but email delivery fails, displays an inline warning with a copyable invite URL fallback if returned, or instructs the Admin to resend.

### 2.3 Role-Aware Invite Signup (`frontend/src/pages/auth/AgentRegisterPage.jsx`)
- Reads `invitedRole` (`'agent' | 'broker' | 'admin'`, defaulting to `'agent'`) from `invitationService.validateToken(token)`.
- Dynamically adapts the header badge/copy and wizard steps:
  - **`agent` (6 steps):** Your Name -> Phone Number -> Create Password -> Profile Photo -> License Details (PRC & DHSUD) -> Verification Documents (unchanged).
  - **`broker` (5 steps):** Your Name -> Phone Number -> Create Password -> Profile Photo -> Broker License (optional PRC license number & validity; no mandatory DHSUD or document uploads).
  - **`admin` (4 steps):** Your Name -> Phone Number -> Create Password -> Profile Photo (skips license & document steps).
- Submits to the existing invite registration endpoint; optional license fields are omitted or sent empty when not applicable to the role.

---

## 3. Backend Design

### 3.1 New Endpoint: `POST /api/admin/users`
- **Route:** Registered in `backend/src/routes/admin.routes.ts` behind `requireAuth` and `requireRole(['admin'])`.
- **Validation:** Request body validated for:
  - `fullName` (non-empty string, min 2 chars)
  - `email` (valid email, normalized to lowercase)
  - `phone` (non-empty string)
  - `role` (strictly `'broker' | 'agent' | 'admin'`)
  - `prc_license_no` (optional string, used for `broker` and `agent`)
  - `can_create_listings` / `permission_grants` (optional booleans, used for `agent`)
- **Provisioning flow (`AdminController.createUser`):**
  1. Check for duplicate email in `profiles` (return `409 Conflict` if found).
  2. Generate a cryptographically random temporary password (`crypto.randomBytes`, formatted to satisfy password strength rules: uppercase, lowercase, digit, symbol, >= 12 chars).
  3. Create the Supabase Auth user via `supabaseAdmin.auth.admin.createUser({ email, password: tempPassword, email_confirm: true, user_metadata: { full_name, role } })`.
  4. Upsert the `profiles` row:
     - `role`: requested role (`broker`, `agent`, or `admin`)
     - `verification_status`: `'VERIFIED'` for `admin` and `broker` (immediate portal access); `'PENDING'` for `agent` (matches existing agent credential onboarding).
     - If `role === 'agent'`, also upsert `brokerage_memberships` and `agent_permission_grants` (matching `AgentService.createAgent`).
     - If profile upsert fails after Auth user creation, roll back by deleting the created Auth user so no orphan account remains.
  5. Send a welcome email via `GmailService` containing the user's role, login URL, email, and temporary password. Catch email errors gracefully so account creation still succeeds with `emailSent: false`.
  6. Record an audit log entry via `AuditService`.
  7. Return `201 Created` with `{ user, temporaryPassword, emailSent }`.
  - **Mock/Dev fallback (`!isSupabaseConfigured`):** Returns a synthetic created user payload with a generated temporary password so local dev without Supabase still works cleanly.

### 3.2 Role-Aware Invitations (`InvitationController` & `InvitationService`)
- **Role authorization in `POST /api/invitations` (`InvitationController.create`):**
  - Allowed roles: `'agent' | 'broker' | 'admin'`.
  - If `req.user.role !== 'admin'` and requested `role` is not `'agent'`, reject with `403 Forbidden` ("Only administrators can invite brokers or administrators.").
- **Email template (`InvitationService` / `GmailService`):**
  - Parameterize the invitation email subject and body using the role label (`Broker`, `Agent`, or `Administrator`) instead of hardcoding "Agent".
- **Token validation (`GET /api/invitations/validate/:token`):**
  - Ensure `role` (`'agent' | 'broker' | 'admin'`) is always returned in `ValidateTokenResult`.

### 3.3 Role-Aware Invite Registration (`AgentRegistrationService` & `auth.routes.ts` / `auth.schema.ts`)
- Update `registerInvitedAgent` (and its request schema) so:
  - It reads `invitedRole = claim.invitation?.role || validation.role || 'agent'`.
  - PRC/DHSUD license numbers and validity dates are required only when `invitedRole === 'agent'`, and optional for `broker` and `admin`.
  - Provisions Supabase Auth user and `profiles` row with `role: invitedRole`.
  - Sets `verification_status: 'VERIFIED'` for `broker` and `admin`, and `'PENDING'` for `agent`.
  - Only attaches `agent_v2_metadata` / links agent credential documents when `invitedRole === 'agent'` (or if documents were uploaded).

---

## 4. Error Handling & Edge Cases

- **Duplicate email (direct create):** Returns `409` with a clear message ("An account with this email already exists.").
- **Duplicate pending invite:** Returns `409` with inline **Re-issue Invite** button in `AddUserModal`.
- **Email delivery failure:**
  - Direct create: Account is still created; UI shows the temporary password with a warning banner to share it manually.
  - Invite: Invitation is created; UI informs the Admin that email delivery failed and suggests Resend.
- **Privilege escalation guard:** Brokers calling `POST /api/invitations` with `role: 'admin'` or `role: 'broker'` receive `403 Forbidden`.
- **Self-lockout & existing safeguards:** Existing role-change and suspension safeguards in `RolePermissionEditor` remain untouched.

---

## 5. Verification Plan

- **Backend unit/route tests:**
  - `POST /api/admin/users`: creates `broker`, `agent`, and `admin`, returns one-time `temporaryPassword`, rejects invalid roles (`client`, unknown), rejects duplicate emails, rejects non-admin callers (`403`).
  - `POST /api/invitations`: allows Admin to invite `broker`/`agent`/`admin`; blocks Broker from inviting `broker`/`admin` (`403`).
  - `AgentRegistrationService.registerInvitedAgent`: completes registration with `role: 'broker'` and `role: 'admin'` without requiring DHSUD/PRC documents, while keeping PRC/DHSUD required for `agent`.
- **Frontend verification:**
  - Run `npm run lint` in `frontend/` and ensure zero `design-guardrails/*` warnings on modified/new files.
  - Run `npm run build` in `frontend/` and `npm run build` (or `tsc --noEmit`) in `backend/` to verify clean compilation.
