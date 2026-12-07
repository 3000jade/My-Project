# Remove Client Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the Client Dashboard page (`/client/dashboard` / `ClientDashboard.jsx`) and redirect all client entry points, navigation links, breadcrumbs, and auth redirects to `/client/inquiries` without deleting any shared components or services used by other modules.

**Architecture:** Delete only `frontend/src/pages/portals/client/ClientDashboard.jsx` (the sole file exclusive to the client dashboard). Update the React Router config in `App.jsx` so `/client` and `/client/dashboard` redirect cleanly to `/client/inquiries`, remove the client `Dashboard` nav item from `DashboardSidebar.jsx`, update client landing-route helpers (`smartAuthHelpers.js`, `Header.jsx`, `DashboardHeader.jsx`, `ClientProfile.jsx`), and update the 4 affected frontend test files.

**Tech Stack:** React 19 · React Router · Vitest · ESLint

## Global Constraints

- **Do NOT delete shared modules:** Keep `MetricCard`, `PageHeader`, `StatusBadge`, `DashboardModal`, `clientUserService`, `appointmentService`, `ClientInquiries`, `ClientSavedProperties`, `ClientAppointments`, and `ClientProfile` completely intact.
- **No broken bookmarks:** Redirect `/client` (`index`) and `/client/dashboard` to `/client/inquiries` with `replace`.
- Run `npx eslint` on all touched frontend files and resolve any `design-guardrails/*` warnings.
- Run `graphify update .` after code changes.

---

## File Structure

- **Delete (Client Dashboard only):**
  - `frontend/src/pages/portals/client/ClientDashboard.jsx`
- **Modify (Routing, Nav & Redirects):**
  - `frontend/src/App.jsx` — remove `ClientDashboard` lazy import; redirect `/client` (`index`) and `/client/dashboard` to `/client/inquiries`.
  - `frontend/src/components/dashboard/DashboardSidebar.jsx` — remove the `{ to: '/client/dashboard', label: 'Dashboard', icon: LayoutDashboard }` item from the client nav list.
  - `frontend/src/components/dashboard/DashboardHeader.jsx` — remove `['/client/dashboard', ...]` title entry and change client `dashboardPath` to `'/client/inquiries'`.
  - `frontend/src/components/layout/Header.jsx` — change client portal default route from `'/client/dashboard'` to `'/client/inquiries'`.
  - `frontend/src/components/auth/smart-auth/smartAuthHelpers.js` — change client post-login default route from `'/client/dashboard'` to `'/client/inquiries'`.
  - `frontend/src/pages/portals/client/ClientProfile.jsx` — point back link and breadcrumb from `'/client/dashboard'` to `'/client/inquiries'` (`My Inquiries`).
- **Modify (Tests):**
  - `frontend/tests/components/auth/SmartAuthFlow.stepByStep.test.jsx` — update expected redirect to `'/client/inquiries'`.
  - `frontend/tests/pages/auth/LoginPage.caseSensitivity.test.jsx` — update expected redirect to `'/client/inquiries'`.
  - `frontend/tests/pages/auth/RegisterPage.test.jsx` — update expected redirect to `'/client/inquiries'`.
  - `frontend/tests/pages/portals/client/ClientPortalPages.test.jsx` — remove the `ClientDashboard` import and test case while keeping all other client portal page tests intact.

---

### Task 1: Remove `ClientDashboard.jsx` and Update Routes & Navigation

**Files:**
- Delete: `frontend/src/pages/portals/client/ClientDashboard.jsx`
- Modify: `frontend/src/App.jsx:144,424-425`
- Modify: `frontend/src/components/dashboard/DashboardSidebar.jsx:193`
- Modify: `frontend/src/components/dashboard/DashboardHeader.jsx:88,302`
- Modify: `frontend/src/components/layout/Header.jsx:76`
- Modify: `frontend/src/components/auth/smart-auth/smartAuthHelpers.js:86`
- Modify: `frontend/src/pages/portals/client/ClientProfile.jsx:296,349`

- [ ] **Step 1: Delete `frontend/src/pages/portals/client/ClientDashboard.jsx`**

Remove `frontend/src/pages/portals/client/ClientDashboard.jsx`. Do not remove any other files in `pages/portals/client/`, `components/dashboard/`, or `services/`.

- [ ] **Step 2: Update `App.jsx` routes**

Remove `const ClientDashboard = lazy(() => import('./pages/portals/client/ClientDashboard'));` and replace lines 424–425 with:
```jsx
<Route index element={<Navigate to="/client/inquiries" replace />} />
<Route path="dashboard" element={<Navigate to="/client/inquiries" replace />} />
```

- [ ] **Step 3: Update sidebar, header, auth helper, and profile links**

1. `DashboardSidebar.jsx`: remove `{ to: '/client/dashboard', label: 'Dashboard', icon: LayoutDashboard },`.
2. `DashboardHeader.jsx`: remove `['/client/dashboard', 'Dashboard', LayoutDashboard],` and update `role === 'client' ? '/client/inquiries'`.
3. `Header.jsx`: update client return path to `'/client/inquiries'`.
4. `smartAuthHelpers.js`: update client default route to `'/client/inquiries'`.
5. `ClientProfile.jsx`: update `to="/client/dashboard"` and `{ label: 'Dashboard', to: '/client/dashboard' }` to `to="/client/inquiries"` and `{ label: 'Inquiries', to: '/client/inquiries' }`.

---

### Task 2: Update Affected Tests & Run Full Verification

**Files:**
- Modify: `frontend/tests/components/auth/SmartAuthFlow.stepByStep.test.jsx:78`
- Modify: `frontend/tests/pages/auth/LoginPage.caseSensitivity.test.jsx:97`
- Modify: `frontend/tests/pages/auth/RegisterPage.test.jsx:160`
- Modify: `frontend/tests/pages/portals/client/ClientPortalPages.test.jsx:4,67-75`

- [ ] **Step 1: Update auth redirect assertions to `'/client/inquiries'`**

Update the 3 auth tests (`SmartAuthFlow.stepByStep.test.jsx`, `LoginPage.caseSensitivity.test.jsx`, `RegisterPage.test.jsx`) to expect `'/client/inquiries'`.

- [ ] **Step 2: Remove `ClientDashboard` test from `ClientPortalPages.test.jsx`**

Remove the `ClientDashboard` import and its `it('renders ClientDashboard ...')` test block while preserving tests for `ClientSavedProperties`, `ClientInquiries`, `ClientAppointments`, and `ClientProfile`.

- [ ] **Step 3: Run ESLint, Vitest, Build, and Graphify**

```powershell
cd frontend; npx eslint src/App.jsx src/components/dashboard/DashboardSidebar.jsx src/components/dashboard/DashboardHeader.jsx src/components/layout/Header.jsx src/components/auth/smart-auth/smartAuthHelpers.js src/pages/portals/client/ClientProfile.jsx
cd frontend; npx vitest run tests/components/auth/SmartAuthFlow.stepByStep.test.jsx tests/pages/auth/LoginPage.caseSensitivity.test.jsx tests/pages/auth/RegisterPage.test.jsx tests/pages/portals/client/ClientPortalPages.test.jsx
cd frontend; npm run build
graphify update .
```

Expected: 0 lint errors, all tests PASS, production build succeeds, and zero remaining references to `ClientDashboard`.
