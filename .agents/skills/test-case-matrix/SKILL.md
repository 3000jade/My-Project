---
name: test-case-matrix
description: Use when planning, building, or verifying a new feature, role transition, form, API endpoint, or bugfix to enumerate all test scenarios before coding or claiming verification is complete.
---

# Test Case Matrix (5-Bucket Scenario Design)

## Overview

Before writing implementation code—or before claiming a feature is fully tested—build a **5-Bucket Test Case Matrix** so no role combination, validation rule, permission boundary, or mid-action failure is overlooked.

## Step 1: Enumerate All 5 Scenario Buckets

Every feature MUST include scenarios across all five buckets (mark a bucket `N/A — <reason>` only if it genuinely does not apply):

1. **Happy Path (Normal Success):** Valid inputs, valid user, expected data persisted and UI updated cleanly.
2. **All Role & State Transitions (Combination Matrix):** Explicitly list every valid `Current State/Role -> Target State/Role` pair (for example: `client -> agent`, `agent -> client`, `broker -> agent`, `broker -> client`, `same -> same`). Never test only one direction and assume the reverse or cross-role path works.
3. **Invalid & Missing Inputs (Validation):** Blank required fields, boundary lengths (e.g., `< 5` chars), invalid enum values, duplicate/self-referencing IDs (e.g., `transferTargetUserId === targetUserId`), and wrong-status targets.
4. **Permissions & Security (Auth & RBAC):** Unauthenticated (`401`), wrong role (`403`), cross-tenant/cross-broker access, and self-lockout prevention.
5. **Mid-Action Failures & UI Edge Cases:** Partial/downstream error halfway through (verify nothing half-commits), double-click protection (button disabled + spinner), stale async responses when switching targets quickly, and empty/loading/error UI states.

## Step 1b: Run the 4-Step UI/UX Gap Check (Before Coding & Testing)

Check for missing UI/UX components alongside the 5 buckets:

1. **Server Rule → Screen Control:** Every backend validation rule, error (`400`/`409`), or required field must have a visible, working input, dropdown, warning, or button on screen so a user can satisfy it.
2. **All 4 Screen States (No Dead Ends):** Verify the screen or modal renders **Loading** (shimmer `Skeleton` / spinner), **Empty / Zero Items** (`EmptyState` or clear alert when dropdown lists are empty), **Error** (`Alert` with plain-English fix + `Retry`), and **Success** (toast / live update).
3. **Role-by-Role Journey:** Walk through the action as every applicable role (`Public`, `Client`, `Agent`, `Broker`, `Sales Admin`, `Super Admin`) to catch controls that exist for one role but are missing for another.
4. **`FR-*` ↔ `UX-*` Cross-Check:** Match every `FR-*` row in `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md` against its corresponding `UX-*` row in `docs/UI_UX_REQUIREMENTS_MATRIX.md` and add a test row for any missing control or state.

## Step 2: Document Each Scenario in `Given / When / Then`

Record scenarios in a compact table before writing tests:

| TC ID | Bucket | Req ID | Layer | Given | When | Then | Automated Test | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `TC-01` | Happy Path | `FR-X.Y` | Backend Unit | Starting data/state | Action performed | Expected outcome | `tests/...` | Pending |

## Step 3: Map Each Row to the Right Test Layer

- **Business rules, math, state transitions, validation:** Backend Vitest unit tests (`backend/tests/schemas/`, `backend/tests/services/`).
- **Auth (`401`/`403`), middleware validation (`400`), HTTP status codes (`409`/`200`):** Backend HTTP route integration tests (`backend/tests/routes/`).
- **Disabled buttons, conditional dropdowns, error banners, loading skeletons, copy:** Frontend Vitest + Testing Library tests (`frontend/tests/components/`).
- **Full multi-screen user flows & live function verification:** Playwright E2E or live `browser` subagent walkthrough against the running app (fill real forms, submit actions, confirm live UI updates/toasts, and verify zero console or unexpected `4xx`/`5xx` network errors).

## Step 4: Verification Rules

- **No silent gaps:** Every row in the matrix must map to a real automated test file (or explicitly state `Manual E2E only` if browser-only).
- **Watch it fail first (TDD):** Pair with `test-driven-development`—run new tests before implementing so you confirm they actually guard the scenario.
- **No blanket pass claims:** Only mark a `TC-*` row `Pass` after running its test command and observing the exact pass output.
- **Report uncovered combos honestly:** If a user asks about a scenario not yet in the automated test suite, report it as uncovered and add the missing test row before claiming full coverage.
