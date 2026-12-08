# Featured Properties `PropertyCard` Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the plain checkbox rows in `/admin/cms` **1. Featured Properties** with the real `PropertyCard` UI component in click-to-toggle selection mode.

**Architecture:** Adds an opt-in `selectionMode` prop to `PropertyCard.jsx` (default `false`) that turns card clicks into toggle selections with a `"Featured"` badge, then renders `PropertyCard` tiles in `HomepageSectionEditors.jsx`.

**Tech Stack:** React 19, Tailwind CSS v4, Vitest + React Testing Library, Vite.

**Spec:** Agreed decision from the 2026-12-08 `/grill-me` interview and `implementation_plan.md`.

## Global Constraints

- Do not alter `PropertyCard` behavior anywhere outside `selectionMode === true` (map pins and public listings keep two-step click/navigation behavior).
- Follow `DESIGN.md` and keep `HomepageSectionEditors.jsx` at `0` ESLint errors and `0` warnings.

## Review Focus

1. **Toggling off an already-selected `PropertyCard`:** Clicking an already-selected card in `selectionMode` must call `onSelect` to deselect it rather than navigating to `/properties/:id`. (Pinned in Task 1)
2. **Router context in tests:** `PropertyCard` uses `useNavigate()`, so `HomepageSectionEditors.test.jsx` must wrap renders in `<MemoryRouter>`. (Pinned in Task 2)

---

### Task 1: Add `selectionMode` to `PropertyCard.jsx`

**Files:**
- Modify: `frontend/src/components/ui/cards/PropertyCard.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionEditors.test.jsx`

- [ ] **Step 1: Add `selectionMode = false` prop to `PropertyCard`**

In `PropertyCard.jsx`:
- When `selectionMode` is `true`, `handleCardAction` always calls `onSelect?.(property)` and returns early (never calls `handleNavigate()`).
- Show `"Featured"` instead of `"Pinned on Map • Click again for details"` when `selectionMode && isSelected`.
- Set `aria-pressed={selectionMode ? isSelected : undefined}`.

---

### Task 2: Use `PropertyCard` in `HomepageSectionEditors.jsx`

**Files:**
- Modify: `frontend/src/components/cms/HomepageSectionEditors.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionEditors.test.jsx`
- Test: `frontend/tests/AdminCmsPage.test.jsx`

- [ ] **Step 1: Update `HomepageSectionEditors.test.jsx` to wrap in `<MemoryRouter>` and assert `PropertyCard` (`data-testid="property-card"`) renders and toggles `Featured` on click**
- [ ] **Step 2: Run tests to verify RED**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionEditors.test.jsx tests/AdminCmsPage.test.jsx`
Expected: FAIL because `PropertyCard` is not yet used in `HomepageSectionEditors.jsx`.

- [ ] **Step 3: Replace the plain checkbox rows in `HomepageSectionEditors.jsx` with `<PropertyCard selectionMode ... />` inside a responsive grid**
- [ ] **Step 4: Run tests to verify GREEN**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionEditors.test.jsx tests/AdminCmsPage.test.jsx`
Expected: PASS.

---

### Task 3: Lint, Build & Knowledge Graph Update

- [ ] **Step 1: Run ESLint and Vite production build**

Run: `Set-Location frontend; npx eslint src/components/cms/HomepageSectionEditors.jsx; npm run build`
Expected: 0 errors/warnings on `HomepageSectionEditors.jsx` and clean build.

- [ ] **Step 2: Update project knowledge graph**

Run: `graphify update .`
Expected: Exit code 0.
