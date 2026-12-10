# Role-Change Data Safety Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enforce all 6 industry-standard role-change data safety rules (`FR-12.7`–`FR-12.9`): pre-flight unfinished-work preview, built-in handoff without deleting historical records, supervising broker assignment on promotion to Agent, automatic session revocation, reason-gated audit logging, and in-app notifications.

**Architecture:** Extract role-change pre-flight checks and handoff orchestration into a dedicated `backend/src/services/roleChangeSafety.service.ts` that reuses `AgentTransferService`, `SessionService`, `AuditService`, and `NotificationService`. Expose `GET /api/admin/users/:id/role-change-preview` and upgrade `PATCH /api/admin/users/:id/role` in `AdminController`, then wire `RolePermissionEditor.jsx` and `UserActionConfirmationModal.jsx` to guide Super Admins through handoff and promotion setup using `shadcn/ui` primitives.

**Tech Stack:** Express 5 · TypeScript · Zod v4 · Supabase (`supabaseAdmin`) · Vitest · React 19 · Tailwind CSS v4 · `shadcn/ui`

**Spec:** `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-12.7`, `FR-12.8`, `FR-12.9`) and `role_change_safety_code_plan.md`

## Global Constraints

- Follow `DESIGN.md` (Spruce Teal `#0F766E`, Terracotta `#F68E61`, `8px` grid, `shadcn/ui` components from `@/components/ui/`, `44px` touch targets, loading spinner + disabled state on async buttons).
- Never delete or reassign closed/historical sales, commissions, completed viewings, or past messages during a role change.
- Preserve the existing Super Admin self-lockout guard (`403 Forbidden` when `req.user.id === targetUserId`).
- All modified frontend files must pass `npx eslint` with `0` `design-guardrails/*` warnings and `npm run build` cleanly.

## Review Focus

1. **Self-transfer attempt:** Passing `transferTargetUserId === targetUserId` must be rejected with `400 Bad Request` so work is never "handed off" back to the demoted user.
2. **Inactive or wrong-role handoff target:** Passing a `transferTargetUserId` who is suspended, archived, or a `client` must be rejected with `400 Bad Request`.
3. **Partial handoff failure:** If `AgentTransferService.executeTransfer` fails partway through, `profiles.role` must NOT be updated and the error must surface cleanly so the account is never left half-migrated.
4. **Already-verified agent re-promotion or same-role no-op:** Changing a user to their current role (`oldRole === newRole`) must return `400 Bad Request` without revoking sessions; promoting a user who already has `verification_status === 'VERIFIED'` must keep `'VERIFIED'` rather than downgrading to `'PENDING'`.
5. **Modal race condition on fast role switching:** Opening the role-change modal for User A and quickly switching to User B must ignore stale preview responses so User A's unfinished counts never display under User B.

## Failure Handling, Rollback & Failure Report

If any test, lint check, build, or assumption fails during execution:

1. **Stop at the Current Task Gate:** Do not start the next task or commit failing code.
2. **Root-Cause First (`systematic-debugging`):** Read the exact error output and trace the root cause before editing. Never silence a failing test or skip a lint check to force a pass.
3. **Fix vs. Escalate:**
   - **Code bug inside the task's scope:** Fix the root cause, add/keep a regression test, and re-run all current and prior task tests.
   - **Plan/schema blocker (e.g., missing DB column, unexpected foreign-key rule, or requirement conflict):** Stop immediately, keep the working tree clean or roll back uncommitted edits for that task (`git checkout -- <files>`), and present a **Failure Report** using the template below before continuing.
4. **Safe Rollback:** Each task only commits after all its tests pass, so any failed task can be rolled back cleanly to the previous passing commit.

```markdown
### Failure Report
- **Task & Step:** Task X, Step Y
- **Command Run:** `<exact command>`
- **Observed Error:** `<exact error output>`
- **Root Cause:** <plain-English explanation of why it failed>
- **Rollback Status:** <reverted uncommitted changes / safe on last passing commit>
- **Options to Proceed:**
  1. <Recommended option>
  2. <Alternative option>
```

---

### Task 1: Backend Role-Change Validation Schema & Route Wiring

**Files:**
- Modify: `backend/src/schemas/admin.schema.ts:84-89`
- Modify: `backend/src/routes/admin.routes.ts:6-27`
- Test: `backend/src/schemas/__tests__/adminRoleSchema.test.ts`

**Interfaces:**
- Consumes: Zod `z` in `backend/src/schemas/admin.schema.ts`; `validateBody` in `backend/src/middleware/validate.middleware.ts`.
- Produces:
  - `updateAdminUserRoleSchema` and `UpdateAdminUserRoleInput` exported from `backend/src/schemas/admin.schema.ts`
  - `GET /api/admin/users/:id/role-change-preview` routed to `AdminController.previewUserRoleChange`
  - `PATCH /api/admin/users/:id/role` validated by `validateBody(updateAdminUserRoleSchema)`

- [ ] **Step 1: Write the failing schema unit test**

Create `backend/src/schemas/__tests__/adminRoleSchema.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { updateAdminUserRoleSchema } from '../admin.schema';

describe('updateAdminUserRoleSchema', () => {
  it('accepts valid role change with reason and optional handoff/broker IDs', () => {
    const parsed = updateAdminUserRoleSchema.parse({
      role: 'client',
      reason: 'Agent stepped down to client role',
      transferTargetUserId: 'agent-2',
    });
    expect(parsed.role).toBe('client');
    expect(parsed.transferTargetUserId).toBe('agent-2');
  });

  it('rejects missing or short reason (< 5 chars)', () => {
    const result = updateAdminUserRoleSchema.safeParse({ role: 'client', reason: 'hi' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid role values', () => {
    const result = updateAdminUserRoleSchema.safeParse({ role: 'superhero', reason: 'Valid reason here' });
    expect(result.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run src/schemas/__tests__/adminRoleSchema.test.ts`
Expected: FAIL because `updateAdminUserRoleSchema` is not exported yet.

- [ ] **Step 3: Add `updateAdminUserRoleSchema` to `backend/src/schemas/admin.schema.ts` and wire `backend/src/routes/admin.routes.ts`**

Add `updateAdminUserRoleSchema` (`role`, `reason` min 5 / max 500, optional `transferTargetUserId`, optional `supervisingBrokerId`) and `UpdateAdminUserRoleInput` to `backend/src/schemas/admin.schema.ts`.
In `backend/src/routes/admin.routes.ts`, register `router.get('/users/:id/role-change-preview', AdminController.previewUserRoleChange)` and wrap `router.patch('/users/:id/role', validateBody(updateAdminUserRoleSchema), AdminController.updateUserRole)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend; npx vitest run src/schemas/__tests__/adminRoleSchema.test.ts`
Expected: PASS (3 tests passed).

- [ ] **Step 5: Commit**

```bash
git add backend/src/schemas/admin.schema.ts backend/src/routes/admin.routes.ts backend/src/schemas/__tests__/adminRoleSchema.test.ts
git commit -m "feat(admin): add role-change validation schema and preview route"
```

---

### Task 2: Pre-Flight Preview Service & `AdminController.previewUserRoleChange`

**Files:**
- Create: `backend/src/services/roleChangeSafety.service.ts`
- Modify: `backend/src/controllers/admin.controller.ts:640-650`
- Test: `backend/src/services/__tests__/roleChangeSafety.preview.test.ts`

**Interfaces:**
- Consumes: `supabaseAdmin` / `isSupabaseConfigured` (`backend/src/config/supabase.ts`), `AgentTransferService.previewResponsibilities` (`backend/src/services/agentTransfer.service.ts`).
- Produces:
  - `RoleChangePreviewDTO` (`targetUser`, `targetRole`, `requiresHandoff`, `requiresSupervisingBroker`, `unfinishedWork: { activeListings, openInquiries, upcomingViewings, supervisedAgents, total }`, `eligibleTransferTargets: Array<{ id, fullName, email, role }>`, `eligibleBrokers: Array<{ id, fullName, email }>`)
  - `RoleChangeSafetyService.previewRoleChange(targetUserId: string, targetRole: string): Promise<RoleChangePreviewDTO>`
  - `AdminController.previewUserRoleChange(req, res)`

- [ ] **Step 1: Write the failing preview unit test**

Create `backend/src/services/__tests__/roleChangeSafety.preview.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RoleChangeSafetyService } from '../roleChangeSafety.service';
import { AgentTransferService } from '../agentTransfer.service';

describe('RoleChangeSafetyService.previewRoleChange', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('flags requiresHandoff when an agent has open listings, inquiries, or viewings', async () => {
    vi.spyOn(AgentTransferService, 'previewResponsibilities').mockResolvedValue({
      sourceAgentId: 'agent-1',
      sourceAgentName: 'Jane Agent',
      totalCount: 3,
      listings: [{ id: 'l1', title: 'Lot 1', status: 'available' }],
      inquiries: [{ id: 'i1', title: 'Buyer Q', status: 'open' }],
      appointments: [{ id: 'a1', title: 'Viewing', status: 'confirmed' }],
      eligibleTargets: [{ id: 'agent-2', name: 'John Agent', email: 'john@test.com', status: 'ACTIVE' }],
    } as any);

    const preview = await RoleChangeSafetyService.buildPreviewFromData({
      targetUser: { id: 'agent-1', role: 'agent', full_name: 'Jane Agent', email: 'jane@test.com', verification_status: 'VERIFIED' },
      targetRole: 'client',
      agentResponsibilities: await AgentTransferService.previewResponsibilities('agent-1'),
      supervisedAgentsCount: 0,
      brokerOwnedListingsCount: 0,
      eligibleBrokers: [],
    });

    expect(preview.requiresHandoff).toBe(true);
    expect(preview.unfinishedWork.total).toBe(3);
    expect(preview.eligibleTransferTargets).toHaveLength(1);
  });

  it('flags requiresSupervisingBroker when promoting a client to agent', () => {
    const preview = RoleChangeSafetyService.buildPreviewFromData({
      targetUser: { id: 'client-1', role: 'client', full_name: 'Ana Buyer', email: 'ana@test.com', verification_status: 'PENDING' },
      targetRole: 'agent',
      agentResponsibilities: null,
      supervisedAgentsCount: 0,
      brokerOwnedListingsCount: 0,
      eligibleBrokers: [{ id: 'broker-1', fullName: 'Lead Broker', email: 'broker@test.com' }],
    });

    expect(preview.requiresHandoff).toBe(false);
    expect(preview.requiresSupervisingBroker).toBe(true);
    expect(preview.eligibleBrokers).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run src/services/__tests__/roleChangeSafety.preview.test.ts`
Expected: FAIL because `roleChangeSafety.service.ts` does not exist.

- [ ] **Step 3: Implement `RoleChangeSafetyService.previewRoleChange` and `AdminController.previewUserRoleChange`**

Create `backend/src/services/roleChangeSafety.service.ts` with `buildPreviewFromData` (pure helper) and `previewRoleChange(targetUserId, targetRole)` querying `profiles` + `AgentTransferService.previewResponsibilities` + supervised agent & active broker-owned listing counts. Add `AdminController.previewUserRoleChange` in `backend/src/controllers/admin.controller.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend; npx vitest run src/services/__tests__/roleChangeSafety.preview.test.ts`
Expected: PASS (2 tests passed).

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/roleChangeSafety.service.ts backend/src/controllers/admin.controller.ts backend/src/services/__tests__/roleChangeSafety.preview.test.ts
git commit -m "feat(admin): add role-change pre-flight preview service and endpoint"
```

---

### Task 3: Atomic Handoff, Safe Promotion, Session Revocation, Audit & Notifications

**Files:**
- Modify: `backend/src/services/roleChangeSafety.service.ts`
- Modify: `backend/src/controllers/admin.controller.ts:642-706`
- Test: `backend/src/services/__tests__/roleChangeSafety.execute.test.ts`

**Interfaces:**
- Consumes: `RoleChangeSafetyService.previewRoleChange` (Task 2), `AgentTransferService.executeTransfer`, `SessionService.revokeAllUserSessionsAsAdminAsync`, `invalidateAuthCache`, `AuditService.recordEvent`, `NotificationService`.
- Produces:
  - `RoleChangeSafetyService.executeSafeRoleChange(params: { actorId, targetUserId, targetRole, reason, transferTargetUserId?, supervisingBrokerId? })` returning `{ id, oldRole, role, revokedSessionCount, transferredSummary }`
  - Upgraded `PATCH /api/admin/users/:id/role` response returning `{ id, oldRole, role, revokedSessionCount, transferredSummary }`

- [ ] **Step 1: Write the failing execution unit tests (including all Review Focus edge cases)**

Create `backend/src/services/__tests__/roleChangeSafety.execute.test.ts` asserting:
1. Same-role no-op (`oldRole === targetRole`) throws `400`.
2. Self-transfer (`transferTargetUserId === targetUserId`) throws `400`.
3. Leaving `agent` with `unfinishedWork.total > 0` and no `transferTargetUserId` throws `409 Conflict`.
4. Leaving `agent` with valid `transferTargetUserId` calls `AgentTransferService.executeTransfer` BEFORE updating `profiles.role`, calls `SessionService.revokeAllUserSessionsAsAdminAsync`, records `AuditService.recordEvent` with `oldValues`/`newValues`/`reason`, and notifies both users.
5. If `AgentTransferService.executeTransfer` throws, `profiles.role` is NOT updated.
6. Promoting `client -> agent` without `supervisingBrokerId` throws `400`; with `supervisingBrokerId`, sets `supervising_broker_id` and preserves `'VERIFIED'` if already verified or sets `'PENDING'` otherwise.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run src/services/__tests__/roleChangeSafety.execute.test.ts`
Expected: FAIL because `executeSafeRoleChange` is not implemented.

- [ ] **Step 3: Implement `executeSafeRoleChange` and wire `AdminController.updateUserRole`**

Implement `RoleChangeSafetyService.executeSafeRoleChange` in `backend/src/services/roleChangeSafety.service.ts` and update `AdminController.updateUserRole` in `backend/src/controllers/admin.controller.ts` to delegate to it while keeping the `403` self-lockout guard and `broadcastAdminUsersChanged`.

- [ ] **Step 4: Run all backend tests & TypeScript build**

Run: `cd backend; npx vitest run src/schemas/__tests__/adminRoleSchema.test.ts src/services/__tests__/roleChangeSafety.preview.test.ts src/services/__tests__/roleChangeSafety.execute.test.ts; npm run build`
Expected: All tests PASS and `tsc` compiles with 0 errors.

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/roleChangeSafety.service.ts backend/src/controllers/admin.controller.ts backend/src/services/__tests__/roleChangeSafety.execute.test.ts
git commit -m "feat(admin): enforce handoff, broker setup, and session revocation on role change"
```

---

### Task 4: Frontend Guided Role-Change Modal & Editor Integration

**Files:**
- Modify: `frontend/src/components/auth/UserActionConfirmationModal.jsx`
- Modify: `frontend/src/components/auth/RolePermissionEditor.jsx:285-386`
- Test: `frontend/src/components/auth/__tests__/UserActionConfirmationModal.roleChange.test.jsx`

**Interfaces:**
- Consumes: `GET /api/admin/users/:id/role-change-preview?targetRole=...` (Task 2) and `PATCH /api/admin/users/:id/role` (Task 3).
- Produces: Guided `UserActionConfirmationModal` supporting `rolePreview`, `isLoadingPreview`, required `Select` for handoff/broker, required `reason` (`>= 5` chars), and passing `{ reason, transferTargetUserId, supervisingBrokerId }` to `onConfirm`.

- [ ] **Step 1: Write the failing frontend component test**

Create `frontend/src/components/auth/__tests__/UserActionConfirmationModal.roleChange.test.jsx` asserting:
1. Submit button stays disabled for `role_change` until `reason.trim().length >= 5`.
2. When `rolePreview.requiresHandoff === true`, unfinished work counts render and submit stays disabled until a `transferTargetUserId` is selected.
3. When `rolePreview.requiresSupervisingBroker === true`, the Supervising Broker selector renders and submit stays disabled until a broker is selected.
4. Submitting calls `onConfirm({ reason, transferTargetUserId, supervisingBrokerId })`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run src/components/auth/__tests__/UserActionConfirmationModal.roleChange.test.jsx`
Expected: FAIL because `role_change` does not yet require reason, handoff target, or supervising broker.

- [ ] **Step 3: Update `UserActionConfirmationModal.jsx` and `RolePermissionEditor.jsx`**

- In `UserActionConfirmationModal.jsx`:
  - Set `requiresReason = isSuspend || isDelete || isRoleChange`.
  - Render shimmer `Skeleton` while `isLoadingPreview` is true.
  - Render unfinished-work `Alert` + `shadcn/ui` `Select` for `transferTargetUserId` when `rolePreview?.requiresHandoff` is true.
  - Render `shadcn/ui` `Select` for `supervisingBrokerId` + `Pending Verification` note when `rolePreview?.requiresSupervisingBroker` is true.
  - Show plain-English note that active sessions will be signed out immediately.
  - Ensure all buttons obey `DESIGN.md` Section 5.6 (explicit `type="button"` on Cancel, loading spinner + disabled on submit).
- In `RolePermissionEditor.jsx`:
  - In `handleRoleSelectChange`, guard against stale responses with a request counter ref, fetch `GET /admin/users/${u.id}/role-change-preview?targetRole=${targetRole}`, and pass `rolePreview` / `isLoadingPreview` to `UserActionConfirmationModal`.
  - In `handleConfirmActionModal` for `role_change`, send `{ role: newRole, reason, transferTargetUserId, supervisingBrokerId }` to `PATCH /admin/users/${targetUser.id}/role` and refresh users/stats.

- [ ] **Step 4: Run frontend test, ESLint & Vite build**

Run:
```powershell
cd frontend
npx vitest run src/components/auth/__tests__/UserActionConfirmationModal.roleChange.test.jsx
npx eslint src/components/auth/UserActionConfirmationModal.jsx src/components/auth/RolePermissionEditor.jsx
npm run build
```
Expected: All Vitest tests PASS, `0` ESLint errors/warnings on both files, and Vite production build succeeds.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/auth/UserActionConfirmationModal.jsx frontend/src/components/auth/RolePermissionEditor.jsx frontend/src/components/auth/__tests__/UserActionConfirmationModal.roleChange.test.jsx
git commit -m "feat(ui): add guided role-change handoff and broker assignment modal"
```

---

### Task 5: Integration, End-to-End & Final Verification Sign-Off

**Files:**
- Create: `backend/src/routes/__tests__/adminRoleChange.integration.test.ts`
- Modify: `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (update `Status` for `FR-12.7`, `FR-12.8`, `FR-12.9` after passing)

**Interfaces:**
- Consumes: Express `admin.routes.ts` (Task 1), `previewUserRoleChange` (Task 2), `updateUserRole` (Task 3), and `UserActionConfirmationModal` / `RolePermissionEditor` (Task 4).
- Produces: Verified end-to-end test evidence mapped directly to `FR-12.7`, `FR-12.8`, and `FR-12.9`.

- [ ] **Step 1: Write HTTP integration tests for the admin role-change endpoints**

Create `backend/src/routes/__tests__/adminRoleChange.integration.test.ts` mounting `admin.routes.ts` on an Express test app and verifying:
1. Non-admin or unauthenticated callers receive `401` / `403`.
2. `PATCH /api/admin/users/:id/role` with missing/short `reason` returns `400` from `validateBody`.
3. `GET /api/admin/users/:id/role-change-preview?targetRole=client` returns `200` with `unfinishedWork` counts and `eligibleTransferTargets`.
4. `PATCH /api/admin/users/:id/role` returns `409` when unfinished work exists without `transferTargetUserId`, and `200` with `revokedSessionCount` and `transferredSummary` when a valid target is supplied.

- [ ] **Step 2: Run full automated verification (Static + Unit + Integration)**

Run:
```powershell
cd backend
npx vitest run src/schemas/__tests__/adminRoleSchema.test.ts src/services/__tests__/roleChangeSafety.preview.test.ts src/services/__tests__/roleChangeSafety.execute.test.ts src/routes/__tests__/adminRoleChange.integration.test.ts
npm run build
cd ..\frontend
npx vitest run src/components/auth/__tests__/UserActionConfirmationModal.roleChange.test.jsx
npx eslint src/components/auth/UserActionConfirmationModal.jsx src/components/auth/RolePermissionEditor.jsx
npm run build
```
Expected: All backend & frontend Vitest suites PASS, `0` ESLint warnings/errors on edited files, and both `tsc` and Vite builds succeed.

- [ ] **Step 3: Run End-to-End Browser Verification Checklist (Traceability to `FR-12.7`–`FR-12.9`)**

Verify each item in a live browser session (or Playwright E2E test) as Super Admin on `/admin/users`:
- **`FR-12.7` (Pre-Flight & Handoff):** Demoting an Agent with open listings/inquiries/viewings shows exact counts, keeps Confirm disabled until a replacement is picked, transfers open items, and leaves closed historical deals untouched.
- **`FR-12.8` (Safe Agent Promotion):** Promoting a Client to Agent requires picking a Supervising Broker and sets unverified accounts to `PENDING`.
- **`FR-12.9` (Session Sign-Out, Audit & Alerts):** Confirming a role change requires a 5+ character reason, immediately signs out the target user's active session in a second browser window, writes the entry to `/admin/audit`, and delivers in-app notifications to the user and receiving staff.

- [ ] **Step 4: Record Verification Sign-Off & Commit**

Mark `FR-12.7`, `FR-12.8`, and `FR-12.9` as `Verified` in `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` once Steps 2 and 3 pass, then commit:
```bash
git add backend/src/routes/__tests__/adminRoleChange.integration.test.ts docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md
git commit -m "test(admin): add role-change integration tests and verification sign-off"
```
