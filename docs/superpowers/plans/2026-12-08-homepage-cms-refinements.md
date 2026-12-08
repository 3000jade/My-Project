# Homepage CMS Sections 1–3 Refinements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refine Homepage CMS Sections 1–3 into **Featured Properties** (Active properties only), **Locations** (photo asset cards without category filters), and **Buyers Guide** (renamed from Buyer Protection, keeping the step-by-step timeline editor).

**Architecture:** Reuses existing CMS slugs (`home-gallery`, `home-neighborhoods`, `home-buyer-protection`) for zero-migration backward compatibility. Centralizes active-property filtering in `homepageCmsDefaults.js` using `resolveCanonicalStandardStatus` from `propertyService.js` so both Admin CMS and the live Homepage enforce the exact same active-listing rule.

**Tech Stack:** React 19, Tailwind CSS v4, shadcn/ui, Vitest + React Testing Library, Vite.

**Spec:** Agreed decisions from the 2026-12-08 `/grill-me` interview and `implementation_plan.md`.

## Global Constraints

- Follow `DESIGN.md` tokens, spacing, and `shadcn/ui` primitives strictly.
- Keep all buttons protected (`DESIGN.md` Section 5.6: disabled spinner during save, `type="button"`, `aria-label`, `h-11`, `gap-2`).
- Keep existing CMS slugs (`home-gallery`, `home-neighborhoods`, `home-buyer-protection`) unchanged so previously saved CMS records stay intact.
- Run `eslint` on all edited files and ensure zero errors and zero `design-guardrails/*` warnings.

## Review Focus

1. **Property status shape variations:** Backend properties may provide `status: 'AVAILABLE'`, `status: 'ACTIVE'`, `standardStatus: 'Active'`, `standard_status: 'Active'`, or omit status; `isActiveProperty` must treat `SOLD`, `RESERVED`, `INACTIVE`, `DRAFT`, `HOLD`, and `Active Under Contract` as non-active. (Pinned in Task 1)
2. **Previously featured property becomes Sold/Inactive:** Both Admin CMS and `ArchitecturalGallerySection` must drop non-active properties automatically and fall back cleanly if none remain active. (Pinned in Tasks 1 & 2)
3. **Existing saved Location items with old `supportedTypes` field:** Removing category filters must not break or crash when rendering legacy CMS records that still contain `supportedTypes`. (Pinned in Task 2)
4. **Admin CMS test selectors:** Updating labels (`1. Featured Properties`, `2. Locations`, `3. Buyers Guide`, `Save Featured Properties`) must update all test assertions cleanly without leaving stale button names. (Pinned in Tasks 3 & 4)

---

### Task 1: Add Active-Property Filtering & Updated Defaults in `homepageCmsDefaults.js`

**Files:**
- Modify: `frontend/src/components/cms/homepageCmsDefaults.js`
- Test: `frontend/tests/components/cms/homepageCmsDefaults.test.js`

**Interfaces:**
- Consumes: `resolveCanonicalStandardStatus` from `@/services/propertyService`
- Produces:
  - `isActiveProperty(property: object) -> boolean`
  - Updated `resolveFeaturedProperties(allProperties, featuredIds)` (filters to active properties only)
  - Updated `DEFAULT_NEIGHBORHOODS_SECTION` (title `'Locations'`, items without `supportedTypes`)
  - Updated `DEFAULT_BUYER_PROTECTION_SECTION` (title `'Buyers Guide'`)

- [ ] **Step 1: Add failing tests to `frontend/tests/components/cms/homepageCmsDefaults.test.js`**

Test `isActiveProperty` returns `true` for `{ status: 'AVAILABLE' }`, `{ standardStatus: 'Active' }`, `{ status: 'active' }`, and `false` for `{ status: 'SOLD' }`, `{ status: 'RESERVED' }`, `{ status: 'INACTIVE' }`, `{ standardStatus: 'Hold' }`, `{ standardStatus: 'Active Under Contract' }`. Test `resolveFeaturedProperties` drops a property whose status is `'SOLD'` even if its ID is in `featuredIds`.

- [ ] **Step 2: Run test to verify RED**

Run: `Set-Location frontend; npx vitest run tests/components/cms/homepageCmsDefaults.test.js`
Expected: FAIL (`isActiveProperty` not exported / `SOLD` property not filtered).

- [ ] **Step 3: Implement `isActiveProperty`, update `resolveFeaturedProperties`, and update defaults in `homepageCmsDefaults.js`**

Import `resolveCanonicalStandardStatus` from `@/services/propertyService`. Implement `isActiveProperty(property)` returning `Boolean(property) && resolveCanonicalStandardStatus(property.standardStatus || property.standard_status, property.status) === 'Active'`. Apply `isActiveProperty` inside `resolveFeaturedProperties`. Update `DEFAULT_NEIGHBORHOODS_SECTION` and `DEFAULT_BUYER_PROTECTION_SECTION` defaults.

- [ ] **Step 4: Run test to verify GREEN**

Run: `Set-Location frontend; npx vitest run tests/components/cms/homepageCmsDefaults.test.js`
Expected: PASS.

---

### Task 2: Update Public Homepage Sections 1–3 (`ArchitecturalGallerySection`, `NeighborhoodSpotlightsSection`, `BuyerProtectionPromiseSection`)

**Files:**
- Modify: `frontend/src/components/ui/sections/ArchitecturalGallerySection.jsx`
- Modify: `frontend/src/components/ui/sections/NeighborhoodSpotlightsSection.jsx`
- Modify: `frontend/src/components/ui/sections/BuyerProtectionPromiseSection.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionsPart1.test.jsx`

**Interfaces:**
- Consumes: `resolveFeaturedProperties`, `DEFAULT_NEIGHBORHOODS_SECTION`, `DEFAULT_BUYER_PROTECTION_SECTION` from `@/components/cms/homepageCmsDefaults`
- Produces:
  - `ArchitecturalGallerySection` displaying only Active featured properties.
  - `NeighborhoodSpotlightsSection` displaying location photo asset cards with no category filter bar.
  - `BuyerProtectionPromiseSection` with `"Buyers Guide"` fallback title.

- [ ] **Step 1: Update `frontend/tests/components/cms/HomepageSectionsPart1.test.jsx` with failing assertions**

1. Add a `SOLD` property to the `ArchitecturalGallerySection` test's `featured_property_ids` and assert it is excluded from rendered cards.
2. Assert `NeighborhoodSpotlightsSection` does NOT render `"All Properties"` or `"Single-Family"` filter buttons and renders the uploaded location `<img>` when `image` is provided.
3. Assert `BuyerProtectionPromiseSection` falls back to `"Buyers Guide"` when CMS returns `null`.

- [ ] **Step 2: Run test to verify RED**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionsPart1.test.jsx`
Expected: FAIL.

- [ ] **Step 3: Update the 3 section components**

1. `NeighborhoodSpotlightsSection.jsx`: remove `PROPERTY_CATEGORIES`, `activeFilter` state, unused Tabler icons, and the category filter button bar; render `stories` directly in the accordion with photo asset `<img>`.
2. `BuyerProtectionPromiseSection.jsx`: update fallback heading to `'Buyers Guide'`.
3. `ArchitecturalGallerySection.jsx`: ensure active-only filtering via `resolveFeaturedProperties` works cleanly with `propertyService.getProperties`.

- [ ] **Step 4: Run test to verify GREEN**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionsPart1.test.jsx`
Expected: PASS.

---

### Task 3: Update `HomepageSectionEditors.jsx` (Featured Properties, Locations Assets, Buyers Guide)

**Files:**
- Modify: `frontend/src/components/cms/HomepageSectionEditors.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionEditors.test.jsx`
- Test: `frontend/tests/AdminCmsPage.test.jsx`

**Interfaces:**
- Consumes: `isActiveProperty` from `@/components/cms/homepageCmsDefaults`
- Produces: Updated 7-section Homepage editor with:
  - `1. Featured Properties` (active properties only, `Save Featured Properties`)
  - `2. Locations` (photo asset card editor with `CmsMediaField`, no `Property Categories` checkboxes, `Save Locations`)
  - `3. Buyers Guide` (step-by-step timeline editor, `Save Buyers Guide`)

- [ ] **Step 1: Update `HomepageSectionEditors.test.jsx` and `AdminCmsPage.test.jsx` with new labels & active-only assertions**

1. Assert sidebar buttons read `1. Featured Properties`, `2. Locations`, `3. Buyers Guide`.
2. Pass a `SOLD` property alongside active properties and assert the `SOLD` property is NOT rendered in the Featured Properties picker.
3. Click `2. Locations` and assert `"Property Categories"` / `"Single-Family"` checkboxes are NOT present, while `"Location Photo"` media field IS present.
4. Update save button queries from `Save Architectural Gallery` to `Save Featured Properties`.

- [ ] **Step 2: Run tests to verify RED**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionEditors.test.jsx tests/AdminCmsPage.test.jsx`
Expected: FAIL.

- [ ] **Step 3: Update `frontend/src/components/cms/HomepageSectionEditors.jsx`**

1. Rename `HOMEPAGE_SECTIONS` items 1–3, card headings, and save buttons.
2. Filter `properties` through `isActiveProperty` for `filteredProperties` and selected order list; label the picker `"Select From Active Properties"`.
3. Remove `NEIGHBORHOOD_TYPES` and the Property Categories checkbox block from Section 2 (`Locations`), placing `CmsMediaField` at the top of each location card.
4. Rename Section 3 headings and labels to `Buyers Guide`.

- [ ] **Step 4: Run tests to verify GREEN**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionEditors.test.jsx tests/AdminCmsPage.test.jsx`
Expected: PASS.

---

### Task 4: Full Verification, Lint Guardrails, Build & Knowledge Graph Update

**Files:**
- Verify all edited files from Tasks 1–3.

- [ ] **Step 1: Run full CMS test suite**

Run: `Set-Location frontend; npx vitest run tests/AdminCmsPage.test.jsx tests/ContactPage.test.jsx tests/components/cms/`
Expected: All test files PASS.

- [ ] **Step 2: Run ESLint on all edited files**

Run: `Set-Location frontend; npx eslint src/components/cms/homepageCmsDefaults.js src/components/cms/HomepageSectionEditors.jsx`
Expected: Zero errors and zero `design-guardrails/*` warnings.

- [ ] **Step 3: Run production build & update graphify**

Run: `Set-Location frontend; npm run build` and `graphify update .`
Expected: Exit code 0.
