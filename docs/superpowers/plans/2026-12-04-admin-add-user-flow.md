# Admin User Management: Add Broker, Agent, and Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable Super Admins on the User Management page (`AdminUsersPage` / `RolePermissionEditor`) to add a Broker, Agent, or Admin either via direct account creation (with a one-time temporary password emailed and shown once to copy) or via a 72-hour role-aware email invitation.

**Architecture:** Add a dedicated admin-only `POST /api/admin/users` endpoint backed by Zod validation, Supabase Auth provisioning (with profile rollback on error), and Gmail welcome email delivery. Extend the existing invitation and invite-registration pipeline so `role` (`broker` | `agent` | `admin`) is enforced on creation (Admins only for `broker`/`admin`), rendered in invite emails, and honored during self-onboarding in `AgentRegisterPage`. On the frontend, introduce `AddUserModal` patterned after `AddAgentModal` and wire it to a new **Add User** button in `RolePermissionEditor`.

**Tech Stack:** Express 5 + TypeScript + Zod + Supabase Admin SDK + Vitest (`backend/`), React 19 + Tailwind CSS v4 + shadcn/ui + Lucide (`frontend/`).

**Spec:** `docs/superpowers/specs/2026-12-04-admin-add-user-flow-design.md`

## Global Constraints

- Adhere strictly to `DESIGN.md` tokens (`#0F766E` primary teal, `#1E293B` ink, `#64748B` muted ink, `#E2E8F0` hairline border, 8px spacing grid) and `shadcn` rules (`Button`, `Input`, `Field`, `FieldGroup`, `FieldLabel`, `Badge`, `Alert`, `ToggleGroup`, `flex flex-col gap-*` instead of `space-y-*`, `data-icon="inline-start"` on button icons).
- Run `npm run lint` in `frontend/` and ensure zero `design-guardrails/*` warnings on created or edited files.
- Never allow Brokers to invite `broker` or `admin` roles (`403 Forbidden`).
- Temporary passwords generated on direct creation must be cryptographically random (`crypto.randomBytes`), >= 12 chars, containing uppercase, lowercase, digit, and special character, and cleared from modal state when closed.

---

### Task 1: Backend Direct Admin User Creation (`POST /api/admin/users`) & Welcome Email

**Files:**
- Modify: `backend/src/templates/emailTemplates.ts`
- Modify: `backend/src/services/gmail.service.ts`
- Create: `backend/src/schemas/admin.schema.ts`
- Modify: `backend/src/controllers/admin.controller.ts`
- Modify: `backend/src/routes/admin.routes.ts`
- Test: `backend/src/controllers/admin.controller.test.ts`

**Interfaces:**
- Consumes: `supabaseAdmin`, `isSupabaseConfigured`, `GmailService`, `AuditService`, `validateBody`.
- Produces:
  - `POST /api/admin/users` returning `201 { success: true, data: { user, temporaryPassword, emailSent }, message, timestamp }`
  - `GmailService.sendAdminCreatedAccountEmail({ to, fullName, role, temporaryPassword, loginUrl })`
  - `createAdminUserSchema` in `backend/src/schemas/admin.schema.ts`

- [ ] **Step 1: Write the failing backend unit test for `AdminController.createUser`**

Create `backend/src/controllers/admin.controller.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AdminController } from './admin.controller';
import { GmailService } from '../services/gmail.service';
import { createAdminUserSchema } from '../schemas/admin.schema';

vi.mock('../config/supabase', () => ({
  isSupabaseConfigured: false,
  supabaseAdmin: {},
}));

vi.mock('../services/audit.service', () => ({
  AuditService: {
    record: vi.fn().mockResolvedValue(undefined),
    log: vi.fn().mockResolvedValue(undefined),
  },
}));

function makeMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('createAdminUserSchema', () => {
  it('accepts broker, agent, and admin roles and rejects client', () => {
    expect(
      createAdminUserSchema.safeParse({
        fullName: 'Maria Santos',
        email: 'maria@example.com',
        phone: '+63 917 123 4567',
        role: 'broker',
      }).success
    ).toBe(true);

    expect(
      createAdminUserSchema.safeParse({
        fullName: 'Juan Cruz',
        email: 'juan@example.com',
        phone: '+63 917 123 4567',
        role: 'client',
      }).success
    ).toBe(false);
  });
});

describe('AdminController.createUser (dev fallback)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('creates a broker with a strong temporary password and sends welcome email', async () => {
    vi.spyOn(GmailService, 'sendAdminCreatedAccountEmail').mockResolvedValue({
      success: true,
      messageId: 'msg-123',
    });

    const req: any = {
      user: { id: 'admin-1', role: 'admin', email: 'admin@pt.com' },
      body: {
        fullName: 'Elena Reyes',
        email: 'elena.broker@example.com',
        phone: '+63 917 555 0101',
        role: 'broker',
        prc_license_no: 'PRC-0091234',
      },
    };
    const res = makeMockRes();

    await AdminController.createUser(req, res);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('broker');
    expect(res.body.data.user.verification_status).toBe('VERIFIED');
    expect(res.body.data.temporaryPassword).toMatch(/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/);
    expect(res.body.data.emailSent).toBe(true);
  });

  it('still succeeds with emailSent: false when email delivery fails', async () => {
    vi.spyOn(GmailService, 'sendAdminCreatedAccountEmail').mockResolvedValue({
      success: false,
      error: 'SMTP unavailable',
    });

    const req: any = {
      user: { id: 'admin-1', role: 'admin', email: 'admin@pt.com' },
      body: {
        fullName: 'Carlo Mendoza',
        email: 'carlo.admin@example.com',
        phone: '+63 917 555 0102',
        role: 'admin',
      },
    };
    const res = makeMockRes();

    await AdminController.createUser(req, res);

    expect(res.statusCode).toBe(201);
    expect(res.body.data.user.role).toBe('admin');
    expect(res.body.data.emailSent).toBe(false);
    expect(typeof res.body.data.temporaryPassword).toBe('string');
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `Set-Location backend; npx vitest run src/controllers/admin.controller.test.ts`  
Expected: FAIL (`admin.schema` / `AdminController.createUser` not found).

- [ ] **Step 3: Create `backend/src/schemas/admin.schema.ts`**

```ts
import { z } from 'zod';

export const createAdminUserSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters.').max(120).trim(),
  email: z.string().email('Please enter a valid email address.').trim().toLowerCase(),
  phone: z.string().min(7, 'Please enter a valid phone number.').max(30).trim(),
  role: z.enum(['broker', 'agent', 'admin'], {
    message: 'Role must be broker, agent, or admin.',
  }),
  prc_license_no: z.string().max(60).trim().optional(),
  can_create_listings: z.boolean().optional().default(false),
  permission_grants: z
    .object({
      create_listings: z.boolean().optional(),
      edit_listings: z.boolean().optional(),
    })
    .optional(),
});

export type CreateAdminUserInput = z.infer<typeof createAdminUserSchema>;
```

- [ ] **Step 4: Add welcome email template & `GmailService.sendAdminCreatedAccountEmail`**

In `backend/src/templates/emailTemplates.ts`:
- Add `role?: string` to `AgentInvitationEmailData` and update `buildAgentInvitationEmailHtml` to render the role label (`Broker`, `Agent`, or `Administrator`) instead of hardcoding `Agent`.
- Add `AdminCreatedAccountEmailData` interface and `buildAdminCreatedAccountEmailHtml` helper rendering the user's name, assigned role badge, login URL, email, and temporary password with a reminder to change their password after signing in.

In `backend/src/services/gmail.service.ts`:
- Import `buildAdminCreatedAccountEmailHtml`.
- Accept optional `role?: string` in `sendAgentInvitationEmail` and forward it to `buildAgentInvitationEmailHtml` + subject line.
- Add `sendAdminCreatedAccountEmail(data: { to: string; fullName: string; role: string; temporaryPassword: string; loginUrl: string })`.

- [ ] **Step 5: Implement `AdminController.createUser` and register `POST /api/admin/users`**

In `backend/src/controllers/admin.controller.ts`:
- Add helper `generateTemporaryPassword()` using `crypto.randomBytes` ensuring uppercase, lowercase, digit, symbol, length >= 12.
- Implement `AdminController.createUser`:
  - Check existing email in `profiles` when `isSupabaseConfigured`; return `409` if found.
  - Create Supabase Auth user via `supabaseAdmin.auth.admin.createUser({ email, password: tempPassword, email_confirm: true, user_metadata: { full_name, role } })`.
  - Upsert `profiles` row (`verification_status`: `'VERIFIED'` for `broker`/`admin`, `'PENDING'` for `agent`; `prc_license_no` for `broker`/`agent`; `can_create_listings` / `brokerage_memberships` / `agent_permission_grants` for `agent`).
  - On profile upsert failure, delete the created Auth user via `supabaseAdmin.auth.admin.deleteUser(userId)` before returning `500`.
  - Dispatch welcome email via `GmailService.sendAdminCreatedAccountEmail(...)` inside try/catch to compute `emailSent: boolean`.
  - Log audit event via `AuditService`.
  - Return `201` with `{ user, temporaryPassword, emailSent }`.
- In `backend/src/routes/admin.routes.ts`, register:
  `router.post('/users', validateBody(createAdminUserSchema), AdminController.createUser);`

- [ ] **Step 6: Run tests and verify they pass**

Run: `Set-Location backend; npx vitest run src/controllers/admin.controller.test.ts`  
Expected: PASS (all 3 tests green).

- [ ] **Step 7: Commit Task 1**

```powershell
git add backend/src/schemas/admin.schema.ts backend/src/templates/emailTemplates.ts backend/src/services/gmail.service.ts backend/src/controllers/admin.controller.ts backend/src/routes/admin.routes.ts backend/src/controllers/admin.controller.test.ts
git commit -m "feat(admin): add POST /api/admin/users endpoint with temporary password email"
```

---

### Task 2: Backend Role-Aware Invitations & Invite Registration

**Files:**
- Modify: `backend/src/controllers/invitation.controller.ts`
- Modify: `backend/src/services/invitation.service.ts`
- Modify: `backend/src/schemas/auth.schema.ts`
- Modify: `backend/src/services/agentRegistration.service.ts`
- Test: `backend/src/services/invitationRole.test.ts`

**Interfaces:**
- Consumes: `InvitationService`, `GmailService.sendAgentInvitationEmail`, `AgentRegistrationService`.
- Produces:
  - `POST /api/invitations` enforcing `role` in `['agent', 'broker', 'admin']` with `403` if a non-admin tries to invite `broker` or `admin`.
  - `GET /api/invitations/validate/:token` always including `role` (`'agent' | 'broker' | 'admin'`).
  - `POST /api/auth/register-agent` honoring `invitation.role`, requiring PRC/DHSUD only when `invitedRole === 'agent'`.

- [ ] **Step 1: Write the failing backend unit tests for role-aware invites and registration**

Create `backend/src/services/invitationRole.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InvitationController } from '../controllers/invitation.controller';
import { InvitationService } from './invitation.service';
import { AgentRegistrationService } from './agentRegistration.service';
import { GmailService } from './gmail.service';

vi.mock('../config/supabase', () => ({
  isSupabaseConfigured: false,
  supabaseAdmin: {},
}));

function makeMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('Role-aware invitations & registration', () => {
  beforeEach(() => {
    InvitationService.resetStore();
    vi.restoreAllMocks();
    vi.spyOn(GmailService, 'sendAgentInvitationEmail').mockResolvedValue({
      success: true,
      messageId: 'mock-invite-msg',
    });
  });

  it('blocks a broker from inviting an admin or broker (403)', async () => {
    const req: any = {
      user: { id: 'broker-1', role: 'broker' },
      body: { email: 'new.admin@example.com', role: 'admin' },
    };
    const res = makeMockRes();

    await InvitationController.create(req, res);

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('allows an admin to invite a broker and complete registration without DHSUD fields', async () => {
    const invite = await InvitationService.createInvitation(
      { email: 'new.broker@example.com', role: 'broker', brokerAgency: 'Human Shelter Realty' },
      'admin-1'
    );

    const validation = await InvitationService.validateToken(invite.token!);
    expect(validation.valid).toBe(true);
    expect(validation.role).toBe('broker');

    const reg = await AgentRegistrationService.registerInvitedAgent({
      token: invite.token!,
      password: 'Password123!',
      fullName: 'Sofia Lim',
      phone: '+63 917 888 9999',
      prcLicenseNo: 'PRC-887766',
    });

    expect(reg.user.role).toBe('broker');
    expect(reg.user.verification_status).toBe('VERIFIED');
  });

  it('still requires PRC and DHSUD credentials when registering an invited agent', async () => {
    const invite = await InvitationService.createInvitation(
      { email: 'new.agent@example.com', role: 'agent' },
      'broker-1'
    );

    await expect(
      AgentRegistrationService.registerInvitedAgent({
        token: invite.token!,
        password: 'Password123!',
        fullName: 'Marco Tan',
        phone: '+63 917 888 1111',
      })
    ).rejects.toThrow(/PRC/i);
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `Set-Location backend; npx vitest run src/services/invitationRole.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Enforce role permissions in `InvitationController.create` and forward `role` in `InvitationService`**

In `backend/src/controllers/invitation.controller.ts`:
- Normalize `requestedRole = String(role || 'agent').trim().toLowerCase()`.
- Validate `['agent', 'broker', 'admin'].includes(requestedRole)` (return `400` otherwise).
- If `requestedRole !== 'agent' && req.user?.role !== 'admin'`, return `403` with `'Only administrators can invite brokers or administrators.'`.
- Pass `role: requestedRole` to `InvitationService.createInvitation`.
- Format response message using the role label (`Broker`, `Agent`, or `Administrator`).

In `backend/src/services/invitation.service.ts`:
- Pass `role` into `GmailService.sendAgentInvitationEmail(...)` on both `createInvitation` and `resendInvitation`.
- Ensure `validateToken` always includes `role: invitation.role || 'agent'`.

- [ ] **Step 4: Make `registerAgentSchema` and `AgentRegistrationService.registerInvitedAgent` role-aware**

In `backend/src/schemas/auth.schema.ts`:
- Change `prcLicenseNo`, `prcValidity`, `dhsudAccreditationNo`, `dhsudValidity` to `.optional().default('')` in `registerAgentSchema`.

In `backend/src/services/agentRegistration.service.ts`:
- Make `prcLicenseNo`, `prcValidity`, `dhsudAccreditationNo`, `dhsudValidity` optional in `RegisterInvitedAgentPayload`.
- Resolve `const invitedRole = (claim.invitation?.role || validation.role || 'agent').toLowerCase() as 'agent' | 'broker' | 'admin';`.
- When `invitedRole === 'agent'`, validate that `prcLicenseNo`, `prcValidity`, `dhsudAccreditationNo`, and `dhsudValidity` are provided (throw descriptive error if missing).
- Provision Supabase Auth user and `profiles` row with `role: invitedRole` and `verification_status: invitedRole === 'agent' ? 'PENDING' : 'VERIFIED'`.
- Only attach `v2MetaEnvelope` / call `AgentService.upsertLocalAgent` when `invitedRole === 'agent'`.

- [ ] **Step 5: Run tests and verify they pass**

Run: `Set-Location backend; npx vitest run src/services/invitationRole.test.ts src/controllers/admin.controller.test.ts`  
Expected: PASS.

- [ ] **Step 6: Commit Task 2**

```powershell
git add backend/src/controllers/invitation.controller.ts backend/src/services/invitation.service.ts backend/src/schemas/auth.schema.ts backend/src/services/agentRegistration.service.ts backend/src/services/invitationRole.test.ts
git commit -m "feat(invitations): support broker and admin roles in invites and registration"
```

---

### Task 3: Frontend `AddUserModal` Component & `RolePermissionEditor` Integration

**Files:**
- Create: `frontend/src/components/auth/AddUserModal.jsx`
- Modify: `frontend/src/components/auth/RolePermissionEditor.jsx`
- Modify: `frontend/src/components/auth/index.js`

**Interfaces:**
- Consumes: `POST /api/admin/users` via `apiClient`, `invitationService.createInvitation`, `DashboardModal`, shadcn `Button`, `Input`, `Field`, `FieldGroup`, `FieldLabel`, `FieldDescription`, `Badge`, `Alert`, `AlertDescription`, `ToggleGroup`, `ToggleGroupItem`, `Textarea`, `Checkbox`.
- Produces:
  - `AddUserModal({ isOpen, onClose, onUserCreated, onInviteSuccess })`
  - **Add User** primary button in `RolePermissionEditor` header toolbar.

- [ ] **Step 1: Create `frontend/src/components/auth/AddUserModal.jsx`**

Implement `AddUserModal` following `DESIGN.md` and `shadcn` rules:
- Modes: `'choose' | 'create' | 'created' | 'invite'`.
- `'choose'` mode: 2-column card grid matching `AddAgentModal` (**Create Account** with `Quick Add` badge, **Send Invite** with `Self-Onboarding` badge).
- `'create'` mode:
  - Role selector (`ToggleGroup` with `broker`, `agent`, `admin` options).
  - `FieldGroup` with `Field` + `FieldLabel` + `Input` for Full Name, Email Address, Phone Number.
  - Conditional `prc_license_no` input for `broker` and `agent`.
  - Conditional listing permission checkboxes (`can_create_listings`, `can_edit_listings`) for `agent`.
  - Submits to `apiClient.post('/admin/users', payload)`.
  - On success, transitions to `'created'` mode showing the created user's name, role `Badge`, one-time temporary password with a **Copy** button, and email delivery status (`Alert`). Clears the temporary password on close.
- `'invite'` mode:
  - Role selector (`ToggleGroup` with `broker`, `agent`, `admin` options).
  - Email Address input, Brokerage/Branch input (shown for `broker` and `agent`, default `'Human Shelter Realty Manila'`), optional Welcome Note (`Textarea`).
  - Submits to `invitationService.createInvitation({ email, role, brokerAgency, message, allowReissue })`.
  - Handles duplicate active invitation with inline **Re-issue Invite** button, and delivery failure warning.

- [ ] **Step 2: Export `AddUserModal` and wire it into `RolePermissionEditor.jsx`**

In `frontend/src/components/auth/index.js`:
- Export `AddUserModal`.

In `frontend/src/components/auth/RolePermissionEditor.jsx`:
- Import `AddUserModal`, `Button` from `@/components/ui/button`, and `UserPlus` from `lucide-react`.
- Add `const [addUserModalOpen, setAddUserModalOpen] = useState(false);`.
- In the header action bar next to **Refresh**, add:
  ```jsx
  <Button
    type="button"
    onClick={() => setAddUserModalOpen(true)}
    className="bg-primary hover:bg-primary-hover text-white"
  >
    <UserPlus data-icon="inline-start" />
    Add User
  </Button>
  ```
- Render `<AddUserModal>` at the bottom of `RolePermissionEditor`, refreshing `fetchUsers()` + `fetchStats()` and setting `feedback` on creation or invite success.

- [ ] **Step 3: Lint modified/created frontend files**

Run: `Set-Location frontend; npx eslint src/components/auth/AddUserModal.jsx src/components/auth/RolePermissionEditor.jsx src/components/auth/index.js`  
Expected: 0 errors, 0 `design-guardrails/*` warnings.

- [ ] **Step 4: Commit Task 3**

```powershell
git add frontend/src/components/auth/AddUserModal.jsx frontend/src/components/auth/RolePermissionEditor.jsx frontend/src/components/auth/index.js
git commit -m "feat(admin-ui): add Add User modal and button to RolePermissionEditor"
```

---

### Task 4: Frontend Role-Aware Invite Signup (`AgentRegisterPage.jsx`)

**Files:**
- Modify: `frontend/src/pages/auth/AgentRegisterPage.jsx`

**Interfaces:**
- Consumes: `invitationService.validateToken(token)` returning `{ valid, email, role }`, `POST /api/auth/register-agent`.
- Produces: Role-tailored onboarding wizard for `agent` (6 steps), `broker` (5 steps with optional PRC Broker License), and `admin` (4 steps).

- [ ] **Step 1: Update `AgentRegisterPage.jsx` to read `invitedRole` and compute role-based steps**

- Store `const [invitedRole, setInvitedRole] = useState('agent');` and set it from `res.role` on `validateToken`.
- Compute `steps` via `useMemo`:
  - `admin`: steps 1–4 (`Your Name`, `Phone Number`, `Create Password`, `Profile Photo`)
  - `broker`: steps 1–5 (`Your Name`, `Phone Number`, `Create Password`, `Profile Photo`, `Broker License (Optional)`)
  - `agent`: all 6 steps (unchanged)
- Update step validation and submit handler so:
  - `admin` submits on step 4 without license fields.
  - `broker` submits on step 5 with optional `prcLicenseNo` / `prcValidity` (not required).
  - `agent` keeps existing PRC + DHSUD validation and document upload step 6.
- Update page headings, role badge, and success screen copy to reflect `Administrator`, `Broker`, or `Sales Agent` (and note immediate login readiness for `broker`/`admin` vs pending verification review for `agent`).

- [ ] **Step 2: Lint `AgentRegisterPage.jsx`**

Run: `Set-Location frontend; npx eslint src/pages/auth/AgentRegisterPage.jsx`  
Expected: 0 errors, 0 `design-guardrails/*` warnings.

- [ ] **Step 3: Commit Task 4**

```powershell
git add frontend/src/pages/auth/AgentRegisterPage.jsx
git commit -m "feat(auth-ui): adapt invite signup wizard for broker and admin roles"
```

---

### Task 5: Full Verification & Knowledge Graph Update

**Files:**
- Verify `backend/` and `frontend/` builds, tests, and lint.
- Update `graphify-out/` via `graphify update .`.

- [ ] **Step 1: Run backend unit tests and TypeScript build**

Run:
```powershell
Set-Location backend; npx vitest run src/controllers/admin.controller.test.ts src/services/invitationRole.test.ts; npm run build
```
Expected: All tests PASS and `tsc` exits 0.

- [ ] **Step 2: Run frontend lint on touched files and production Vite build**

Run:
```powershell
Set-Location frontend; npx eslint src/components/auth/AddUserModal.jsx src/components/auth/RolePermissionEditor.jsx src/components/auth/index.js src/pages/auth/AgentRegisterPage.jsx; npm run build
```
Expected: 0 lint errors/warnings and Vite build succeeds.

- [ ] **Step 3: Update graphify knowledge graph**

Run: `graphify update .`
