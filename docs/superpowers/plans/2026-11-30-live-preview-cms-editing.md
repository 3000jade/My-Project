# Live Preview Editing of Public Pages, Banners & Elements — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the existing Super Admin CMS and on-page live editor so admins can stage draft changes, preview real public pages and banners across Desktop/Tablet/Mobile viewports, schedule and target banners per page, and safely publish or discard drafts without affecting live visitors prematurely.

**Architecture:** Extend the existing `cms_contents` table usage (via `payload.draft` staging and banner metadata fields—zero destructive schema changes) and add three admin endpoints (`/preview/:type`, `/:id/publish`, `/:id/discard`) to the Express backend. On the frontend, upgrade `LiveEditProvider` to manage Draft vs. Published preview mode and viewport state, add a responsive preview frame and banner settings panel using `shadcn/ui`, and wire `CmsPublicBanner` and key public page elements to read draft overrides only for authenticated admins in preview mode.

**Tech Stack:** React 19, Vite, Tailwind CSS v4, shadcn/ui, Vitest + React Testing Library, Playwright, Express 5, TypeScript, Zod, Supabase (`cms_contents`).

**Spec:** Mapped from the functional requirements established in brainstorming (Live Preview Canvas, Draft vs. Publish Workflow, Banner Management, Page Elements Editing, Safety & Access Control).

## Global Constraints

- Follow `DESIGN.md` tokens (`#0F766E` teal primary, `#1E293B` slate text, `#F8FAFC` background, `#E2E8F0` borders, `#FF6B6B` coral accent) and reuse `shadcn/ui` components from `frontend/src/components/ui/`.
- Do NOT add subtitles or descriptive helper lines under portal page titles. Keep portal titles inline inside `DashboardHeader`.
- Reuse `ACTION_LABELS` / `STATUS_LABELS` from `@/constants/uiLabels` where applicable.
- Public endpoints must NEVER return `DRAFT` or `ARCHIVED` content or unscheduled/expired banners, and admin preview endpoints must require `requireAuth` + `requireRole(['admin'])` with `Cache-Control: no-store`.
- Run `npm run lint` in `frontend/` after UI edits and resolve all `design-guardrails/*` warnings.

---

## File Structure

| Layer | File | Responsibility |
| :--- | :--- | :--- |
| **Backend Schema** | `backend/src/schemas/cms.schema.ts` | Validate banner `placement`, `target_pages`, `theme`, `starts_at`, `ends_at`, and `payload.draft` fields. |
| **Backend Service** | `backend/src/services/cms.service.ts` | Schedule filtering on public reads, draft overlay for admin preview, atomic `publishContent` and `discardDraft`. |
| **Backend API** | `backend/src/controllers/cms.controller.ts` & `backend/src/routes/cms.routes.ts` | Expose `GET /admin/preview/:type`, `POST /admin/contents/:id/publish`, and `POST /admin/contents/:id/discard`. |
| **Frontend Service** | `frontend/src/services/cmsService.js` | Client methods for admin preview fetch, draft save, publish, and discard. |
| **Preview State** | `frontend/src/components/cms/LiveCmsEditor.jsx` | Context state for `previewMode` (`draft` / `published`), `viewport` (`desktop` / `tablet` / `mobile`), and `pendingDraftIds`. |
| **Studio UI** | `frontend/src/components/cms/LivePreviewFrame.jsx` & `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx` | Responsive viewport frame, Draft/Visitor mode toggle, Publish All & Discard controls. |
| **Banner UI** | `frontend/src/components/cms/BannerControlsPanel.jsx` & `frontend/src/components/cms/CmsPublicSections.jsx` | Banner placement/page/theme/schedule controls and multi-page `CmsPublicBanner` rendering. |
| **Element Controls** | `frontend/src/components/cms/LiveCmsPrimitives.jsx`, `HomeLiveCanvas.jsx`, `Home.jsx`, `PropertiesPage.jsx` | Sort-order up/down buttons, editable hero copy with safe fallbacks, and live editing on Properties page. |
| **Tests** | `backend/tests/schemas/cms.schema.test.ts`, `backend/tests/services/cms.service.test.ts`, `frontend/tests/LiveCmsEditor.test.jsx`, `frontend/tests/LivePreviewFrame.test.jsx`, `frontend/tests/CmsPublicBanner.test.jsx`, `frontend/tests/e2e/live-preview-cms.spec.ts` | Full unit, component, and end-to-end verification. |

---

### Task 1: Backend Schema, Schedule Filtering & Draft Publish/Discard API

**Files:**
- Modify: `backend/src/schemas/cms.schema.ts:54-83`
- Modify: `backend/src/services/cms.service.ts`
- Modify: `backend/src/controllers/cms.controller.ts`
- Modify: `backend/src/routes/cms.routes.ts:51-60`
- Test: `backend/tests/schemas/cms.schema.test.ts`
- Test: `backend/tests/services/cms.service.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/cms/admin/preview/:type` → `{ items: CmsContentRecord[] }` (with `payload.draft` overlaid onto top-level fields and `has_draft: boolean` flag)
  - `POST /api/cms/admin/contents/:id/publish` → `{ item: CmsContentRecord }`
  - `POST /api/cms/admin/contents/:id/discard` → `{ item: CmsContentRecord }`
  - `CmsService.isBannerActiveNow(item: CmsContentRecord, now?: Date): boolean`

- [ ] **Step 1: Write failing schema tests for banner placement, target pages, theme, and schedule**

Add to `backend/tests/schemas/cms.schema.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { createCmsContentSchema } from '../../src/schemas/cms.schema';

describe('CMS banner placement and scheduling validation', () => {
  it('accepts valid banner placement, target_pages, theme, and schedule window', () => {
    const result = createCmsContentSchema.safeParse({
      content_type: 'banner',
      title: 'Weekend Open House',
      payload: {
        placement: 'top_bar',
        target_pages: ['home', 'properties'],
        theme: 'teal',
        starts_at: '2026-12-01T00:00:00.000Z',
        ends_at: '2026-12-10T23:59:59.000Z',
      },
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid banner placement and inverted schedule dates', () => {
    const badPlacement = createCmsContentSchema.safeParse({
      content_type: 'banner',
      title: 'Bad Banner',
      payload: { placement: 'floating_popup' },
    });
    expect(badPlacement.success).toBe(false);

    const invertedDates = createCmsContentSchema.safeParse({
      content_type: 'banner',
      title: 'Inverted Schedule',
      payload: {
        starts_at: '2026-12-10T00:00:00.000Z',
        ends_at: '2026-12-01T00:00:00.000Z',
      },
    });
    expect(invertedDates.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run backend schema test to verify it fails**

Run: `cd backend && npx vitest run tests/schemas/cms.schema.test.ts`
Expected: FAIL because `placement`, `theme`, and `starts_at`/`ends_at` are not validated yet.

- [ ] **Step 3: Add banner payload validation in `backend/src/schemas/cms.schema.ts`**

Inside `validatePayloadEnums` in `backend/src/schemas/cms.schema.ts`:

```ts
  const validPlacements = new Set(['top_bar', 'hero', 'mid_page']);
  if (payload.placement !== undefined && !validPlacements.has(String(payload.placement))) {
    ctx.addIssue({
      code: 'custom',
      path: ['payload', 'placement'],
      message: "Banner placement must be 'top_bar', 'hero', or 'mid_page'.",
    });
  }

  const validThemes = new Set(['teal', 'slate', 'coral']);
  if (payload.theme !== undefined && !validThemes.has(String(payload.theme))) {
    ctx.addIssue({
      code: 'custom',
      path: ['payload', 'theme'],
      message: "Banner theme must be 'teal', 'slate', or 'coral'.",
    });
  }

  const validPages = new Set(['all', 'home', 'properties', 'about', 'contact', 'guides']);
  if (payload.target_pages !== undefined) {
    if (
      !Array.isArray(payload.target_pages) ||
      payload.target_pages.some((p) => !validPages.has(String(p)))
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['payload', 'target_pages'],
        message: 'Target pages must be a list of supported public page keys.',
      });
    }
  }

  if (payload.starts_at && payload.ends_at) {
    const startMs = Date.parse(String(payload.starts_at));
    const endMs = Date.parse(String(payload.ends_at));
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      ctx.addIssue({
        code: 'custom',
        path: ['payload', 'ends_at'],
        message: 'End date must be later than start date.',
      });
    }
  }
```

- [ ] **Step 4: Write failing service tests for schedule filtering, draft preview overlay, publish, and discard**

Add to `backend/tests/services/cms.service.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { CmsService } from '../../src/services/cms.service';

describe('CmsService draft preview, publish, discard, and scheduling', () => {
  it('hides expired or future-scheduled banners from active check', () => {
    const now = new Date('2026-12-05T12:00:00.000Z');
    expect(
      CmsService.isBannerActiveNow(
        {
          content_type: 'banner',
          payload: {
            starts_at: '2026-12-01T00:00:00.000Z',
            ends_at: '2026-12-10T00:00:00.000Z',
          },
        } as any,
        now
      )
    ).toBe(true);

    expect(
      CmsService.isBannerActiveNow(
        {
          content_type: 'banner',
          payload: { ends_at: '2026-12-04T00:00:00.000Z' },
        } as any,
        now
      )
    ).toBe(false);
  });

  it('stages a draft without changing published title, previews it, then publishes it', async () => {
    const created = await CmsService.createContent('admin-1', {
      content_type: 'banner',
      title: 'Live Title',
      status: 'PUBLISHED',
      payload: { placement: 'top_bar' },
    });

    await CmsService.updateContent(created.id, {
      payload: {
        placement: 'top_bar',
        draft: { title: 'Staged Draft Title' },
      },
    });

    const previewItems = await CmsService.listAdminPreviewContents('banner');
    const previewItem = previewItems.find((i) => i.id === created.id);
    expect(previewItem?.title).toBe('Staged Draft Title');

    const published = await CmsService.publishContent(created.id);
    expect(published.title).toBe('Staged Draft Title');
    expect(published.status).toBe('PUBLISHED');
    expect(published.payload?.draft).toBeUndefined();
  });

  it('discards staged draft without altering live published fields', async () => {
    const created = await CmsService.createContent('admin-1', {
      content_type: 'banner',
      title: 'Original Live Title',
      status: 'PUBLISHED',
      payload: { draft: { title: 'Unwanted Edit' } },
    });

    const reverted = await CmsService.discardDraft(created.id);
    expect(reverted.title).toBe('Original Live Title');
    expect(reverted.payload?.draft).toBeUndefined();
  });
});
```

- [ ] **Step 5: Implement `isBannerActiveNow`, `listAdminPreviewContents`, `publishContent`, and `discardDraft` in `cms.service.ts`, plus controller & routes**

In `backend/src/services/cms.service.ts`:
- Add `isBannerActiveNow(item, now = new Date())` and filter `listPublicContents('banner')` through it.
- Add `listAdminPreviewContents(type)`: fetches non-archived items of `type` and merges `item.payload.draft` (`title`, `summary`, `body`, `media_url`, `payload`) over the item for preview rendering, setting `has_draft: Boolean(item.payload?.draft)`.
- Add `publishContent(id)`: copies `payload.draft` fields into top-level columns + `payload`, removes `payload.draft`, sets `status: 'PUBLISHED'` and `published_at`.
- Add `discardDraft(id)`: strips `payload.draft` from `payload` and saves.

In `backend/src/controllers/cms.controller.ts`:
- Add `listAdminPreviewContents` (sets `res.set('Cache-Control', 'no-store')`), `publishContent`, and `discardDraft`.

In `backend/src/routes/cms.routes.ts` (under `router.use('/admin', requireAuth, requireRole(['admin']))`):
```ts
router.get('/admin/preview/:type', CmsController.listAdminPreviewContents);
router.post('/admin/contents/:id/publish', CmsController.publishContent);
router.post('/admin/contents/:id/discard', CmsController.discardDraft);
```

- [ ] **Step 6: Run backend tests to verify they pass**

Run: `cd backend && npx vitest run tests/schemas/cms.schema.test.ts tests/services/cms.service.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add backend/src/schemas/cms.schema.ts backend/src/services/cms.service.ts backend/src/controllers/cms.controller.ts backend/src/routes/cms.routes.ts backend/tests/schemas/cms.schema.test.ts backend/tests/services/cms.service.test.ts
git commit -m "feat(cms): add banner targeting/scheduling and draft preview publish/discard endpoints"
```

---

### Task 2: Frontend CMS Service & Live Preview State Engine

**Files:**
- Modify: `frontend/src/services/cmsService.js`
- Modify: `frontend/src/components/cms/LiveCmsEditor.jsx`
- Test: `frontend/tests/LiveCmsEditor.test.jsx`

**Interfaces:**
- Consumes: Task 1 endpoints (`GET /cms/admin/preview/:type`, `POST /cms/admin/contents/:id/publish`, `POST /cms/admin/contents/:id/discard`)
- Produces:
  - `cmsService.getAdminPreviewContents(type)`
  - `cmsService.publishContent(id)`
  - `cmsService.discardDraft(id)`
  - `useLiveEdit()` returning `{ isAdmin, isEditing, setIsEditing, previewMode, setPreviewMode, viewport, setViewport }`

- [ ] **Step 1: Write failing test for `LiveEditProvider` preview mode and viewport switching**

Create `frontend/tests/LiveCmsEditor.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LiveEditProvider, useLiveEdit } from '../src/components/cms/LiveCmsEditor';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'admin-1', role: 'admin' } }),
}));

function Probe() {
  const { isEditing, previewMode, setPreviewMode, viewport, setViewport } = useLiveEdit();
  return (
    <div>
      <span data-testid="editing">{String(isEditing)}</span>
      <span data-testid="mode">{previewMode}</span>
      <span data-testid="viewport">{viewport}</span>
      <button type="button" onClick={() => setPreviewMode('draft')}>Draft</button>
      <button type="button" onClick={() => setViewport('mobile')}>Mobile</button>
    </div>
  );
}

describe('LiveEditProvider', () => {
  it('defaults to published preview mode and desktop viewport, and updates cleanly', () => {
    render(
      <LiveEditProvider defaultEditing>
        <Probe />
      </LiveEditProvider>
    );

    expect(screen.getByTestId('editing').textContent).toBe('true');
    expect(screen.getByTestId('mode').textContent).toBe('published');
    expect(screen.getByTestId('viewport').textContent).toBe('desktop');

    fireEvent.click(screen.getByText('Draft'));
    fireEvent.click(screen.getByText('Mobile'));

    expect(screen.getByTestId('mode').textContent).toBe('draft');
    expect(screen.getByTestId('viewport').textContent).toBe('mobile');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx vitest run tests/LiveCmsEditor.test.jsx`
Expected: FAIL (`previewMode` and `viewport` undefined).

- [ ] **Step 3: Update `cmsService.js` and `LiveCmsEditor.jsx`**

Add to `frontend/src/services/cmsService.js`:
```js
  async getAdminPreviewContents(type) {
    const res = await apiClient.get(`/cms/admin/preview/${type}`);
    const payload = res?.data ?? res;
    return payload?.items || [];
  },

  async publishContent(id) {
    const res = await apiClient.post(`/cms/admin/contents/${id}/publish`);
    const payload = res?.data ?? res;
    return payload?.item;
  },

  async discardDraft(id) {
    const res = await apiClient.post(`/cms/admin/contents/${id}/discard`);
    const payload = res?.data ?? res;
    return payload?.item;
  },
```

Update `LiveEditContext` and `LiveEditProvider` in `frontend/src/components/cms/LiveCmsEditor.jsx` to support controlled or internal `previewMode` (`'published' | 'draft'`) and `viewport` (`'desktop' | 'tablet' | 'mobile'`), and add a Draft/Live toggle pill to `LiveEditFloatingBar` when `isEditing` is active.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend && npx vitest run tests/LiveCmsEditor.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/services/cmsService.js frontend/src/components/cms/LiveCmsEditor.jsx frontend/tests/LiveCmsEditor.test.jsx
git commit -m "feat(cms): add draft preview mode and viewport state to LiveEditProvider"
```

---

### Task 3: Admin Live Preview Studio Frame & Draft/Publish Toolbar UI

**Files:**
- Create: `frontend/src/components/cms/LivePreviewFrame.jsx`
- Modify: `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx`
- Test: `frontend/tests/LivePreviewFrame.test.jsx`

**Interfaces:**
- Consumes: `useLiveEdit()` from Task 2, `cmsService.publishContent` / `cmsService.discardDraft`
- Produces: `<LivePreviewFrame viewport="desktop|tablet|mobile" urlHint="/">{children}</LivePreviewFrame>`

- [ ] **Step 1: Write failing test for `LivePreviewFrame` responsive widths**

Create `frontend/tests/LivePreviewFrame.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import LivePreviewFrame from '../src/components/cms/LivePreviewFrame';

describe('LivePreviewFrame', () => {
  it('applies mobile width constraint and shows URL hint bar', () => {
    render(
      <LivePreviewFrame viewport="mobile" urlHint="/properties" previewMode="draft">
        <div>Preview Content</div>
      </LivePreviewFrame>
    );

    expect(screen.getByText('/properties')).toBeTruthy();
    expect(screen.getByText('Draft Preview')).toBeTruthy();
    const canvas = screen.getByTestId('live-preview-canvas');
    expect(canvas.className).toContain('max-w-[390px]');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx vitest run tests/LivePreviewFrame.test.jsx`
Expected: FAIL (file does not exist).

- [ ] **Step 3: Create `LivePreviewFrame.jsx` and wire toolbar controls in `AdminCmsPage.jsx`**

Create `frontend/src/components/cms/LivePreviewFrame.jsx` using `Badge` from `@/components/ui/badge`:
- `desktop`: `max-w-full`
- `tablet`: `max-w-[768px] mx-auto`
- `mobile`: `max-w-[390px] mx-auto`
- Displays browser-style top bar with `urlHint` and a `Draft Preview` or `Live Visitor View` badge.

Update `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx`:
- Add **Desktop / Tablet / Mobile** viewport buttons (`Monitor`, `Tablet`, `Smartphone` icons from `lucide-react`).
- Add **Draft Preview / Live View** toggle.
- Add **Publish Drafts** and **Discard Drafts** buttons (enabled when any item has `payload.draft` or `status === 'DRAFT'`), using `AlertDialog` for discard confirmation.
- Stage edits into `payload.draft` when in Draft mode, and call `cmsService.publishContent(id)` / `cmsService.discardDraft(id)` on Publish/Discard.

- [ ] **Step 4: Run test & lint to verify they pass**

Run: `cd frontend && npx vitest run tests/LivePreviewFrame.test.jsx && npm run lint`
Expected: PASS with zero `design-guardrails/*` warnings.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/cms/LivePreviewFrame.jsx frontend/src/pages/portals/super-admin/AdminCmsPage.jsx frontend/tests/LivePreviewFrame.test.jsx
git commit -m "feat(cms): add responsive LivePreviewFrame and draft publish/discard toolbar"
```

---

### Task 4: Banner Manager Panel & Multi-Page `CmsPublicBanner`

**Files:**
- Create: `frontend/src/components/cms/BannerControlsPanel.jsx`
- Modify: `frontend/src/components/cms/CmsPublicSections.jsx`
- Test: `frontend/tests/CmsPublicBanner.test.jsx`

**Interfaces:**
- Consumes: Task 1 banner payload shape (`placement`, `target_pages`, `theme`, `starts_at`, `ends_at`, `cta_label`, `cta_url`) and Task 2 `useLiveEdit()`
- Produces:
  - `<BannerControlsPanel banner={item} onChange={(patch) => void} />`
  - `<CmsPublicBanner pageKey="home|properties|about|contact|guides" placement="top_bar|hero|mid_page" />`

- [ ] **Step 1: Write failing test for page-targeted and placement-filtered `CmsPublicBanner`**

Create `frontend/tests/CmsPublicBanner.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CmsPublicBanner } from '../src/components/cms/CmsPublicSections';
import cmsService from '../src/services/cmsService';

vi.mock('@/components/cms/LiveCmsEditor', () => ({
  useLiveEdit: () => ({ isAdmin: false, isEditing: false, previewMode: 'published' }),
  LiveEditableText: ({ value }) => <span>{value}</span>,
}));

describe('CmsPublicBanner', () => {
  it('renders only banners targeting the current page and placement', async () => {
    vi.spyOn(cmsService, 'getPublicContents').mockResolvedValue([
      {
        id: 'b-1',
        title: 'Properties Promo',
        summary: 'Zero down payment',
        payload: { placement: 'top_bar', target_pages: ['properties'], theme: 'teal' },
      },
      {
        id: 'b-2',
        title: 'About Only Notice',
        payload: { placement: 'top_bar', target_pages: ['about'], theme: 'slate' },
      },
    ]);

    render(
      <MemoryRouter>
        <CmsPublicBanner pageKey="properties" placement="top_bar" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Properties Promo')).toBeTruthy();
    });
    expect(screen.queryByText('About Only Notice')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx vitest run tests/CmsPublicBanner.test.jsx`
Expected: FAIL (`CmsPublicBanner` currently ignores `pageKey` and `placement` and always picks `items[0]`).

- [ ] **Step 3: Build `BannerControlsPanel.jsx` and update `CmsPublicSections.jsx`**

- In `BannerControlsPanel.jsx`: render compact `shadcn/ui` controls for Placement (`Top Bar`, `Hero`, `Mid-Page`), Target Pages multi-toggle (`All Pages`, `Homepage`, `Properties`, `About`, `Contact`, `Guides`), Theme (`Teal #0F766E`, `Slate #1E293B`, `Coral #FF6B6B`), CTA Label/URL, and optional Start/End datetime inputs.
- In `CmsPublicSections.jsx`:
  - Update `CmsPublicBanner({ pageKey = 'home', placement = 'top_bar' })` to call `cmsService.getAdminPreviewContents('banner')` when `isAdmin && previewMode === 'draft'`, otherwise `cmsService.getPublicContents('banner')`.
  - Filter items matching `placement` (defaulting legacy banners without `placement` to `'top_bar'`) and `target_pages` (defaulting legacy banners to `['home']` or `'all'`).
  - Apply theme classes (`bg-[#0F766E]`, `bg-[#1E293B]`, or `bg-[#FF6B6B]`).
  - Replace hardcoded `"Section Title"` and `"Section description."` in `CmsPublicCollectionsAndFaqs` with `"Frequently Asked Questions"` and an editable CMS heading.

- [ ] **Step 4: Run test & lint to verify they pass**

Run: `cd frontend && npx vitest run tests/CmsPublicBanner.test.jsx && npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/cms/BannerControlsPanel.jsx frontend/src/components/cms/CmsPublicSections.jsx frontend/tests/CmsPublicBanner.test.jsx
git commit -m "feat(cms): add banner targeting, themes, scheduling controls, and multi-page banner rendering"
```

---

### Task 5: Editable Public Page Elements, Reordering & Properties Page Integration

**Files:**
- Modify: `frontend/src/components/cms/LiveCmsPrimitives.jsx`
- Modify: `frontend/src/components/cms/HomeLiveCanvas.jsx`
- Modify: `frontend/src/pages/public/Home.jsx`
- Modify: `frontend/src/pages/public/PropertiesPage.jsx`
- Test: `frontend/tests/HomeLiveCanvas.test.jsx`

**Interfaces:**
- Consumes: `BannerControlsPanel` from Task 4, `CmsPublicBanner` from Task 4
- Produces: Reorderable `LiveCardControls` (`onMoveUp`, `onMoveDown`), inline-editable hero & banner settings in `HomeLiveCanvas`, and live-editable banner slot on `PropertiesPage.jsx`.

- [ ] **Step 1: Write failing test for reordering and banner controls in `HomeLiveCanvas`**

Create `frontend/tests/HomeLiveCanvas.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import HomeLiveCanvas from '../src/components/cms/HomeLiveCanvas';

vi.mock('@/components/cms/LiveCmsEditor', () => ({
  useLiveEdit: () => ({ isEditing: true, previewMode: 'draft' }),
  LiveEditableText: ({ value }) => <span>{value}</span>,
}));

describe('HomeLiveCanvas', () => {
  it('renders BannerControlsPanel for banners and calls onUpdate when reordering FAQs', () => {
    const onUpdate = vi.fn();
    const items = [
      { id: 'b-1', content_type: 'banner', title: 'Spring Promo', status: 'PUBLISHED', sort_order: 1, payload: {} },
      { id: 'f-1', content_type: 'faq', title: 'First Question', body: 'A1', status: 'PUBLISHED', sort_order: 1 },
      { id: 'f-2', content_type: 'faq', title: 'Second Question', body: 'A2', status: 'PUBLISHED', sort_order: 2 },
    ];

    render(
      <HomeLiveCanvas
        items={items}
        onCreate={vi.fn()}
        onUpdate={onUpdate}
        onTogglePublish={vi.fn()}
        onRequestDelete={vi.fn()}
      />
    );

    const moveUpBtn = screen.getByLabelText('Move Second Question up');
    fireEvent.click(moveUpBtn);
    expect(onUpdate).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx vitest run tests/HomeLiveCanvas.test.jsx`
Expected: FAIL (move up button not yet implemented).

- [ ] **Step 3: Implement reordering in `LiveCmsPrimitives.jsx` and wire `HomeLiveCanvas`, `Home.jsx`, and `PropertiesPage.jsx`**

- In `LiveCmsPrimitives.jsx`: add optional `onMoveUp` / `onMoveDown` icon buttons (`ArrowUp`, `ArrowDown`) to `LiveCardControls`.
- In `HomeLiveCanvas.jsx`: embed `BannerControlsPanel` inside each banner card in edit mode, and wire `onMoveUp` / `onMoveDown` on banners and FAQs to swap `sort_order` via `onUpdate`.
- In `Home.jsx`: pass `pageKey="home" placement="top_bar"` to `<CmsPublicBanner />` and add a `<CmsPublicBanner pageKey="home" placement="mid_page" />` slot.
- In `PropertiesPage.jsx`: wrap with `<LiveEditProvider>`, add `<CmsPublicBanner pageKey="properties" placement="top_bar" />`, and render `<LiveEditFloatingBar />`.

- [ ] **Step 4: Run test & lint to verify they pass**

Run: `cd frontend && npx vitest run tests/HomeLiveCanvas.test.jsx && npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/cms/LiveCmsPrimitives.jsx frontend/src/components/cms/HomeLiveCanvas.jsx frontend/src/pages/public/Home.jsx frontend/src/pages/public/PropertiesPage.jsx frontend/tests/HomeLiveCanvas.test.jsx
git commit -m "feat(cms): add item reordering, banner controls in HomeLiveCanvas, and PropertiesPage live banner"
```

---

### Task 6: End-to-End Verification & Full Regression Suite

**Files:**
- Create: `frontend/tests/e2e/live-preview-cms.spec.ts`

- [ ] **Step 1: Write Playwright E2E test covering the full admin-to-visitor lifecycle**

Create `frontend/tests/e2e/live-preview-cms.spec.ts` covering:
1. Admin logs in and opens `/admin/cms`.
2. Admin switches viewport to Mobile (`390px`) and Desktop (`100%`) and toggles Draft Preview.
3. Admin edits a banner headline as a Draft.
4. Anonymous visitor opens `/` and confirms the *old* published headline is still shown (draft is isolated).
5. Admin clicks **Publish**, then anonymous visitor refreshes `/` and sees the *new* headline.

- [ ] **Step 2: Run full backend test suite**

Run: `cd backend && npm test`
Expected: All backend tests PASS.

- [ ] **Step 3: Run full frontend unit test suite and ESLint**

Run: `cd frontend && npm test && npm run lint`
Expected: All frontend tests PASS and zero `design-guardrails/*` lint errors.

- [ ] **Step 4: Run E2E test and update knowledge graph**

Run: `cd frontend && npx playwright test tests/e2e/live-preview-cms.spec.ts`
Run: `graphify update .`
Expected: E2E PASS and graph updated.

- [ ] **Step 5: Final Commit**

```bash
git add frontend/tests/e2e/live-preview-cms.spec.ts
git commit -m "test(cms): add E2E verification for live preview draft and publish flow"
```
