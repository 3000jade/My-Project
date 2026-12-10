# Broker Profile Branch Dropdown, License Upload & Appearance Cleanup Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `branch_name` office-branch dropdown and PRC/DHSUD license document upload to `/broker/profile`, and completely remove the `Appearance` / typography density switcher from the broker portal.

**Architecture:** Wire `branch_name` through `profile.schema.ts` and `profile.service.ts` (already migrated in `supabase/migrations/20261209010000_add_profile_branch_name.sql`), and allow authenticated `broker` users to upload and list their own license documents in `AgentCredentialsController`. On the frontend, update `BrokerProfile.jsx` with a `shadcn/ui` `Select` branch dropdown (populated from CMS office branches with default fallback) and a license upload card inside the `Firm Licenses` tab, while deleting `DashboardThemeContext.jsx` and removing density-switching hooks from `DashboardLayout.jsx` and `BrokerProfile.jsx`.

**Tech Stack:** Express 5 · TypeScript · Zod v4 · Supabase · Vitest · React 19 · Tailwind CSS v4 · `shadcn/ui` · Playwright

**Spec:** `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` (`FR-2.6`, `FR-13.2`) and `docs/UI_UX_REQUIREMENTS_MATRIX.md` (`UX-0.1`, `UX-0.5`, `UX-0.7`, `UX-13.2`)

---

## Global Constraints

- Follow `DESIGN.md` strictly: Spruce Teal (`#0F766E`), Terracotta (`#F68E61`), Alabaster canvas (`#F8FAFC`), crisp white surfaces (`#FFFFFF`), `1px` borders (`#E2E8F0`), `8px` grid spacing, `shadcn/ui` components from `@/components/ui/`, `44px` touch targets, and Section 5.6 button protection (loading spinner + disabled state, `type="button"` on non-submit buttons, `aria-label` on icon-only buttons).
- Never use slash-separated UI labels (e.g., `"Branch / Office"` → use `"Office Branch"`).
- All modified frontend files must pass `npx eslint` with `0` errors and `0` new `design-guardrails/*` warnings, and `npm run build` must succeed cleanly.

## Review Focus

1. **Custom or legacy `branch_name` value not in default list:** If a broker's saved `branch_name` is not one of the default/CMS branch names, the `Select` dropdown must include it as an option rather than silently clearing it to blank (pinned to Task 3).
2. **Broker uploading license as `role === 'broker'`:** `AgentCredentialsController.uploadCredential` currently checks `authenticatedUser?.role === 'agent'`; if not updated, a broker's upload will omit `agentId` and fail (pinned to Task 2).
3. **Oversized or invalid license file upload:** Uploading a file > 10 MB or unsupported MIME type must show a clear plain-English error and never crash or leave `uploading` stuck `true` (pinned to Task 3).
4. **Dangling imports after deleting `DashboardThemeContext.jsx`:** Removing `DashboardThemeContext.jsx` and `useDashboardDensity` must leave zero broken imports in `DashboardLayout.jsx`, `BrokerProfile.jsx`, or `index.css` and `vite build` must pass (pinned to Task 4).
5. **Unauthenticated or cross-user credential access:** Calling `GET /api/agent-credentials/agent/:id` for another broker's ID as a different broker must not leak private documents (pinned to Task 2).

## Failure Handling, Rollback & Failure Report

If any test, lint check, or build fails during execution:

1. **Stop at the Current Task Gate:** Do not start the next task or commit failing code.
2. **Root-Cause First (`systematic-debugging`):** Trace the exact error output before editing.
3. **Safe Rollback:** Each task commits only after its tests pass (`git checkout -- <files>` to revert a failed task cleanly).

```markdown
### Failure Report
- **Task & Step:** Task X, Step Y
- **Command Run:** `<exact command>`
- **Observed Error:** `<exact error output>`
- **Root Cause:** <plain-English explanation>
- **Rollback Status:** <reverted / safe on last passing commit>
- **Options to Proceed:**
  1. <Recommended option>
  2. <Alternative option>
```

---

### Task 1: Backend `branch_name` Support in Profile Schema & Service

**Files:**
- Modify: `backend/src/schemas/profile.schema.ts`
- Modify: `backend/src/services/profile.service.ts`
- Test: `backend/tests/controllers/profile.controller.test.ts`

**Interfaces:**
- Consumes: `public.profiles.branch_name` column (`supabase/migrations/20261209010000_add_profile_branch_name.sql`).
- Produces: `branch_name?: string` accepted by `updateProfileSchema` and persisted/returned by `ProfileService.getProfile` & `ProfileService.updateProfile`.

- [ ] **Step 1: Write the failing test**

Add a test in `backend/tests/controllers/profile.controller.test.ts` asserting `ProfileService.updateProfile` (or `PUT /api/profile`) persists and returns `branch_name: 'Marikina (Main)'` for a `broker` user.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run tests/controllers/profile.controller.test.ts`
Expected: FAIL because `branch_name` is stripped or missing from `profile.schema.ts` / `profile.service.ts`.

- [ ] **Step 3: Wire `branch_name` in `profile.schema.ts` and `profile.service.ts`**

Add `branch_name: z.string().trim().max(120).optional()` to `updateProfileSchema` in `backend/src/schemas/profile.schema.ts`, and add `branch_name?: string` to `UserProfileData`, `defaultProfiles.broker`, Supabase `select`/`update` payloads, and `inMemoryProfiles` in `backend/src/services/profile.service.ts`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend; npx vitest run tests/controllers/profile.controller.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add backend/src/schemas/profile.schema.ts backend/src/services/profile.service.ts backend/tests/controllers/profile.controller.test.ts
git commit -m "feat(profile): support branch_name in profile schema and service"
```

---

### Task 2: Backend Broker License Upload Authorization (`AgentCredentialsController`)

**Files:**
- Modify: `backend/src/controllers/agentCredentials.controller.ts:10-38,86-105`
- Test: `backend/tests/controllers/agentCredentials.controller.test.ts`

**Interfaces:**
- Consumes: `AgentCredentialsService.uploadCredential`, `AgentCredentialsService.listDocumentsForAgent`.
- Produces: `POST /api/agent-credentials/upload` and `GET /api/agent-credentials/agent/:agentId` supporting authenticated `broker` users uploading/listing their own license documents.

- [ ] **Step 1: Write the failing test**

Add tests in `backend/tests/controllers/agentCredentials.controller.test.ts`:
- `uploadCredential` uses `authenticatedUser.id` as `agentId` when `authenticatedUser.role === 'broker'`.
- `listAgentCredentials` returns `403` when a broker requests another user's ID unless authorized, and `200` when requesting their own `id`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run tests/controllers/agentCredentials.controller.test.ts`
Expected: FAIL because `uploadCredential` only checks `authenticatedUser?.role === 'agent'`.

- [ ] **Step 3: Update `AgentCredentialsController.uploadCredential`**

In `backend/src/controllers/agentCredentials.controller.ts:20`, set:
`const agentId = (authenticatedUser?.role === 'agent' || authenticatedUser?.role === 'broker') ? authenticatedUser.id : req.body?.agentId;`

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend; npx vitest run tests/controllers/agentCredentials.controller.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add backend/src/controllers/agentCredentials.controller.ts backend/tests/controllers/agentCredentials.controller.test.ts
git commit -m "feat(credentials): allow authenticated brokers to upload own license docs"
```

---

### Task 3: Frontend `BrokerProfile.jsx` Branch Dropdown & License Upload UI

**Files:**
- Modify: `frontend/src/pages/portals/broker/BrokerProfile.jsx`
- Test: `frontend/tests/pages/portals/broker/BrokerProfile.test.jsx`

**Interfaces:**
- Consumes: `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem` from `@/components/ui/select`; `cmsService` (for published office branches with fallback `['Marikina (Main)', 'Pampanga', 'Tarlac', 'Batangas', 'Bulacan', 'Cavite']`); `agentCredentialsService` (`uploadCredential`, `listAgentCredentials`); `profileService`.
- Produces: Office Branch `Select` dropdown (`branch_name`) in `identityExtraFields` and PRC/DHSUD license file upload + uploaded document list in the `Firm Licenses` (`credentials`) tab.

- [ ] **Step 1: Write the failing component tests**

Update `frontend/tests/pages/portals/broker/BrokerProfile.test.jsx`:
- Renders `Office Branch` select dropdown and persists selected `branch_name` on Save.
- Renders license upload control in `Firm Licenses` tab, uploads a valid PDF/image via `agentCredentialsService.uploadCredential`, and shows an error toast on oversized/invalid upload without leaving the button stuck disabled.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/pages/portals/broker/BrokerProfile.test.jsx`
Expected: FAIL because `Office Branch` select and license upload UI are not in `BrokerProfile.jsx` yet.

- [ ] **Step 3: Implement Branch Dropdown and License Upload in `BrokerProfile.jsx`**

- Add `'branch_name'` to `TRACKED_KEYS` and `handleSave` payload.
- Load published office branches from CMS (falling back to default branches + preserving any custom `draft.branch_name`) and render a `shadcn/ui` `Select` labeled `Office Branch` inside `identityExtraFields`.
- Inside `Firm Licenses` (`credentials`) tab, add a file upload section (accepting `.pdf,.jpg,.jpeg,.png,.webp`, max 10 MB, with `disabled={uploadingDoc}` + spinner) calling `agentCredentialsService.uploadCredential({ file, kind: 'prc' })` and listing uploaded documents.

- [ ] **Step 4: Run test and ESLint to verify pass**

Run:
```powershell
cd frontend; npx vitest run tests/pages/portals/broker/BrokerProfile.test.jsx
cd frontend; npx eslint src/pages/portals/broker/BrokerProfile.jsx
```
Expected: PASS with `0` ESLint errors/new warnings.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/pages/portals/broker/BrokerProfile.jsx frontend/tests/pages/portals/broker/BrokerProfile.test.jsx
git commit -m "feat(broker-profile): add office branch dropdown and license upload"
```

---

### Task 4: Remove Appearance Tab & Density Switcher Completely

**Files:**
- Modify: `frontend/src/pages/portals/broker/BrokerProfile.jsx`
- Modify: `frontend/src/components/dashboard/DashboardLayout.jsx`
- Delete: `frontend/src/context/DashboardThemeContext.jsx`
- Delete (or archive/remove density spec): `frontend/e2e/broker-dashboard-font-density.spec.ts`
- Modify: `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`, `docs/UI_UX_REQUIREMENTS_MATRIX.md`
- Test: `frontend/tests/pages/portals/broker/BrokerProfile.test.jsx`

**Interfaces:**
- Consumes: `DashboardLayout.jsx` and `BrokerProfile.jsx`.
- Produces: Clean broker portal with no `Appearance` tab, no `useDashboardDensity`, and no `DashboardThemeContext.jsx`.

- [ ] **Step 1: Write the failing assertion**

In `frontend/tests/pages/portals/broker/BrokerProfile.test.jsx`, assert `screen.queryByRole('tab', { name: /appearance/i })` is `null` and `screen.queryByTestId('typography-density-card')` is `null`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/pages/portals/broker/BrokerProfile.test.jsx`
Expected: FAIL because `Appearance` tab is still rendered.

- [ ] **Step 3: Remove `Appearance` tab and `DashboardThemeContext` completely**

- Remove the `'appearance'` tab, `useDashboardDensity` import/hook, `Type` icon, and `display density` subtitle wording from `BrokerProfile.jsx`.
- Remove `DashboardThemeProvider`, `useDashboardDensity`, and `data-dashboard-density` attribute from `frontend/src/components/dashboard/DashboardLayout.jsx`.
- Delete `frontend/src/context/DashboardThemeContext.jsx` and `frontend/e2e/broker-dashboard-font-density.spec.ts`.
- Mark `FR-2.7` and `UX-2.4` as `Removed (Deprecated by Owner)` in the requirements matrices.

- [ ] **Step 4: Run tests, ESLint, and build to verify pass**

Run:
```powershell
cd frontend; npx vitest run tests/pages/portals/broker/BrokerProfile.test.jsx
cd frontend; npx eslint src/pages/portals/broker/BrokerProfile.jsx src/components/dashboard/DashboardLayout.jsx
npm run build
```
Expected: All tests PASS, `0` ESLint errors, and monorepo build succeeds.

- [ ] **Step 5: Commit**

```powershell
git add -A frontend/src/pages/portals/broker/BrokerProfile.jsx frontend/src/components/dashboard/DashboardLayout.jsx frontend/src/context/DashboardThemeContext.jsx frontend/e2e/broker-dashboard-font-density.spec.ts frontend/tests/pages/portals/broker/BrokerProfile.test.jsx docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md docs/UI_UX_REQUIREMENTS_MATRIX.md
git commit -m "refactor(broker): remove Appearance tab and density switcher completely"
```

---

### Task 5: Integration, Live Browser Verification & Sign-Off

**Files:**
- Modify: `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`
- Modify: `docs/UI_UX_REQUIREMENTS_MATRIX.md`

- [ ] **Step 1: Run backend & frontend targeted tests + ESLint + monorepo build**

Run:
```powershell
cd backend; npx vitest run tests/controllers/profile.controller.test.ts tests/controllers/agentCredentials.controller.test.ts
cd frontend; npx vitest run tests/pages/portals/broker/BrokerProfile.test.jsx
cd frontend; npx eslint src/pages/portals/broker/BrokerProfile.jsx src/components/dashboard/DashboardLayout.jsx
npm run build
```
Expected: All targeted suites PASS, `0` ESLint errors, and production build succeeds.

- [ ] **Step 2: Run Live Browser Function Verification on `/broker/profile`**

Open `/broker/profile` in the browser (or Playwright):
- Confirm `Appearance` tab is gone.
- Select an **Office Branch** from the dropdown, save, reload, and confirm the branch persists.
- Open **Firm Licenses**, upload a sample PDF/image, confirm success toast and document row appear, and confirm zero console or failed API errors.

- [ ] **Step 3: Commit final verification updates**

```powershell
git add docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md docs/UI_UX_REQUIREMENTS_MATRIX.md
git commit -m "docs(qa): verify broker profile branch, license upload, and appearance removal"
```
