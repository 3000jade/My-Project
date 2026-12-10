# Function & Button Validation Record — Branch Management & Assignment (`FR-12.12`, `FR-12.13`, `UX-12.5`)

**Plan:** [`docs/superpowers/plans/2026-12-10-branch-management-and-assignment.md`](../superpowers/plans/2026-12-10-branch-management-and-assignment.md)  
**Requirements:** `FR-12.12`, `FR-12.13` ([`FUNCTIONAL_REQUIREMENTS_MATRIX.md`](../FUNCTIONAL_REQUIREMENTS_MATRIX.md)) · `UX-12.5` ([`UI_UX_REQUIREMENTS_MATRIX.md`](../UI_UX_REQUIREMENTS_MATRIX.md))  
**Automated Validation Run (2026-12-10):** `29 / 29` passed (`21` backend Vitest + `8` frontend Vitest) · `0` ESLint errors/warnings on new files · `npm run build` **PASS**

---

## 5-Bucket Function Validation Matrix

| TC ID | Bucket | Req ID | Layer | Given | When | Then | Automated Test | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `TC-BM-01` | Happy Path | `FR-12.12` | Backend HTTP | Public visitor or signed-in user requests office branches. | `GET /api/branches` | Returns `200` with active branches including `name` and specific street `address`. | `backend/tests/controllers/branch.controller.test.ts` | Pass |
| `TC-BM-02` | Happy Path | `FR-12.12` | Backend HTTP | Authenticated Super Admin creates and updates a branch. | `POST /api/branches` → `PATCH /api/branches/:id` | Returns `201` on create, `200` on address update, and writes audit event. | `backend/tests/controllers/branch.controller.test.ts` | Pass |
| `TC-BM-03` | Happy Path | `FR-12.13` | Backend HTTP | Authenticated Super Admin moves broker to `Pampanga` with valid 5+ char reason. | `PATCH /api/admin/users/broker-1/branch` | Returns `200` with target `branch` (name + address), `movedAgentCount`, and records `admin.user_branch_updated` audit log. | `backend/tests/routes/adminBranchAssignment.integration.test.ts` | Pass |
| `TC-BM-04` | Happy Path | `FR-2.6`, `FR-12.12` | Backend Unit | Authenticated broker updates own `branch_name`. | `PUT /api/profile` with `{ branch_name: 'Marikina (Main)' }` | Returns `200` and persists `branch_name` via Zod schema & `ProfileService`. | `backend/tests/controllers/profile.controller.test.ts` | Pass |
| `TC-BM-05` | Role/State Combo | `FR-12.13`, `UX-12.5` | Frontend UI | `MoveBranchModal` opens for a `broker` vs. an `agent`. | Inspect modal controls | Shows `"Also move supervised agents to this branch"` checkbox for brokers; hides it for agents. | `frontend/tests/components/auth/MoveBranchModal.test.jsx` | Pass |
| `TC-BM-06` | Role/State Combo | `FR-12.12`, `UX-0.6` | Frontend UI | `AdminBranchesPage` transitions through Loading, Empty, Error, and Populated states. | Mock pending promise, `[]`, rejected error, and populated array | Renders `.skeleton-shimmer`, `No office branches yet` empty state, `Retry` error alert, and populated branch table. | `frontend/tests/pages/portals/super-admin/AdminBranchesPage.test.jsx` | Pass |
| `TC-BM-07` | Role/State Combo | `FR-12.12` | Frontend UI | Client views `PropertyAgentCard` with and without `branch_name`/`branch_address`. | Render `PropertyAgentCard` | Displays branch name & office street address clearly when set; renders cleanly with zero `"undefined"` when omitted. | `frontend/tests/components/ui/sections/PropertyAgentCard.branch.test.jsx` | Pass |
| `TC-BM-08` | Invalid/Missing Input | `FR-12.12` | Backend HTTP | Blank `name`/`address` or duplicate branch name (`marikina (main)`). | `POST /api/branches` | Rejects blank input with `400` and case-insensitive duplicate name with `409 Conflict`. | `backend/tests/controllers/branch.controller.test.ts` | Pass |
| `TC-BM-09` | Invalid/Missing Input | `FR-12.13`, `UX-12.5` | Backend HTTP + UI | Missing/short reason (`< 5` chars) or unknown `branchId`. | `PATCH /api/admin/users/:id/branch` / `MoveBranchModal` | API returns `400`/`404`; modal keeps **Move Branch** button disabled until both branch and 5+ char reason are entered. | `adminBranchAssignment.integration.test.ts`, `MoveBranchModal.test.jsx` | Pass |
| `TC-BM-10` | Permissions & Security | `FR-12.12`, `FR-12.13` | Backend HTTP | Unauthenticated caller or non-admin (`broker`) calls write endpoints. | `POST /api/branches`, `PATCH /api/admin/users/:id/branch` | Returns `401 Unauthorized` (unauthenticated) and `403 Forbidden` (non-admin). | `branch.controller.test.ts`, `adminBranchAssignment.integration.test.ts` | Pass |
| `TC-BM-11` | Mid-Action / Data Safety | `FR-12.12`, `UX-0.5` | Backend HTTP + UI | Branch still has `1` broker and `2` agents assigned. | Click **Delete** in `AdminBranchesPage` / `DELETE /api/branches/:id` | UI opens confirmation `AlertDialog` first (never deletes on single click); API blocks delete with `409 Conflict` until staff are moved. | `branch.controller.test.ts`, `AdminBranchesPage.test.jsx` | Pass |

---

## Button Protection Validation Checklist (`DESIGN.md` Section 5.6)

| Screen / Component | Button | `type` | `aria-label` / Accessible Name | Disabled + Spinner on Async | Confirmation Dialog | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `AdminBranchesPage.jsx` | **Add Branch** | `type="button"` | `"Add Branch"` | N/A (opens modal) | N/A | Pass |
| `AdminBranchesPage.jsx` | **Save Branch** | `type="submit"` | `"Save Branch"` | Yes (`disabled={saving}` + `motion-safe:animate-spin`) | N/A | Pass |
| `AdminBranchesPage.jsx` | **Edit Branch** (icon) | `type="button"` | `aria-label="Edit {branch.name}"` | N/A (opens modal) | N/A | Pass |
| `AdminBranchesPage.jsx` | **Delete Branch** (icon) | `type="button"` | `aria-label="Delete {branch.name}"` | Yes (`disabled={deleting}` + spinner in dialog) | Yes (`AlertDialog`) | Pass |
| `BrokerWorkspaceDirectory.jsx` | **Move Branch** | `type="button"` | `"Move Branch"` | N/A (opens `MoveBranchModal`) | Yes (`MoveBranchModal`) | Pass |
| `MoveBranchModal.jsx` | **Move Branch** (confirm) | `type="button"` | `"Move Branch"` | Yes (`disabled={!canSubmit}` + spinner) | Requires branch + 5+ char reason | Pass |
| `PropertyAgentCard.jsx` | **Schedule Viewing** / **Inquire Now** | `type="button"` | `"Schedule Viewing"` / `"Inquire Now"` | Preserved | N/A | Pass |
