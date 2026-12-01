# Module 03: Live Preview CMS & Visual Studio (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-03`
* **Purpose:** Enable Super Admins to visually edit public page banners and CMS elements on a real live preview across desktop, tablet, and mobile viewports using a safe Draft-to-Publish workflow.
* **Primary Roles:** Super Admin
* **Frontend Screens:** [AdminCmsPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/super-admin/AdminCmsPage.jsx), [VisualInspectorPanel.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/components/cms/VisualInspectorPanel.jsx), [LivePreviewFrame.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/components/cms/LivePreviewFrame.jsx), [BannerControlsPanel.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/components/cms/BannerControlsPanel.jsx), [CmsPublicSections.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/components/cms/CmsPublicSections.jsx), [LiveCmsEditor.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/components/cms/LiveCmsEditor.jsx)
* **Backend Routes:** [cms.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/cms.routes.ts)

---

## Role-Based Access Matrix

| Role | View Published Banners & CMS | Preview Drafts | Edit Visual Styles & Copy | Publish / Discard Drafts | Delete CMS Items |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Visitor / Client / Agent / Broker** | Yes | No | No | No | No |
| **Super Admin** | Yes | Yes | Yes | Yes | Yes |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-03.1** | Real-Page Embedded Live Preview | Super Admin | Admins must preview the actual public pages (`/`, `/properties`, `/about`, `/contact`, `/guides`) inside an embedded iframe with Desktop, Tablet (`768px`), and Mobile (`390px`) screen switches. | Page tab and viewport toggle in `AdminCmsPage`. | Embedded iframe loads `?cms_preview=1` cleanly (without chat widget or floating bar) and triggers real responsive breakpoints. | Appropriateness, Completeness | Portability (Adaptability), Usability (Operability) | Switching viewport updates `live-preview-canvas` width (`max-w-full`, `max-w-[768px]`, `max-w-[390px]`). |
| **FR-03.2** | Visual Style & Click-to-Select Editing | Super Admin | Admins must be able to click a banner/FAQ on the live page and adjust background/text/button colors, font family, text size, alignment, corner shape, spacing, and shadow with instant preview updates. | Click element in iframe or change controls in `VisualInspectorPanel`. | Same-origin `postMessage` bridge updates the embedded page immediately without reloading. | Appropriateness, Correctness | Usability (Learnability), Performance Efficiency (Time Behaviour) | Style changes emit `CMS_PREVIEW_STATE` and render matching inline styles/classes immediately. |
| **FR-03.3** | Banner Placement, Targeting & Scheduling | Super Admin | Admins must be able to assign banner placement (`top_bar`, `hero`, `mid_page`), target pages (`all`, `home`, `properties`, `about`, `contact`, `guides`), CTA link, and optional start/end dates. | Settings updated in `BannerControlsPanel` and validated by `cms.schema.ts`. | Banner appears only on targeted pages/slots during its active schedule window. | Completeness, Correctness | Usability (Error Protection), Security (Integrity) | Inverted dates (`ends_at <= starts_at`) fail Zod validation; expired banners are filtered out of public reads. |
| **FR-03.4** | Safe Draft Staging, Publish & Discard | Super Admin | Edits made in Draft mode must be staged in `payload.draft` so public visitors continue seeing published content until the admin clicks **Publish Drafts** or reverts via **Discard Drafts**. | Inline/inspector edit, then **Publish Drafts** or **Discard Drafts** confirmation. | `/admin/contents/:id/publish` promotes draft to live; `/admin/contents/:id/discard` clears staged changes without touching published data. | Completeness, Correctness | Reliability (Recoverability), Security (Confidentiality, Integrity) | Visitors see old title while draft is staged, and new title immediately after Publish (`live-preview-cms.spec.ts`). |
| **FR-03.5** | Item Ordering & Content List Mode | Super Admin | Admins must be able to reorder banners/FAQs (`sort_order`), toggle visibility (`PUBLISHED`/`DRAFT`), upload images, and switch to Content List mode for offices, staff, partners, awards, and guides. | Move Up / Move Down, Publish toggle, or Content List tab. | `sort_order` swaps persisted via `PATCH /cms/admin/contents/:id`; non-admin access blocked (`403`). | Completeness | Security (Authenticity), Maintainability (Modularity) | Reorder buttons update `sort_order` cleanly; non-admin calls to `/api/cms/admin/*` return `401`/`403`. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Security:** All `/admin/*` CMS routes require `requireAuth` + `requireRole(['admin'])`; iframe `postMessage` strictly checks `event.origin === window.location.origin`; admin preview sets `Cache-Control: no-store`.
* **Reliability:** Discard confirmation dialog (`AlertDialog`) prevents accidental loss of drafts; missing CMS records degrade gracefully on public pages.
* **Maintainability:** Covered by backend schema/service Vitest suites (18 tests), frontend component Vitest suites (25 tests), and Playwright E2E verification.
