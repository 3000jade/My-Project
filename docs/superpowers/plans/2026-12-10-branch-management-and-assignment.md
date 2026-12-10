# Branch Management & Broker/Agent Branch Assignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Super Admin **Branch Management** console (`/admin/branches`) with specific branch addresses, enable reason-gated branch assignment/reassignment for Brokers and Agents, display each advisor's branch name and office address on client-facing pages, and record full button/function validation in the test-case matrix and requirements matrices.

**Architecture:** Introduce a dedicated `public.branches` table and optional `profiles.branch_id` foreign key (keeping `profiles.branch_name` synced for fast reads), backed by `/api/branches` (public read + Super Admin CRUD) and `PATCH /api/admin/users/:id/branch` (reason-gated reassignment with optional cascade to supervised agents + audit logging). On the frontend, add `AdminBranchesPage.jsx` and `MoveBranchModal.jsx` using `shadcn/ui` primitives, connect `AddPractitionerModal.jsx`, `BrokerWorkspaceDirectory.jsx`, `BrokerProfile.jsx`, `AgentProfile.jsx`, and `BrokerAgents.jsx` to the live branch catalog, and surface `branch_name` + `branch_address` on `PropertyAgentCard.jsx`, `ChatLiveAgentCarousel.jsx`, `LivePublicCardPreview.jsx`, and `ContactPage.jsx`.

**Tech Stack:** Supabase Postgres · Express 5 · TypeScript · Zod v4 · Vitest · React 19 · Tailwind CSS v4 · `shadcn/ui` · Playwright

**Spec:** `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-1.9`, `FR-2.6`, `FR-6.2`, `FR-12.2`, `FR-12.4`, plus new `FR-12.12` Branch Management & `FR-12.13` Broker/Agent Branch Reassignment) and `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-0.1`, `UX-0.5`, `UX-0.6`, `UX-0.7`, `UX-12.1`, `UX-12.3`, plus new `UX-12.5` Branch Management & Move UI)

---

## Global Constraints

- Follow `DESIGN.md` strictly: Spruce Teal (`#0F766E`), Terracotta (`#F68E61`), Alabaster canvas (`#F8FAFC`), crisp white surfaces (`#FFFFFF`), `1px` borders (`#E2E8F0`), `8px` grid spacing, `shadcn/ui` components from `@/components/ui/`, and inline page titles in `DashboardHeader` (no stacked subtitle).
- Enforce `DESIGN.md` Section 5.6 **Button Protection Standards** on every new or edited button:
  - Disable with a loading spinner (`motion-safe:animate-spin`) during async API calls to block double-clicks.
  - Require a confirmation `Dialog`/`AlertDialog` for destructive or high-impact actions (deactivating/deleting a branch, moving a broker + supervised agents).
  - Keep at most one solid primary CTA per view or modal footer.
  - Set explicit `type="button"` on all non-submit buttons and `aria-label` on all icon-only buttons.
  - Meet `44px` minimum touch targets (`min-h-11` / `h-11`) with `gap-2` spacing.
- Never delete or overwrite historical closed sales' branch attribution when moving a broker or agent to a new branch.
- All created/modified frontend files must pass `npx eslint` with `0` errors and `0` `design-guardrails/*` warnings, and `npm run build` must succeed cleanly.

## Review Focus

1. **Duplicate or blank branch names/addresses:** Creating or editing a branch with a blank name, blank street address, or duplicate branch name (case-insensitive) must be rejected with `400`/`409` and a clear field error without corrupting the list (pinned to Task 1 & Task 3).
2. **Deactivating or deleting a branch that still has assigned brokers/agents:** Deleting a branch with active brokers/agents must be blocked with `409 Conflict` showing the exact assigned staff count (or require reassigning them first) so no user is left pointing at a deleted branch (pinned to Task 1 & Task 3).
3. **Double-click race on Create / Edit / Move Branch buttons:** Rapidly double-clicking Save, Move, or Delete must fire only one API request while the button stays disabled with a spinner until the request settles (pinned to Task 3 & Task 4).
4. **Cross-role RBAC enforcement:** Unauthenticated callers (`401`) and non-admin callers (`client`, `agent`, `broker`, `sales_admin` → `403`) must be blocked from `POST/PATCH/DELETE /api/branches` and `PATCH /api/admin/users/:id/branch`, while `GET /api/branches` remains readable for public/client branch display (pinned to Task 1 & Task 2).
5. **Broker cascade move vs. single move:** Moving a broker with `moveSupervisedAgents: true` must update the broker and all their active supervised agents atomically and write an audit log entry; `moveSupervisedAgents: false` must update only the broker (pinned to Task 2 & Task 4).

## Failure Handling, Rollback & Failure Report

If any test, lint check, build, or browser verification step fails:

1. **Stop at the Current Task Gate:** Do not start the next task or commit failing code.
2. **Root-Cause First (`systematic-debugging`):** Read the exact error output, HTTP status, or browser console log before editing. Never silence a failing test or skip a lint check.
3. **Fix vs. Escalate:** Fix code/test defects inside task scope with a regression test; if a DB migration or schema blocker occurs, roll back uncommitted edits (`git checkout -- <files>`) and present the **Failure Report** below.
4. **Safe Rollback:** Each task commits only after its tests pass, keeping `git` history cleanly revertible.

```markdown
### Failure Report
- **Task & Step:** Task X, Step Y
- **Command Run:** `<exact command>`
- **Observed Error:** `<exact error output>`
- **Root Cause:** <plain-English explanation>
- **Rollback Status:** <reverted uncommitted changes / safe on last passing commit>
- **Options to Proceed:**
  1. <Recommended option>
  2. <Alternative option>
```

---

### Task 1: Database Migration & Backend Branch CRUD API (`/api/branches`)

**Files:**
- Create: `supabase/migrations/20261210000000_create_branches_table.sql`
- Create: `backend/src/schemas/branch.schema.ts`
- Create: `backend/src/services/branch.service.ts`
- Create: `backend/src/controllers/branch.controller.ts`
- Create: `backend/src/routes/branch.routes.ts`
- Modify: `backend/src/routes/index.ts`
- Test: `backend/tests/controllers/branch.controller.test.ts`

**Interfaces:**
- Consumes: `supabaseAdmin` / `isSupabaseConfigured` (`backend/src/config/supabase.ts`), `requireAuth` (`auth.middleware.ts`), `requireRole` (`role.middleware.ts`), `validateBody` (`validate.middleware.ts`), `AuditService.recordEvent` (`audit.service.ts`).
- Produces:
  - `BranchRecord` (`id`, `name`, `address`, `phone`, `email`, `office_hours`, `is_active`, `broker_count`, `agent_count`, `created_at`, `updated_at`)
  - `GET /api/branches` (public active list, `?includeInactive=true` for Super Admin)
  - `POST /api/branches`, `PATCH /api/branches/:id`, `DELETE /api/branches/:id` (Super Admin only)

- [ ] **Step 1: Write the failing backend Branch CRUD & RBAC tests**

Create `backend/tests/controllers/branch.controller.test.ts` asserting:
- `GET /api/branches` returns `200` with seeded default branches including `name` and `address`.
- `POST /api/branches` rejects unauthenticated (`401`) and non-admin (`403`) callers.
- `POST /api/branches` rejects blank `name` or blank `address` (`400`) and duplicate branch name (`409`).
- `POST /api/branches` creates a branch with `name`, `address`, `phone`, `email`, `office_hours` (`201`).
- `PATCH /api/branches/:id` updates branch address and details (`200`).
- `DELETE /api/branches/:id` returns `409 Conflict` when active brokers/agents are still assigned to that branch, and `200` when empty.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run tests/controllers/branch.controller.test.ts`
Expected: FAIL because `branch.routes.ts` and `branch.service.ts` do not exist yet.

- [ ] **Step 3: Create the Supabase migration and implement Branch schema, service, controller, and routes**

Create `supabase/migrations/20261210000000_create_branches_table.sql` (`public.branches` + seed 6 default branches with addresses + `profiles.branch_id` FK), implement `branch.schema.ts`, `branch.service.ts` (with Supabase + in-memory test fallback), `branch.controller.ts`, `branch.routes.ts`, and mount `router.use('/branches', branchRoutes)` in `backend/src/routes/index.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend; npx vitest run tests/controllers/branch.controller.test.ts`
Expected: PASS (all cases green).

- [ ] **Step 5: Commit**

```powershell
git add supabase/migrations/20261210000000_create_branches_table.sql backend/src/schemas/branch.schema.ts backend/src/services/branch.service.ts backend/src/controllers/branch.controller.ts backend/src/routes/branch.routes.ts backend/src/routes/index.ts backend/tests/controllers/branch.controller.test.ts
git commit -m "feat(branches): add branches table migration and CRUD API"
```

---

### Task 2: Backend Admin Branch Reassignment & Public Advisor Branch Exposure

**Files:**
- Modify: `backend/src/schemas/admin.schema.ts`
- Modify: `backend/src/routes/admin.routes.ts`
- Modify: `backend/src/controllers/admin.controller.ts`
- Modify: `backend/src/services/profile.service.ts`
- Modify: `backend/src/services/property.service.ts`
- Modify: `backend/src/services/agent.service.ts`
- Test: `backend/tests/routes/adminBranchAssignment.integration.test.ts`

**Interfaces:**
- Consumes: `BranchService.getBranchById` (`backend/src/services/branch.service.ts`), `AuditService.recordEvent` (`audit.service.ts`).
- Produces:
  - `updateUserBranchSchema` (`branchId`, `reason` min 5 chars, `moveSupervisedAgents?: boolean`)
  - `PATCH /api/admin/users/:id/branch` returning `{ user, branch, movedAgentCount }`
  - `branch_name` and `branch_address` included on profile, agent, and public property advisor payloads.

- [ ] **Step 1: Write the failing reassignment & advisor projection tests**

Create `backend/tests/routes/adminBranchAssignment.integration.test.ts` asserting:
- `PATCH /api/admin/users/:id/branch` blocks unauthenticated (`401`) and non-admin (`403`) callers.
- Rejects short/missing `reason` (< 5 chars) or nonexistent `branchId` with `400`/`404`.
- Moves a broker to a target branch with `moveSupervisedAgents: false` (`movedAgentCount === 0`) and records an `admin.user_branch_updated` audit event.
- Moves a broker with `moveSupervisedAgents: true` and updates supervised agents (`movedAgentCount > 0`) without altering closed sales.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run tests/routes/adminBranchAssignment.integration.test.ts`
Expected: FAIL because `PATCH /api/admin/users/:id/branch` is not mounted yet.

- [ ] **Step 3: Implement `PATCH /api/admin/users/:id/branch` and add `branch_name` + `branch_address` to profile/agent/property projections**

Wire `updateUserBranchSchema`, `AdminController.updateUserBranch`, and `branch_name`/`branch_address` resolution in `profile.service.ts`, `agent.service.ts`, and `property.service.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend; npx vitest run tests/routes/adminBranchAssignment.integration.test.ts tests/controllers/profile.controller.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add backend/src/schemas/admin.schema.ts backend/src/routes/admin.routes.ts backend/src/controllers/admin.controller.ts backend/src/services/profile.service.ts backend/src/services/property.service.ts backend/src/services/agent.service.ts backend/tests/routes/adminBranchAssignment.integration.test.ts
git commit -m "feat(branches): add admin branch reassignment and expose branch address"
```

---

### Task 3: Super Admin Branch Management Page (`/admin/branches`) & Button Protection Tests

**Files:**
- Create: `frontend/src/services/branchService.js`
- Create: `frontend/src/pages/portals/super-admin/AdminBranchesPage.jsx`
- Modify: `frontend/src/App.jsx`
- Modify: `frontend/src/components/dashboard/DashboardSidebar.jsx`
- Test: `frontend/tests/pages/portals/super-admin/AdminBranchesPage.test.jsx`

**Interfaces:**
- Consumes: `/api/branches` via `branchService.js`; `shadcn/ui` (`Card`, `Table`, `Dialog`, `AlertDialog`, `Button`, `Input`, `Badge`, `Skeleton`, `Alert`, `Empty`, `useToast`); `useDashboardHeaderTitle`.
- Produces: Super Admin `/admin/branches` page with Loading, Empty, Error + Retry, and Success states, Create/Edit Branch modal (Name, Street Address, Phone, Email, Office Hours), and confirmation-gated Delete/Deactivate button.

- [ ] **Step 1: Write the failing component & button-protection tests**

Create `frontend/tests/pages/portals/super-admin/AdminBranchesPage.test.jsx` asserting:
- Renders all 4 UI states: Loading (`Skeleton`), Empty (`Empty` + primary Create CTA), Error (`Alert` + `Retry` button), and populated table showing branch `name`, `address`, and broker/agent counts.
- Clicking **Add Branch** opens modal, validates required `Branch Name` and `Branch Address`, disables submit button with spinner while saving (blocking double-clicks), and refreshes list with success toast.
- Clicking **Edit** pre-fills existing branch name & address and saves updates.
- Clicking **Delete** opens a confirmation `AlertDialog` (never deletes immediately) and surfaces backend `409 Conflict` message cleanly if staff are still assigned.
- All non-submit buttons set `type="button"` and icon-only buttons set `aria-label`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/pages/portals/super-admin/AdminBranchesPage.test.jsx`
Expected: FAIL because `AdminBranchesPage.jsx` and `branchService.js` do not exist yet.

- [ ] **Step 3: Implement `branchService.js`, `AdminBranchesPage.jsx`, route in `App.jsx`, and sidebar link in `DashboardSidebar.jsx`**

Follow `DESIGN.md` tokens, inline header title (`useDashboardHeaderTitle('Branch Management')`), `44px` touch targets, and Section 5.6 button protections.

- [ ] **Step 4: Run test and ESLint to verify pass**

Run:
```powershell
cd frontend; npx vitest run tests/pages/portals/super-admin/AdminBranchesPage.test.jsx
cd frontend; npx eslint src/services/branchService.js src/pages/portals/super-admin/AdminBranchesPage.jsx
```
Expected: PASS with `0` ESLint errors and `0` `design-guardrails/*` warnings.

- [ ] **Step 5: Commit**

```powershell
git add -f frontend/src/services/branchService.js frontend/src/pages/portals/super-admin/AdminBranchesPage.jsx frontend/src/App.jsx frontend/src/components/dashboard/DashboardSidebar.jsx frontend/tests/pages/portals/super-admin/AdminBranchesPage.test.jsx
git commit -m "feat(admin): add Super Admin Branch Management page and tests"
```

---

### Task 4: Move Branch Modal & Branch Filters in Admin Users, Practitioner Modal & Broker Portal

**Files:**
- Create: `frontend/src/components/auth/MoveBranchModal.jsx`
- Modify: `frontend/src/components/auth/BrokerWorkspaceDirectory.jsx`
- Modify: `frontend/src/components/auth/AddPractitionerModal.jsx`
- Modify: `frontend/src/pages/portals/broker/BrokerProfile.jsx`
- Modify: `frontend/src/pages/portals/agent/AgentProfile.jsx`
- Modify: `frontend/src/pages/portals/broker/BrokerAgents.jsx`
- Test: `frontend/tests/components/auth/MoveBranchModal.test.jsx`

**Interfaces:**
- Consumes: `branchService.listBranches()` and `branchService.moveUserBranch(userId, payload)`.
- Produces:
  - `MoveBranchModal` (`isOpen`, `user`, `branches`, `onClose`, `onMoved`) with branch `Select`, optional `"Also move supervised agents"` checkbox (for brokers), required 5+ char audit reason, and spinner-protected confirm button.
  - Branch filter pills & **Move Branch** button on `BrokerWorkspaceDirectory.jsx`.
  - Live branch `Select` dropdown in `AddPractitionerModal.jsx` (for both Brokers and Agents) and `BrokerProfile.jsx` (showing selected branch address).
  - Assigned branch badge & address in `AgentProfile.jsx` and `BrokerAgents.jsx`.

- [ ] **Step 1: Write the failing `MoveBranchModal` & button-protection tests**

Create `frontend/tests/components/auth/MoveBranchModal.test.jsx` asserting:
- Confirm button stays disabled until a new branch is picked AND reason has >= 5 characters.
- Displays `"Also move supervised agents to this branch"` checkbox only when `user.role === 'broker'`.
- Disables Confirm button with spinner during async submission (preventing double-click) and calls `branchService.moveUserBranch` once with `{ branchId, reason, moveSupervisedAgents }`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/components/auth/MoveBranchModal.test.jsx`
Expected: FAIL because `MoveBranchModal.jsx` does not exist yet.

- [ ] **Step 3: Implement `MoveBranchModal.jsx` and wire branch dropdowns/badges in Admin & Broker/Agent screens**

Update `BrokerWorkspaceDirectory.jsx`, `AddPractitionerModal.jsx`, `BrokerProfile.jsx`, `AgentProfile.jsx`, and `BrokerAgents.jsx` to consume `branchService`.

- [ ] **Step 4: Run tests and ESLint to verify pass**

Run:
```powershell
cd frontend; npx vitest run tests/components/auth/MoveBranchModal.test.jsx tests/pages/portals/broker/BrokerProfile.test.jsx
cd frontend; npx eslint src/components/auth/MoveBranchModal.jsx src/components/auth/BrokerWorkspaceDirectory.jsx src/pages/portals/broker/BrokerProfile.jsx
```
Expected: All new tests PASS; `0` ESLint errors and `0` new `design-guardrails/*` warnings.

- [ ] **Step 5: Commit**

```powershell
git add -f frontend/src/components/auth/MoveBranchModal.jsx frontend/src/components/auth/BrokerWorkspaceDirectory.jsx frontend/src/components/auth/AddPractitionerModal.jsx frontend/src/pages/portals/broker/BrokerProfile.jsx frontend/src/pages/portals/agent/AgentProfile.jsx frontend/src/pages/portals/broker/BrokerAgents.jsx frontend/tests/components/auth/MoveBranchModal.test.jsx
git commit -m "feat(branches): add MoveBranchModal and wire branch display across portals"
```

---

### Task 5: Client-Facing Branch Name & Address Display (`PropertyAgentCard`, `ChatLiveAgentCarousel`, `LivePublicCardPreview`, `ContactPage`)

**Files:**
- Modify: `frontend/src/components/ui/sections/PropertyAgentCard.jsx`
- Modify: `frontend/src/pages/public/PropertyListingView.jsx`
- Modify: `frontend/src/modules/Chat/ChatLiveAgentCarousel.jsx`
- Modify: `frontend/src/components/profile/LivePublicCardPreview.jsx`
- Modify: `frontend/src/pages/public/ContactPage.jsx`
- Test: `frontend/tests/components/ui/sections/PropertyAgentCard.branch.test.jsx`

**Interfaces:**
- Consumes: `agent.branch_name`, `agent.branch_address` from property/agent APIs and `branchService.listBranches()` on `ContactPage.jsx`.
- Produces: Visible, plain-English **Branch Name** and **Office Address** on property advisor cards, live chat agent picker cards, public profile card previews, and Contact page office directory.

- [ ] **Step 1: Write the failing client-facing display test**

Create `frontend/tests/components/ui/sections/PropertyAgentCard.branch.test.jsx` asserting:
- When `agent.branch_name` and `agent.branch_address` are provided, both render clearly on `PropertyAgentCard` with accessible icons (`aria-hidden="true"`).
- When `branch_name` is missing, the card still renders cleanly without broken labels or `"undefined"`.
- Both **Schedule Viewing** and **Inquire Now** buttons remain clickable (`type="button"`, `min-h-11`).

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/components/ui/sections/PropertyAgentCard.branch.test.jsx`
Expected: FAIL because `PropertyAgentCard.jsx` does not render `branch_name` or `branch_address` yet.

- [ ] **Step 3: Update `PropertyAgentCard.jsx`, `PropertyListingView.jsx`, `ChatLiveAgentCarousel.jsx`, `LivePublicCardPreview.jsx`, and `ContactPage.jsx`**

Render `branch_name` and `branch_address` cleanly using `DESIGN.md` tokens (`#0F766E` accent icon, `#64748B` muted address text, `Building2` / `MapPin` icons).

- [ ] **Step 4: Run test and ESLint to verify pass**

Run:
```powershell
cd frontend; npx vitest run tests/components/ui/sections/PropertyAgentCard.branch.test.jsx
cd frontend; npx eslint src/components/ui/sections/PropertyAgentCard.jsx src/modules/Chat/ChatLiveAgentCarousel.jsx src/components/profile/LivePublicCardPreview.jsx
```
Expected: PASS with `0` ESLint errors/new warnings.

- [ ] **Step 5: Commit**

```powershell
git add -f frontend/src/components/ui/sections/PropertyAgentCard.jsx frontend/src/pages/public/PropertyListingView.jsx frontend/src/modules/Chat/ChatLiveAgentCarousel.jsx frontend/src/components/profile/LivePublicCardPreview.jsx frontend/src/pages/public/ContactPage.jsx frontend/tests/components/ui/sections/PropertyAgentCard.branch.test.jsx
git commit -m "feat(public): display broker and agent branch name and office address to clients"
```

---

### Task 6: Final Task — Button & Function Validation Recording, Live Browser Verification & Matrix Sign-Off

**Files:**
- Create: `frontend/e2e/branch-management.spec.ts`
- Create: `docs/test-cases/2026-12-10-branch-management-validation-matrix.md`
- Modify: `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`
- Modify: `docs/UI_UX_REQUIREMENTS_MATRIX.md`

**Interfaces:**
- Consumes: All backend & frontend suites from Tasks 1–5, Playwright browser runner, and live local servers (`http://localhost:5173` + backend API).
- Produces:
  - Playwright E2E spec (`branch-management.spec.ts`) testing every button and flow end-to-end.
  - Complete **Function & Button Validation Record** (`docs/test-cases/2026-12-10-branch-management-validation-matrix.md`) covering all 5 test buckets (Happy Path, Role/State Combo, Invalid/Missing Input, Permissions & Security, Mid-Action Failure) + every button's verified state (click, double-click block, spinner, dialog, toast, zero console/API errors).
  - Updated `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (adding `FR-12.12` & `FR-12.13` and marking verified rows) and `docs/UI_UX_REQUIREMENTS_MATRIX.md` (adding `UX-12.5` and marking verified rows).

- [ ] **Step 1: Run full static, unit, integration, and production build gates**

Run:
```powershell
cd backend; npx vitest run tests/controllers/branch.controller.test.ts tests/routes/adminBranchAssignment.integration.test.ts tests/controllers/profile.controller.test.ts
cd frontend; npx vitest run tests/pages/portals/super-admin/AdminBranchesPage.test.jsx tests/components/auth/MoveBranchModal.test.jsx tests/components/ui/sections/PropertyAgentCard.branch.test.jsx
cd frontend; npx eslint src/services/branchService.js src/pages/portals/super-admin/AdminBranchesPage.jsx src/components/auth/MoveBranchModal.jsx src/components/ui/sections/PropertyAgentCard.jsx
npm run build
```
Expected: All backend & frontend tests PASS, `0` ESLint errors/new warnings, and `npm run build` exits `0`.

- [ ] **Step 2: Run Live Browser Function & Button Verification (Playwright / Browser Subagent)**

Walk through every affected role in the live browser and verify zero console or failed API errors:
- **Super Admin (`/admin/branches`):** Click **Add Branch** (test blank validation, create branch with specific address, verify toast & new row), click **Edit** (update address, verify reload persistence), test **Delete** confirmation dialog (blocked with `409` if staff assigned, succeeds when empty).
- **Super Admin (`/admin/users`):** Filter by branch pill, click **Move Branch** on a broker, test short-reason block, toggle `"Also move supervised agents"`, submit, verify live update and `/admin/audit` entry.
- **Broker (`/broker/profile` & `/broker/agents`):** Confirm **Office Branch** dropdown shows live branches + selected address, and agent list shows updated branch badges.
- **Public / Client (`/properties/:id`, `/contact`, Live Chat):** Open a property listing and confirm the advisor card shows the exact **Branch Name** and **Branch Address**, and `/contact` reflects the updated branch addresses.

- [ ] **Step 3: Record Function Validation Matrix & Update Requirements Matrices**

Write `docs/test-cases/2026-12-10-branch-management-validation-matrix.md` recording every button & function validation result (with timestamps, commands, pass/fail status, and observed API/UI behavior). Update `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-12.12`, `FR-12.13`, Module 12 count & total) and `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-12.5`, Module 12 count & total) with evidence-backed statuses.

- [ ] **Step 4: Commit final validation record and matrix sign-off**

```powershell
git add -f frontend/e2e/branch-management.spec.ts docs/test-cases/2026-12-10-branch-management-validation-matrix.md docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md docs/UI_UX_REQUIREMENTS_MATRIX.md
git commit -m "docs(qa): record branch management function validation and update matrices"
```
