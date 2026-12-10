# Full Handoff Safeguards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the Super Admin Full Handoff workflow (`FR-12.6`, `FR-12.11`, `UX-12.3`) by (1) automatically notifying buyers when their upcoming property viewing is reassigned to a new agent/broker during a role change or work transfer, and (2) displaying an unfinished-work warning with a one-click **Transfer Active Work First** shortcut when a Super Admin opens Suspend or Archive for an Agent or Broker.

**Architecture:** Extend `RoleChangeSafetyService` in `backend/src/services/roleChangeSafety.service.ts` with a shared `notifyBuyersOfReassignedViewings` helper invoked by both `executeSafeRoleChange` and `executeWorkTransfer`. On the frontend, reuse `GET /api/admin/users/:id/transfer-preview` inside `RolePermissionEditor.jsx` when opening `suspend` or `archive` modals for `agent`/`broker` accounts, and render an amber unfinished-work `Alert` with an `onSwitchToTransferWork` action inside `UserActionConfirmationModal.jsx`.

**Tech Stack:** Express 5 · TypeScript · Supabase (`supabaseAdmin`) · Vitest · React 19 · Tailwind CSS v4 · `shadcn/ui`

**Spec:** `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-12.6`, `FR-12.11`) and `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-12.3`)

## Global Constraints

- Strictly follow `DESIGN.md` tokens (`#0F766E` Spruce Teal, `#F68E61` Terracotta, `8px` grid, `shadcn/ui` `Alert`/`Button`/`Skeleton` components, `type="button"` on non-submit buttons, `44px` touch targets).
- Buyer notifications are best-effort: a notification write error must never roll back or fail a completed work transfer or role change.
- Never block Suspending or Archiving if `transfer-preview` fails or returns `0` items—the warning is advisory and must not prevent emergency suspension.
- Run the **4-Step UI/UX Gap Check** (`.agents/skills/test-case-matrix/SKILL.md`) on every UI change: (1) every backend rule/error has a visible UI control, (2) all 4 states (**Loading**, **Empty / Zero items**, **Error**, **Success**) are covered, (3) every applicable role journey has its controls, and (4) `FR-*` ↔ `UX-*` rows match the screen.
- All modified frontend files must pass `npx eslint` with `0` `design-guardrails/*` warnings and `npm run build` cleanly.

## Review Focus

1. **Duplicate buyer notifications:** If one buyer has 2 upcoming viewings being transferred at once, deduplicate or send one clear message per viewing without crashing when `client_id` is missing (guest/walk-in booking).
2. **Notification failure isolation:** If `NotificationService.createNotification` throws on a buyer notification, `executeWorkTransfer` and `executeSafeRoleChange` must still return `200` success.
3. **Emergency suspension resilience:** If `GET /admin/users/:id/transfer-preview` fails during Suspend/Archive, the modal must still allow the Super Admin to proceed with Suspend/Archive (never trap an admin trying to lock a compromised account).
4. **Stale preview guard on Suspend/Archive:** Quickly opening Suspend for Agent A and switching to Client B must never display Agent A's unfinished work warning on Client B's modal.
5. **Non-practitioner accounts (`client`, `sales_admin`, `admin`):** Opening Suspend or Archive for a `client`, `sales_admin`, or `admin` must NOT call `/transfer-preview` and must not show the unfinished-work warning.

## Failure Handling, Rollback & Failure Report

If any test, lint check, build, or assumption fails during execution:

1. **Stop at the Current Task Gate:** Do not start the next task or commit failing code.
2. **Root-Cause First (`systematic-debugging`):** Inspect the exact error output and connected files before editing. Never silence a failing test or skip a lint check.
3. **Fix vs. Escalate:**
   - **Code bug within scope:** Fix the root cause, keep a regression test, and re-run all current and prior tests.
   - **Plan/schema blocker:** Stop immediately, revert uncommitted task edits (`git checkout -- <files>`), and present a **Failure Report** below before continuing.
4. **Safe Rollback:** Each task commits only after all tests pass.

```markdown
### Failure Report
- **Task & Step:** Task X, Step Y
- **Command Run:** `<exact command>`
- **Observed Error:** `<exact error output>`
- **Root Cause:** <plain-English explanation>
- **Rollback Status:** <reverted uncommitted edits / safe on last passing commit>
- **Options to Proceed:**
  1. <Recommended option>
  2. <Alternative option>
```

---

### Task 1: Backend Buyer Notifications on Reassigned Upcoming Viewings

**Files:**
- Modify: `backend/src/services/roleChangeSafety.service.ts`
- Test: `backend/tests/services/adminWorkTransfer.test.ts`

**Interfaces:**
- Consumes: `NotificationService.createNotification` (`backend/src/services/notification.service.ts`), `supabaseAdmin` (`backend/src/config/supabase.ts`), `transferred_items` from `AgentTransferService.executeTransfer`.
- Produces:
  - `RoleChangeSafetyService.notifyBuyersOfReassignedViewings(params: { appointmentIds: string[]; newAgentName: string; sourceUserId: string }): Promise<number>` called by both `executeSafeRoleChange` and `executeWorkTransfer`.

- [ ] **Step 1: Write the failing unit tests**

In `backend/tests/services/adminWorkTransfer.test.ts`, add tests asserting:
1. When `AgentTransferService.executeTransfer` returns transferred `appointment` items with `clientId`s (or looked up via helper), `NotificationService.createNotification` is called for each affected buyer with `role: 'client'`, `type: 'appointment'`, and the new agent's name.
2. If a buyer notification throws an error, `executeWorkTransfer` still resolves cleanly without failing the transfer.
3. Guest appointments without a `client_id` are safely skipped.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run tests/services/adminWorkTransfer.test.ts`
Expected: FAIL because `notifyBuyersOfReassignedViewings` is not implemented yet.

- [ ] **Step 3: Implement `notifyBuyersOfReassignedViewings` in `backend/src/services/roleChangeSafety.service.ts`**

Add `RoleChangeSafetyService.notifyBuyersOfReassignedViewings` (querying `appointments` for `id, client_id, property_title` when `isSupabaseConfigured`, skipping null `client_id`, and calling `NotificationService.createNotification` inside a per-item `try/catch`). Invoke it from both `executeSafeRoleChange` and `executeWorkTransfer` whenever `upcomingViewings > 0` and a replacement target is selected.

- [ ] **Step 4: Run backend tests & TypeScript build**

Run: `cd backend; npx vitest run tests/services/adminWorkTransfer.test.ts tests/services/roleChangeSafety.execute.test.ts; npm run build`
Expected: All tests PASS and `tsc` compiles cleanly.

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/roleChangeSafety.service.ts backend/tests/services/adminWorkTransfer.test.ts
git commit -m "feat(admin): notify buyers when upcoming viewings are reassigned during handoff"
```

---

### Task 2: Frontend Unfinished-Work Warning on Suspend & Archive

**Files:**
- Modify: `frontend/src/components/auth/UserActionConfirmationModal.jsx`
- Modify: `frontend/src/components/auth/RolePermissionEditor.jsx`
- Test: `frontend/tests/components/UserActionConfirmationModal.roleChange.test.jsx`

**Interfaces:**
- Consumes: `GET /api/admin/users/:id/transfer-preview` (already implemented) and `handleOpenTransferWorkModal` in `RolePermissionEditor.jsx`.
- Produces:
  - `onSwitchToTransferWork` prop on `UserActionConfirmationModal.jsx`
  - Advisory amber unfinished-work `Alert` + **Transfer Active Work First** `Button` (`type="button"`, `variant="outline"`) shown on `suspend` and `archive` when `rolePreview?.unfinishedWork?.total > 0`.

- [ ] **Step 1: Write the failing frontend component tests (5-Bucket + 4-Step UI/UX Gap Check)**

In `frontend/tests/components/UserActionConfirmationModal.roleChange.test.jsx`, add tests asserting:
1. **Loading state:** When `isLoadingPreview` is true during `suspend`/`archive` for an Agent/Broker, a shimmer `Skeleton` renders without blocking Cancel.
2. **Unfinished work warning + control:** When `actionType="suspend"` (or `"archive"`) and `rolePreview.unfinishedWork.total > 0`, the amber warning displays exact counts and a **Transfer Active Work First** button (`type="button"`) that calls `onSwitchToTransferWork()`.
3. **Zero-item (Empty) state:** When `rolePreview.unfinishedWork.total === 0`, no unfinished-work warning renders and Suspend/Archive proceeds normally.
4. **Error fallback (Emergency resilience):** Even if `previewError` is non-empty during `suspend`, Confirm Suspension still enables once a 5+ character reason is entered (emergency suspension is never blocked).

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/components/UserActionConfirmationModal.roleChange.test.jsx`
Expected: FAIL because `suspend`/`archive` do not render the unfinished-work alert or `onSwitchToTransferWork` button yet.

- [ ] **Step 3: Update `UserActionConfirmationModal.jsx` and `RolePermissionEditor.jsx`**

- In `UserActionConfirmationModal.jsx`:
  - Accept `onSwitchToTransferWork` prop.
  - When `(isSuspend || isArchive)` and `(rolePreview?.unfinishedWork?.total || 0) > 0`, render an amber `Alert` showing the unfinished item counts + a `type="button"` `variant="outline"` **Transfer Active Work First** button calling `onSwitchToTransferWork`.
  - Keep `hasBlockingPreview` scoped strictly to `isRoleChange || isTransferWork` so emergency Suspend/Archive is never blocked if preview fails.
- In `RolePermissionEditor.jsx`:
  - In `handleOpenActionModal` (when suspending) and `handleOpenArchiveModal` (when archiving), if `u.role === 'agent' || u.role === 'broker'`, fetch `/admin/users/${u.id}/transfer-preview` with `previewReqIdRef` stale-response guard; skip the fetch for `client`, `sales_admin`, and `admin`.
  - Pass `onSwitchToTransferWork={() => modalState.user && handleOpenTransferWorkModal(modalState.user)}` to `UserActionConfirmationModal`.

- [ ] **Step 4: Run frontend tests, ESLint & Vite build**

Run:
```powershell
cd frontend
npx vitest run tests/components/UserActionConfirmationModal.roleChange.test.jsx tests/components/RolePermissionEditor.roleChange.test.jsx
npx eslint src/components/auth/UserActionConfirmationModal.jsx src/components/auth/RolePermissionEditor.jsx
npm run build
```
Expected: All Vitest tests PASS, `0` ESLint errors/warnings, and Vite build succeeds.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/auth/UserActionConfirmationModal.jsx frontend/src/components/auth/RolePermissionEditor.jsx frontend/tests/components/UserActionConfirmationModal.roleChange.test.jsx
git commit -m "feat(ui): warn about unfinished work with one-click handoff on suspend and archive"
```

---

### Task 3: Integration, E2E & Verification Sign-Off

**Files:**
- Modify: `docs/test-cases/2026-12-09-role-change-data-safety-matrix.md`
- Modify: `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (update `Status` for `FR-12.6`, `FR-12.11`)
- Modify: `docs/UI_UX_REQUIREMENTS_MATRIX.md` (update `Status` for `UX-12.3`)

**Interfaces:**
- Consumes: Task 1 buyer notifications + Task 2 Suspend/Archive warning.
- Produces: Full automated test pass + updated requirements verification sign-off.

- [ ] **Step 1: Run full automated suite across backend & frontend**

Run:
```powershell
cd backend
npx vitest run tests/schemas/adminRoleSchema.test.ts tests/services/roleChangeSafety.preview.test.ts tests/services/roleChangeSafety.execute.test.ts tests/services/adminWorkTransfer.test.ts tests/routes/adminRoleChange.integration.test.ts
npm run build
cd ..\frontend
npx vitest run tests/components/UserActionConfirmationModal.roleChange.test.jsx tests/components/RolePermissionEditor.roleChange.test.jsx
npx eslint src/components/auth/UserActionConfirmationModal.jsx src/components/auth/RolePermissionEditor.jsx src/components/auth/BrokerWorkspaceDirectory.jsx
npm run build
```
Expected: All backend & frontend tests PASS, `0` ESLint warnings/errors, both builds succeed.

- [ ] **Step 2: Run 4-Step UI/UX Gap Check & Browser E2E Verification Checklist**

Verify live on `/admin/users` as Super Admin across all 4 gap-check rules:
- **Server Rule → Screen Control:** Opening **Suspend** or **Archive** on a Broker/Agent with active listings/viewings shows the amber unfinished-work warning and **Transfer Active Work First** button.
- **All 4 Screen States:** Confirm Loading (`Skeleton`), Empty (`0` items → clean modal), Error (preview failure does not block emergency Suspend), and Success (one-click switch into Transfer Active Work + toast + buyer notifications).
- **Role-by-Role Journey:** Confirm `agent` and `broker` trigger `/transfer-preview`, while `client`, `sales_admin`, and `admin` skip it cleanly.
- **`FR-*` ↔ `UX-*` Match:** Confirm `FR-12.6`, `FR-12.11`, and `UX-12.3` match live screen behavior and closed deals remain untouched.

- [ ] **Step 3: Update Test Matrix & Requirements Sign-Off, then Commit**

Add test rows for `FR-12.11` and Suspend/Archive warnings to `docs/test-cases/2026-12-09-role-change-data-safety-matrix.md`, mark `FR-12.6`, `FR-12.11`, and `UX-12.3` as `Verified (Automated)` once Step 1 passes, and commit:
```bash
git add docs/test-cases/2026-12-09-role-change-data-safety-matrix.md docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md docs/UI_UX_REQUIREMENTS_MATRIX.md
git commit -m "docs: record full handoff safeguards verification sign-off"
```
