# Published Listings Picker & Developer-Only Partners Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix published listings loading in Featured Properties (`{ data: [...] }` response unwrapping + `isPublished` check) and remove all Bank partner UI/marquee rows so Partners manages and displays Developer Partners only.

**Architecture:** Adds `extractPropertiesList` and tightens `isActiveProperty` in `homepageCmsDefaults.js`, then consumes them in `AdminCmsPage.jsx`, `ArchitecturalGallerySection.jsx`, and `HomepageSectionEditors.jsx`. Cleans out all Bank marquee/dropdown code from `PartnersSection.jsx` and `HomepageSectionEditors.jsx`, hiding legacy `partner_type: 'bank'` records from both views without requiring a DB migration.

**Tech Stack:** React 19, Tailwind CSS v4, shadcn/ui, Vitest + React Testing Library, Vite.

**Spec:** Agreed decisions from the 2026-12-08 `/grill-me` interview and `implementation_plan.md`.

## Global Constraints

- Follow `DESIGN.md` tokens, `shadcn/ui` primitives, and Section 5.6 button protection rules.
- Zero database migrations; keep existing `partner` CMS content type with `partner_type: 'developer'`.
- Zero `eslint` errors or `design-guardrails/*` warnings on all modified CMS files.

## Review Focus

1. **Paginated `{ data: [...] }` property API response:** `propertyService.getProperties()` returns `{ success, data, total, page, limit, totalPages }`; both `AdminCmsPage` and `ArchitecturalGallerySection` must read `.data`. (Pinned in Tasks 1 & 2)
2. **Unpublished listings with `status: 'AVAILABLE'`:** A listing with `isPublished: false` or `is_published: false` must be excluded from Featured Properties even if its status is `AVAILABLE`. (Pinned in Task 1)
3. **Legacy `partner_type: 'bank'` rows in DB:** Must be hidden from both `PartnersSection` on `/` and `HomepageSectionEditors` in `/admin/cms`, never causing crashes or empty Bank rows. (Pinned in Task 3)

---

### Task 1: Add `extractPropertiesList` & `isPublished` Check in `homepageCmsDefaults.js`

**Files:**
- Modify: `frontend/src/components/cms/homepageCmsDefaults.js`
- Test: `frontend/tests/components/cms/homepageCmsDefaults.test.js`

**Interfaces:**
- Produces:
  - `extractPropertiesList(result: unknown) -> Array<object>`
  - Updated `isActiveProperty(property: object) -> boolean` (checks `isPublished !== false && is_published !== false` AND `Active` status)

- [ ] **Step 1: Add failing tests in `homepageCmsDefaults.test.js`**

Test `extractPropertiesList({ success: true, data: [{ id: 'p1' }] })` returns `[{ id: 'p1' }]`, and `isActiveProperty({ status: 'AVAILABLE', isPublished: false })` and `isActiveProperty({ status: 'AVAILABLE', is_published: false })` return `false`.

- [ ] **Step 2: Run test to verify RED**

Run: `Set-Location frontend; npx vitest run tests/components/cms/homepageCmsDefaults.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `extractPropertiesList` and update `isActiveProperty` & `DEFAULT_PARTNERS_SECTION` in `homepageCmsDefaults.js`**

- [ ] **Step 4: Run test to verify GREEN**

Run: `Set-Location frontend; npx vitest run tests/components/cms/homepageCmsDefaults.test.js`
Expected: PASS.

---

### Task 2: Fix Published Listings Loading in `AdminCmsPage.jsx` & `ArchitecturalGallerySection.jsx`

**Files:**
- Modify: `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx`
- Modify: `frontend/src/components/ui/sections/ArchitecturalGallerySection.jsx`
- Test: `frontend/tests/AdminCmsPage.test.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionsPart1.test.jsx`

**Interfaces:**
- Consumes: `extractPropertiesList` from `@/components/cms/homepageCmsDefaults`

- [ ] **Step 1: Update `AdminCmsPage.test.jsx` & `HomepageSectionsPart1.test.jsx` to return `{ success: true, data: [...] }` from `propertyService.getProperties`**

Assert `AdminCmsPage` renders `"Marikina Garden Home"` inside Featured Properties when `propertyService.getProperties` resolves `{ success: true, data: [...] }`, and `ArchitecturalGallerySection` renders featured cards from `{ success: true, data: [...] }`.

- [ ] **Step 2: Run tests to verify RED**

Run: `Set-Location frontend; npx vitest run tests/AdminCmsPage.test.jsx tests/components/cms/HomepageSectionsPart1.test.jsx`
Expected: FAIL because `.data` is currently ignored.

- [ ] **Step 3: Use `extractPropertiesList` in `AdminCmsPage.jsx` and `ArchitecturalGallerySection.jsx`**

- [ ] **Step 4: Run tests to verify GREEN**

Run: `Set-Location frontend; npx vitest run tests/AdminCmsPage.test.jsx tests/components/cms/HomepageSectionsPart1.test.jsx`
Expected: PASS.

---

### Task 3: Remove Partner Banks & Switch to Developer Partners Only (`HomepageSectionEditors.jsx` & `PartnersSection.jsx`)

**Files:**
- Modify: `frontend/src/components/cms/HomepageSectionEditors.jsx`
- Modify: `frontend/src/components/ui/sections/PartnersSection.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionEditors.test.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionsPart2.test.jsx`
- Test: `frontend/tests/AdminCmsPage.test.jsx`

- [ ] **Step 1: Update tests to assert Bank partners are hidden and only Developer UI exists**

1. `HomepageSectionsPart2.test.jsx`: assert `PartnersSection` renders `"Ayala Land"` (`developer`), does NOT render `"BPI Housing"` (`bank`), and renders `"Partner Developers"` without `"Group 2"`.
2. `HomepageSectionEditors.test.jsx`: assert Featured Properties shows `"Select from published listings"`, Section 4 button reads `4. Trusted Developers`, no `Partner Type` / `Bank Partner` dropdown exists, legacy `bank` partners are hidden, and adding a developer calls `onCreateItem` with `partner_type: 'developer'`.
3. `AdminCmsPage.test.jsx`: update Section 4 sidebar click from `4. Trusted Partners` to `4. Trusted Developers`.

- [ ] **Step 2: Run tests to verify RED**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionEditors.test.jsx tests/components/cms/HomepageSectionsPart2.test.jsx tests/AdminCmsPage.test.jsx`
Expected: FAIL.

- [ ] **Step 3: Update `HomepageSectionEditors.jsx` and `PartnersSection.jsx`**

1. `HomepageSectionEditors.jsx`: filter `partnerItems` to exclude `partner_type === 'bank'`, remove `Select` dropdown and unused imports, always submit `partner_type: 'developer'`, rename Section 4 copy to `Trusted Developers` / `Developer Partners` / `Add Developer`, and update Section 1 picker label to `Select from published listings`.
2. `PartnersSection.jsx`: remove `BANK_MOCKS`, `banks`, and the second `<PartnerMarqueeRow>`; render only `developers` under `"Partner Developers"`.

- [ ] **Step 4: Run tests to verify GREEN**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionEditors.test.jsx tests/components/cms/HomepageSectionsPart2.test.jsx tests/AdminCmsPage.test.jsx`
Expected: PASS.

---

### Task 4: Full Verification, Lint, Build & Knowledge Graph Update

- [ ] **Step 1: Run full CMS test suite**

Run: `Set-Location frontend; npx vitest run tests/AdminCmsPage.test.jsx tests/ContactPage.test.jsx tests/components/cms/`
Expected: All test files PASS.

- [ ] **Step 2: Run ESLint and production Vite build**

Run: `Set-Location frontend; npx eslint src/components/cms/homepageCmsDefaults.js src/components/cms/HomepageSectionEditors.jsx src/pages/portals/super-admin/AdminCmsPage.jsx; npm run build`
Expected: Zero errors/warnings on CMS files and clean build.

- [ ] **Step 3: Update project knowledge graph**

Run: `graphify update .`
Expected: Exit code 0.
