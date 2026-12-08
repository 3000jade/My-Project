# Homepage CMS Cleanup & 7-Section Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the legacy visual CMS studio and extra Homepage CMS blocks, wire the 7 chosen Homepage sections (Architectural Gallery, Neighborhood Spotlights, Buyer Protection Promise, Partners, Client Stories, Awards Showcase, and Footer) to live CMS data, and rebuild `/admin/cms` as a simple 4-tab direct-save form editor (Homepage, About Us, Contact, Guides).

**Architecture:** Zero database or backend schema changes are required. Existing `cms_contents` endpoints store per-section configuration in `page` records (`home-gallery`, `home-neighborhoods`, `home-buyer-protection`, `home-partners`, `home-client-stories`, `home-awards`, `site-footer`) while reusing existing `partner`, `award`, `staff`, `office`, and `article` content types. A shared defaults/normalization module (`homepageCmsDefaults.js`) keeps the public sections and admin forms in sync and guarantees graceful fallbacks when CMS records are empty or unreachable.

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui (`frontend/src/components/ui/`), Lucide React, Vitest + React Testing Library, existing Express/Supabase CMS API (`frontend/src/services/cmsService.js`, `frontend/src/services/propertyService.js`).

**Spec:** Agreed requirements from the `/grill-me` design interview on 2026-12-08 (captured in the Goal, File Structure, and Task interfaces below).

## Global Constraints

- Follow `DESIGN.md` strictly for all UI tokens, spacing, typography, and colors (no unapproved hex colors or arbitrary Tailwind values).
- Reuse `shadcn/ui` components in `frontend/src/components/ui/` (`Card`, `Button`, `Input`, `Textarea`, `Label`, `Tabs`, `Badge`, `Alert`, `Skeleton`, `AlertDialog`, `Select`) and layout primitives (`PageContainer`, `SectionStack`) before custom markup.
- Protect every button (`DESIGN.md` Section 5.6): disable with loading spinner during async saves/uploads, require confirmation dialog (`CmsDeleteDialog`) for deletes, max one solid primary CTA per view/card footer, explicit `type="button"` on non-submit buttons, `aria-label` on icon-only buttons, `44px` (`h-11` / `min-h-11`) touch targets with `gap-2`.
- Keep `ProposalReviewDrawer.jsx` (used by `BrokerProperties.jsx`) and `CmsDeleteDialog.jsx` intact.
- Keep `ListingHeroGallery.jsx` hardcoded as-is (do not add Hero to CMS); remove only its obsolete `useLiveEdit` / `home-hero` CMS hooks.
- Run `npm run lint` in `frontend/` and resolve all `design-guardrails/*` warnings on created/edited files before finishing.
- No database migrations or backend API breaking changes.

## Review Focus

1. **Empty or failed CMS API response on public Homepage:** Every one of the 7 sections must render its default fallback content without crashing or showing blank boxes when `cmsService` rejects or returns `null`/`[]`. (Pinned in Tasks 3 & 4)
2. **Stale/deleted property IDs in Architectural Gallery:** If an admin selected property IDs that were later deleted or archived, `ArchitecturalGallerySection` must ignore missing IDs and fall back to default/available properties instead of rendering broken cards. (Pinned in Tasks 1 & 3)
3. **Unsafe external URLs in Footer CMS:** If an admin pastes a `javascript:` or malformed URL into Footer external links, `Footer.jsx` must fall back to the safe default URL or omit the unsafe href. (Pinned in Tasks 1 & 4)
4. **Double-click save / delete race in Admin CMS:** Clicking Save or Delete twice rapidly must be blocked by disabled loading state so duplicate `page` slugs or duplicate records are never created. (Pinned in Tasks 5 & 7)
5. **Preserving About, Contact, Guides & Broker flows after legacy cleanup:** Deleting the 15 legacy CMS files must leave zero dangling imports in `BrokerProperties.jsx`, `AboutPage.jsx`, `ContactPage.jsx`, `GuidesPage.jsx`, `PropertiesPage.jsx`, or `ListingHeroGallery.jsx`. (Pinned in Task 2)

---

## File Structure

### Delete (Obsolete Legacy CMS Bloat)
- `frontend/src/components/cms/AboutLiveCanvas.jsx`
- `frontend/src/components/cms/BannerControlsPanel.jsx`
- `frontend/src/components/cms/CmsLeadCaptureSection.jsx`
- `frontend/src/components/cms/CmsPaymentTermsSection.jsx`
- `frontend/src/components/cms/CmsPublicSections.jsx`
- `frontend/src/components/cms/ContactLiveCanvas.jsx`
- `frontend/src/components/cms/GuidesLiveCanvas.jsx`
- `frontend/src/components/cms/HomeLiveCanvas.jsx`
- `frontend/src/components/cms/LiveCmsEditor.jsx`
- `frontend/src/components/cms/LiveCmsPrimitives.jsx`
- `frontend/src/components/cms/LivePreviewFrame.jsx`
- `frontend/src/components/cms/VisualInspectorPanel.jsx`
- `frontend/src/components/cms/cmsSectionRegistry.js`
- `frontend/src/components/cms/cmsStyleUtils.js`
- `frontend/src/components/cms/livePreviewBridge.js`
- Obsolete tests for deleted files:
  - `frontend/tests/CmsPublicBanner.test.jsx`
  - `frontend/tests/ContactLiveCanvas.test.jsx`
  - `frontend/tests/HomeLiveCanvas.test.jsx`
  - `frontend/tests/LiveCmsEditor.test.jsx`
  - `frontend/tests/LivePreviewFrame.test.jsx`
  - `frontend/tests/VisualInspectorPanel.test.jsx`
  - `frontend/tests/components/cms/CmsCampaignSections.test.jsx`
  - `frontend/tests/components/cms/CmsPublicSections.test.jsx`
  - `frontend/tests/components/cms/LiveCmsEditor.test.jsx`
  - `frontend/tests/components/cms/VisualInspectorPanel.test.jsx`
  - `frontend/tests/components/cms/cmsSectionRegistry.test.js`

### Keep Untouched
- `frontend/src/components/cms/CmsDeleteDialog.jsx`
- `frontend/src/components/cms/ProposalReviewDrawer.jsx` (used by `BrokerProperties.jsx`)
- `frontend/tests/components/cms/ProposalReviewDrawer.test.jsx`

### Create (Clean, Focused Modules)
- `frontend/src/components/cms/homepageCmsDefaults.js` — slugs, default payloads for all 7 sections, `normalizeSectionPayload`, `sanitizeExternalUrl`, `mapPropertyToGalleryCard`.
- `frontend/src/components/cms/CmsMediaField.jsx` — reusable image URL + upload field powered by `cmsService.uploadMedia`.
- `frontend/src/components/cms/HomepageSectionEditors.jsx` — clean form editors for all 7 Homepage sections.
- `frontend/src/components/cms/SecondaryPagesCmsEditors.jsx` — clean form editors for About Us (intro + staff), Contact (intro + offices), and Guides (articles).

### Modify
- `frontend/src/pages/public/Home.jsx` — remove `LiveEditProvider`, `CmsPublicBanner`, `CmsPaymentTermsSection`, `CmsLeadCaptureSection`, `CmsPublicCollectionsAndFaqs`.
- `frontend/src/components/ui/sections/ListingHeroGallery.jsx` — remove `useLiveEdit` and `home-hero` CMS fetch; keep Hero static/as-is.
- `frontend/src/pages/public/PropertiesPage.jsx` — remove `LiveEditProvider` and `CmsPublicBanner`.
- `frontend/src/pages/public/AboutPage.jsx` — remove `LiveEditProvider` and `LiveEditableText` wrappers while keeping CMS data rendering.
- `frontend/src/pages/public/ContactPage.jsx` — remove `LiveEditProvider` and `LiveEditableText` wrappers while keeping CMS data rendering.
- `frontend/src/pages/public/GuidesPage.jsx` — remove `LiveEditProvider` and `LiveEditableText` wrappers while keeping CMS data rendering.
- `frontend/src/components/ui/sections/ArchitecturalGallerySection.jsx` — load `home-gallery` + real listed properties.
- `frontend/src/components/ui/sections/NeighborhoodSpotlightsSection.jsx` — load `home-neighborhoods`.
- `frontend/src/components/ui/sections/BuyerProtectionPromiseSection.jsx` — load `home-buyer-protection`.
- `frontend/src/components/ui/sections/PartnersSection.jsx` — load `home-partners` headings + existing `partner` items.
- `frontend/src/components/ui/sections/ClientStoriesSection.jsx` — load `home-client-stories`.
- `frontend/src/components/ui/sections/AwardsShowcase.jsx` — load `home-awards` headings + existing `award` items.
- `frontend/src/components/layout/Footer.jsx` — load `site-footer` (company details, contact, hours, branches text, external links, copyright; internal routes fixed).
- `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx` — rebuild as 4-tab direct-save CMS workspace.

---

### Task 1: Shared Homepage CMS Schema, Defaults & Pure Helpers

**Files:**
- Create: `frontend/src/components/cms/homepageCmsDefaults.js`
- Test: `frontend/tests/components/cms/homepageCmsDefaults.test.js`

**Interfaces:**
- Consumes: none (pure JS module)
- Produces:
  - `HOMEPAGE_CMS_SLUGS`: `{ gallery: 'home-gallery', neighborhoods: 'home-neighborhoods', buyerProtection: 'home-buyer-protection', partners: 'home-partners', clientStories: 'home-client-stories', awards: 'home-awards', footer: 'site-footer' }`
  - `DEFAULT_GALLERY_SECTION`: `{ subtitle, title, description, featured_property_ids: [] }`
  - `DEFAULT_NEIGHBORHOODS_SECTION`: `{ subtitle, title, description, items: [...] }`
  - `DEFAULT_BUYER_PROTECTION_SECTION`: `{ subtitle, title, description, steps: [...] }`
  - `DEFAULT_PARTNERS_SECTION`: `{ subtitle, title, description }`
  - `DEFAULT_CLIENT_STORIES_SECTION`: `{ subtitle, title, stories: [...] }`
  - `DEFAULT_AWARDS_SECTION`: `{ subtitle, title, description }`
  - `DEFAULT_FOOTER_SECTION`: `{ company_name, accreditation, address, phone, email, website_url, join_url, youtube_url, office_hours, branches_summary, copyright_text }`
  - `sanitizeExternalUrl(url: string, fallback?: string) -> string`
  - `mergeSectionPayload(cmsItem: object | null, defaults: object) -> object`
  - `mapPropertyToGalleryCard(property: object) -> object`

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/components/cms/homepageCmsDefaults.test.js` testing:
1. `sanitizeExternalUrl` accepts `https://` and `http://` URLs, rejects `javascript:alert(1)` and empty strings by returning `fallback`.
2. `mergeSectionPayload(null, DEFAULT_FOOTER_SECTION)` returns defaults unchanged; when given `{ title: 'Custom', payload: { phone: '+63 900 000 0000' } }`, merges payload over defaults without dropping unset default keys.
3. `mapPropertyToGalleryCard` maps a backend property object (`id`, `title`, `price`, `city`, `province`, `bedrooms`, `bathrooms`, `floor_area`, `property_type`, `listing_type`, `images`) into the card shape `ArchitecturalGallerySection` expects (`id`, `title`, `location`, `price`, `specs`, `image`, `status`, `propertySubType`).
4. `resolveFeaturedProperties(allProperties, featuredIds)` preserves admin-chosen order, silently drops missing/deleted IDs, and returns `[]` when none match.

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location frontend; npx vitest run tests/components/cms/homepageCmsDefaults.test.js`
Expected: FAIL because `homepageCmsDefaults.js` does not exist.

- [ ] **Step 3: Implement `frontend/src/components/cms/homepageCmsDefaults.js`**

Export `HOMEPAGE_CMS_SLUGS`, all 7 `DEFAULT_*_SECTION` constants (seeded with the current copy/defaults from the 7 sections and `Footer.jsx`), `sanitizeExternalUrl`, `mergeSectionPayload`, `mapPropertyToGalleryCard`, and `resolveFeaturedProperties`.

- [ ] **Step 4: Run test to verify it passes**

Run: `Set-Location frontend; npx vitest run tests/components/cms/homepageCmsDefaults.test.js`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/cms/homepageCmsDefaults.js frontend/tests/components/cms/homepageCmsDefaults.test.js
git commit -m "feat(cms): add shared homepage CMS slugs, defaults, and helpers"
```

---

### Task 2: Remove Legacy CMS Studio, Old Public Blocks & Obsolete Tests

**Files:**
- Delete: the 15 obsolete files in `frontend/src/components/cms/` and 11 obsolete test files listed in File Structure.
- Modify: `frontend/src/pages/public/Home.jsx`
- Modify: `frontend/src/components/ui/sections/ListingHeroGallery.jsx`
- Modify: `frontend/src/pages/public/PropertiesPage.jsx`
- Modify: `frontend/src/pages/public/AboutPage.jsx`
- Modify: `frontend/src/pages/public/ContactPage.jsx`
- Modify: `frontend/src/pages/public/GuidesPage.jsx`
- Modify: `frontend/tests/ContactPage.test.jsx`

**Interfaces:**
- Consumes: none
- Produces: Clean public pages with zero imports of deleted CMS components (`LiveCmsEditor`, `CmsPublicSections`, `CmsPaymentTermsSection`, `CmsLeadCaptureSection`), while `AboutPage`, `ContactPage`, and `GuidesPage` continue reading from `cmsService` directly and `BrokerProperties.jsx` continues using `ProposalReviewDrawer`.

- [ ] **Step 1: Clean legacy CMS imports and wrappers from the 6 public files**

1. `Home.jsx`: remove `LiveEditProvider`, `CmsPublicBanner`, `CmsPaymentTermsSection`, `CmsLeadCaptureSection`, `CmsPublicCollectionsAndFaqs` imports and JSX.
2. `ListingHeroGallery.jsx`: remove `useLiveEdit` and `cmsService` imports and the `home-hero` `useEffect`/`useMemo`; keep the static hero copy and search controls intact.
3. `PropertiesPage.jsx`: remove `LiveEditProvider` and `CmsPublicBanner` imports and JSX.
4. `AboutPage.jsx`, `ContactPage.jsx`, `GuidesPage.jsx`: remove `LiveEditProvider` and `LiveEditableText` imports; replace `<LiveEditableText value={x} ... />` with `{x}` and remove unused inline-save handlers (`savePageField`, `saveArticleField`) that were only used by `LiveEditableText`. Keep all `cmsService.getPublicContentBySlug` / `getPublicContents` data fetching intact.

- [ ] **Step 2: Delete the 15 obsolete CMS component files and 11 obsolete test files**

Delete only the files listed under "Delete" in File Structure. Do NOT delete `CmsDeleteDialog.jsx`, `ProposalReviewDrawer.jsx`, or `ProposalReviewDrawer.test.jsx`.

- [ ] **Step 3: Update `frontend/tests/ContactPage.test.jsx`**

Remove the obsolete `vi.mock('../src/components/cms/LiveCmsEditor', ...)` block and ensure `cmsService.getPublicContents` defaults to `vi.fn().mockResolvedValue([])` so `ContactPage.test.jsx` passes cleanly.

- [ ] **Step 4: Verify no dangling imports remain and tests pass**

Run:
```powershell
Get-ChildItem -Path "frontend\src","frontend\tests" -Recurse -File | Select-String -Pattern "LiveCmsEditor|LiveCmsPrimitives|LivePreviewFrame|livePreviewBridge|VisualInspectorPanel|BannerControlsPanel|HomeLiveCanvas|AboutLiveCanvas|ContactLiveCanvas|GuidesLiveCanvas|CmsPublicSections|CmsPaymentTermsSection|CmsLeadCaptureSection|cmsSectionRegistry|cmsStyleUtils"
Set-Location frontend; npx vitest run tests/ContactPage.test.jsx tests/components/cms/ProposalReviewDrawer.test.jsx
```
Expected: zero matches from `Select-String` (except `AdminCmsPage.jsx` until Task 7), and both test files PASS.

- [ ] **Step 5: Commit**

```powershell
git add -A
git commit -m "chore(cms): remove legacy visual CMS studio and unused homepage blocks"
```

---

### Task 3: Wire Homepage Sections 1–3 to CMS (`ArchitecturalGallerySection`, `NeighborhoodSpotlightsSection`, `BuyerProtectionPromiseSection`)

**Files:**
- Modify: `frontend/src/components/ui/sections/ArchitecturalGallerySection.jsx`
- Modify: `frontend/src/components/ui/sections/NeighborhoodSpotlightsSection.jsx`
- Modify: `frontend/src/components/ui/sections/BuyerProtectionPromiseSection.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionsPart1.test.jsx`

**Interfaces:**
- Consumes: `HOMEPAGE_CMS_SLUGS`, `DEFAULT_GALLERY_SECTION`, `DEFAULT_NEIGHBORHOODS_SECTION`, `DEFAULT_BUYER_PROTECTION_SECTION`, `mergeSectionPayload`, `mapPropertyToGalleryCard`, `resolveFeaturedProperties` from `@/components/cms/homepageCmsDefaults`; `cmsService.getPublicContentBySlug`; `propertyService.getProperties`.
- Produces: Public sections 1, 2, and 3 reading live CMS data with graceful fallback to defaults.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/components/cms/HomepageSectionsPart1.test.jsx` testing:
1. `ArchitecturalGallerySection` fetches `home-gallery` and `propertyService.getProperties`, renders CMS `title`/`subtitle` and the matched featured properties in admin order, and ignores stale/deleted IDs.
2. `ArchitecturalGallerySection` falls back to default cards when `cmsService` rejects or `featured_property_ids` is empty.
3. `NeighborhoodSpotlightsSection` fetches `home-neighborhoods`, renders CMS heading and custom neighborhood cards (including uploaded image URL when set), and falls back to defaults on error.
4. `BuyerProtectionPromiseSection` fetches `home-buyer-protection`, renders CMS heading and custom steps (title, badge, short/extended description, stats), and falls back to defaults on error.

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionsPart1.test.jsx`
Expected: FAIL because the 3 sections do not fetch CMS data yet.

- [ ] **Step 3: Wire the 3 sections to CMS**

1. `ArchitecturalGallerySection.jsx`: fetch `cmsService.getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.gallery)` and `propertyService.getProperties({ limit: 50 })`. Resolve featured cards via `resolveFeaturedProperties` + `mapPropertyToGalleryCard`; fall back to `GALLERY_ITEMS` if none resolved. Render CMS `subtitle`, `title`, `description`.
2. `NeighborhoodSpotlightsSection.jsx`: fetch `cmsService.getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.neighborhoods)`. Merge with `DEFAULT_NEIGHBORHOODS_SECTION`; render CMS `subtitle`, `title`, `description`, and `items` (preserving category filter + active card selection).
3. `BuyerProtectionPromiseSection.jsx`: fetch `cmsService.getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.buyerProtection)`. Merge with `DEFAULT_BUYER_PROTECTION_SECTION`; map each step's icon key (or index fallback) to the existing Tabler icon and render CMS `subtitle`, `title`, `description`, and `steps`.

- [ ] **Step 4: Run test to verify it passes**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionsPart1.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/ui/sections/ArchitecturalGallerySection.jsx frontend/src/components/ui/sections/NeighborhoodSpotlightsSection.jsx frontend/src/components/ui/sections/BuyerProtectionPromiseSection.jsx frontend/tests/components/cms/HomepageSectionsPart1.test.jsx
git commit -m "feat(cms): wire gallery, neighborhoods, and buyer protection sections to CMS"
```

---

### Task 4: Wire Homepage Sections 4–7 to CMS (`PartnersSection`, `ClientStoriesSection`, `AwardsShowcase`, `Footer`)

**Files:**
- Modify: `frontend/src/components/ui/sections/PartnersSection.jsx`
- Modify: `frontend/src/components/ui/sections/ClientStoriesSection.jsx`
- Modify: `frontend/src/components/ui/sections/AwardsShowcase.jsx`
- Modify: `frontend/src/components/layout/Footer.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionsPart2.test.jsx`

**Interfaces:**
- Consumes: `HOMEPAGE_CMS_SLUGS`, `DEFAULT_PARTNERS_SECTION`, `DEFAULT_CLIENT_STORIES_SECTION`, `DEFAULT_AWARDS_SECTION`, `DEFAULT_FOOTER_SECTION`, `mergeSectionPayload`, `sanitizeExternalUrl` from `@/components/cms/homepageCmsDefaults`; `cmsService.getPublicContentBySlug`, `cmsService.getPublicContents`.
- Produces: Public sections 4, 5, 6, and Footer reading live CMS data with graceful fallbacks and safe external URL handling.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/components/cms/HomepageSectionsPart2.test.jsx` testing:
1. `PartnersSection` renders CMS section heading (`home-partners`) alongside Developer and Bank marquee items (`partner`).
2. `ClientStoriesSection` renders CMS heading and custom client quotes from `home-client-stories`, and falls back to defaults on error.
3. `AwardsShowcase` renders CMS section heading (`home-awards`) alongside `award` items.
4. `Footer` renders CMS company name, accreditation, address, phone, email, office hours, branches summary, and copyright from `site-footer`; keeps internal links (`/`, `/properties`, `/guides`, `/about`, `/contact`, `/privacy`, `/terms`) fixed; rejects `javascript:` external URLs by falling back to safe defaults.

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionsPart2.test.jsx`
Expected: FAIL.

- [ ] **Step 3: Wire the 4 components to CMS**

1. `PartnersSection.jsx`: alongside existing `getPublicContents('partner')`, fetch `getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.partners)` and render `subtitle`, `title`, `description` with `DEFAULT_PARTNERS_SECTION` fallback.
2. `ClientStoriesSection.jsx`: fetch `getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.clientStories)`, merge with `DEFAULT_CLIENT_STORIES_SECTION`, and render `subtitle`, `title`, and `stories`.
3. `AwardsShowcase.jsx`: alongside existing `getPublicContents('award')`, fetch `getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.awards)` and render `subtitle`, `title`, `description` with `DEFAULT_AWARDS_SECTION` fallback.
4. `Footer.jsx`: fetch `getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.footer)`, merge with `DEFAULT_FOOTER_SECTION`, sanitize `website_url`/`join_url`/`youtube_url` with `sanitizeExternalUrl`, and keep all `<Link to="...">` internal navigation items fixed.

- [ ] **Step 4: Run test to verify it passes**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionsPart2.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/ui/sections/PartnersSection.jsx frontend/src/components/ui/sections/ClientStoriesSection.jsx frontend/src/components/ui/sections/AwardsShowcase.jsx frontend/src/components/layout/Footer.jsx frontend/tests/components/cms/HomepageSectionsPart2.test.jsx
git commit -m "feat(cms): wire partners, client stories, awards, and footer to CMS"
```

---

### Task 5: Build Reusable Media Field & Homepage 7-Section Form Editors

**Files:**
- Create: `frontend/src/components/cms/CmsMediaField.jsx`
- Create: `frontend/src/components/cms/HomepageSectionEditors.jsx`
- Test: `frontend/tests/components/cms/HomepageSectionEditors.test.jsx`

**Interfaces:**
- Consumes: `HOMEPAGE_CMS_SLUGS`, all 7 `DEFAULT_*_SECTION` constants, `mergeSectionPayload` from `@/components/cms/homepageCmsDefaults`; `cmsService.uploadMedia`; `shadcn/ui` primitives.
- Produces:
  - `CmsMediaField({ label, value, onChange, disabled })` — URL input + file upload button (with loading spinner while uploading, `h-11`, `type="button"`).
  - `HomepageSectionEditors({ contents, properties, onSavePageSection, onCreateItem, onUpdateItem, onRequestDelete, savingKey })` — left section selector (1–7) + clean form editor for the active section:
    1. **Architectural Gallery:** heading/subtitle/description + searchable property checklist from `properties` (with up/down reorder for selected properties).
    2. **Neighborhood Spotlights:** heading/subtitle + add/edit/remove neighborhood cards with `CmsMediaField` and property type checkboxes.
    3. **Buyer Protection Promise:** heading/subtitle + add/edit/remove step cards (badge, title, short/extended description, 2 metrics).
    4. **Trusted Partners:** heading/subtitle + Developer/Bank partner CRUD with `CmsMediaField` (uses `partner` type).
    5. **Client Stories:** heading/subtitle + add/edit/remove client quotes (quote, author, location).
    6. **Awards Showcase:** heading/subtitle + award CRUD (title, year, organization, summary, `CmsMediaField`) (uses `award` type).
    7. **Site Footer:** company name, accreditation, address, phone, email, office hours, branches summary, external links, copyright text.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/components/cms/HomepageSectionEditors.test.jsx` testing:
1. Switching between all 7 homepage section panels works.
2. Architectural Gallery lets admin toggle a real property from `properties` and calls `onSavePageSection('home-gallery', ...)` with updated `featured_property_ids`.
3. Client Stories lets admin add a quote and calls `onSavePageSection('home-client-stories', ...)` with the new story.
4. Footer editor updates phone/address and calls `onSavePageSection('site-footer', ...)`.
5. Save button is disabled with loading state while `savingKey` matches the active section (prevents double-click).

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionEditors.test.jsx`
Expected: FAIL.

- [ ] **Step 3: Implement `CmsMediaField.jsx` and `HomepageSectionEditors.jsx`**

Use only `DESIGN.md` tokens and `shadcn/ui` components (`Card`, `Button`, `Input`, `Textarea`, `Label`, `Badge`, `Select`). Follow every button protection rule (`type="button"`, `aria-label` on icon-only buttons, `h-11`, `gap-2`, disabled spinner during save/upload, max 1 solid primary CTA per section card).

- [ ] **Step 4: Run test to verify it passes**

Run: `Set-Location frontend; npx vitest run tests/components/cms/HomepageSectionEditors.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/cms/CmsMediaField.jsx frontend/src/components/cms/HomepageSectionEditors.jsx frontend/tests/components/cms/HomepageSectionEditors.test.jsx
git commit -m "feat(cms): add media upload field and 7-section homepage editors"
```

---

### Task 6: Build Clean About, Contact & Guides CMS Editors

**Files:**
- Create: `frontend/src/components/cms/SecondaryPagesCmsEditors.jsx`
- Test: `frontend/tests/components/cms/SecondaryPagesCmsEditors.test.jsx`

**Interfaces:**
- Consumes: `CmsMediaField` from `@/components/cms/CmsMediaField`; `shadcn/ui` primitives.
- Produces:
  - `AboutCmsEditor({ contents, onSavePageSection, onCreateItem, onUpdateItem, onRequestDelete, savingKey })` — edits `about` page intro + `staff` records (name, role, department, photo via `CmsMediaField`).
  - `ContactCmsEditor({ contents, onSavePageSection, onCreateItem, onUpdateItem, onRequestDelete, savingKey })` — edits `contact` page intro/phone/email/response time + `office` branch records (name, address, phone, email, hours).
  - `GuidesCmsEditor({ contents, onCreateItem, onUpdateItem, onRequestDelete, savingKey })` — CRUD for `article` records (title, slug, summary, body, cover image via `CmsMediaField`).

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/components/cms/SecondaryPagesCmsEditors.test.jsx` testing:
1. `AboutCmsEditor` saves `about` page title/summary and creates a `staff` item.
2. `ContactCmsEditor` saves `contact` page details and triggers `onRequestDelete` for an office branch.
3. `GuidesCmsEditor` creates an `article` with auto-generated slug from title when slug is left blank.

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location frontend; npx vitest run tests/components/cms/SecondaryPagesCmsEditors.test.jsx`
Expected: FAIL.

- [ ] **Step 3: Implement `SecondaryPagesCmsEditors.jsx`**

Keep forms concise, consistent with `HomepageSectionEditors`, and compliant with `DESIGN.md` button protection and `shadcn/ui` rules.

- [ ] **Step 4: Run test to verify it passes**

Run: `Set-Location frontend; npx vitest run tests/components/cms/SecondaryPagesCmsEditors.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/cms/SecondaryPagesCmsEditors.jsx frontend/tests/components/cms/SecondaryPagesCmsEditors.test.jsx
git commit -m "feat(cms): add clean form editors for About, Contact, and Guides"
```

---

### Task 7: Rebuild `AdminCmsPage.jsx` as a 4-Tab Direct-Save Workspace

**Files:**
- Modify: `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx`
- Test: `frontend/tests/AdminCmsPage.test.jsx`

**Interfaces:**
- Consumes: `HomepageSectionEditors`, `AboutCmsEditor`, `ContactCmsEditor`, `GuidesCmsEditor`, `CmsDeleteDialog`, `cmsService`, `propertyService`, `PageContainer`, `SectionStack`.
- Produces: Clean 4-tab Admin CMS page (`Homepage`, `About Us`, `Contact`, `Guides`) with direct `PUBLISHED` saves, inline status alerts, refresh button, and `CmsDeleteDialog` confirmation for deletes.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/AdminCmsPage.test.jsx` testing:
1. Renders 4 tabs (`Homepage`, `About Us`, `Contact`, `Guides`) with no iframe preview, no viewport switcher, and no Draft/Publish toggle.
2. Saving a Homepage section that does not exist yet calls `cmsService.createContent` with `content_type: 'page'`, `slug`, and `status: 'PUBLISHED'`.
3. Saving a Homepage section that already exists calls `cmsService.updateContent(existing.id, ...)` with `status: 'PUBLISHED'`.
4. Deleting an item opens `CmsDeleteDialog` and calls `cmsService.deleteContent(id)` only after confirmation.

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location frontend; npx vitest run tests/AdminCmsPage.test.jsx`
Expected: FAIL against the old `AdminCmsPage.jsx`.

- [ ] **Step 3: Rewrite `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx`**

Replace the old 692-line visual studio with the clean 4-tab workspace:
- Load `cmsService.listAdminContents()` and `propertyService.getProperties({ limit: 100 })` on mount.
- Implement `handleSavePageSection(slug, data)` (upsert `content_type: 'page'`, `status: 'PUBLISHED'`), `handleCreateItem(payload)`, `handleUpdateItem(id, payload)`, and `handleConfirmDelete()` with `savingKey` locking to prevent double-submits.
- Render `Tabs` (`Homepage`, `About Us`, `Contact`, `Guides`), `Alert` for errors/success, `Skeleton` while loading, and `CmsDeleteDialog` for destructive actions.

- [ ] **Step 4: Run test to verify it passes**

Run: `Set-Location frontend; npx vitest run tests/AdminCmsPage.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/pages/portals/super-admin/AdminCmsPage.jsx frontend/tests/AdminCmsPage.test.jsx
git commit -m "feat(cms): rebuild AdminCmsPage as 4-tab direct-save editor"
```

---

### Task 8: Final Integration Verification, Lint Guardrails & Knowledge Graph Update

**Files:**
- Verify all files created/modified in Tasks 1–7.

- [ ] **Step 1: Run all CMS and affected public page tests**

Run:
```powershell
Set-Location frontend; npx vitest run tests/AdminCmsPage.test.jsx tests/ContactPage.test.jsx tests/components/cms/
```
Expected: All test files PASS.

- [ ] **Step 2: Run production Vite build to verify zero broken imports**

Run:
```powershell
Set-Location frontend; npm run build
```
Expected: Exit code 0, bundle completes cleanly.

- [ ] **Step 3: Run ESLint on all created and modified files and fix any `design-guardrails/*` warnings**

Run:
```powershell
Set-Location frontend; npx eslint src/components/cms/homepageCmsDefaults.js src/components/cms/CmsMediaField.jsx src/components/cms/HomepageSectionEditors.jsx src/components/cms/SecondaryPagesCmsEditors.jsx src/pages/portals/super-admin/AdminCmsPage.jsx src/pages/public/Home.jsx src/components/ui/sections/ListingHeroGallery.jsx src/components/ui/sections/ArchitecturalGallerySection.jsx src/components/ui/sections/NeighborhoodSpotlightsSection.jsx src/components/ui/sections/BuyerProtectionPromiseSection.jsx src/components/ui/sections/PartnersSection.jsx src/components/ui/sections/ClientStoriesSection.jsx src/components/ui/sections/AwardsShowcase.jsx src/components/layout/Footer.jsx
```
Expected: Zero errors and zero `design-guardrails/*` warnings on all new/edited code.

- [ ] **Step 4: Update project knowledge graph**

Run:
```powershell
graphify update .
```
Expected: Exit code 0.
