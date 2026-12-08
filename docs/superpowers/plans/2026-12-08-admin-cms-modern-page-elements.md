# Modern Real Estate CMS Studio (`/admin/cms`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `/admin/cms` into a locked-layout, marketer-friendly real estate campaign studio with live property payment computations, hero/promo/FAQ editing, brand-locked themes, and internal agent + external CRM lead form routing.

**Architecture:** Reuse the existing `cms_contents` table and draft/publish lifecycle by storing locked page-section configurations as `content_type: 'page'` records (`home-hero`, `home-payment-terms`, `home-lead-routing`, `home-featured`) alongside existing `banner`, `faq`, and `office` records. Strip admin-only CRM webhook fields from public CMS reads and resolve lead routing + non-blocking HTTPS CRM forwarding server-side inside `InquiryController.create`.

**Tech Stack:** React 19, Tailwind CSS v4, shadcn/ui, Lucide icons, Express 5 + TypeScript, Zod v4, Vitest.

**Spec:** `C:\Users\Win11x64\.gemini\antigravity\brain\1818f1bd-c6b8-4330-9b5b-5643decb7251\implementation_plan.md`

## Global Constraints

- Brand theme presets are locked strictly to `DESIGN.md` Section 2 & 6: Teal (`#0F766E` / `#FFFFFF`), Slate (`#1E293B` / `#FFFFFF`), Coral (`#FF8559` / `#FFFFFF`), and Light (`#FFFFFF` / `#1E293B`). No arbitrary hex pickers, font selectors, or free-form shadow/padding/radius controls in the inspector.
- All frontend UI reuses `shadcn/ui` primitives in `frontend/src/components/ui/` and enforces `DESIGN.md` Section 5.6 Button Protection Standards (`type="button"` on non-submit buttons, `aria-label` on icon-only buttons, `h-10` / `min-h-11` touch targets, `gap-2` spacing, loading spinners during async calls, confirmation dialogs for destructive actions, max one primary CTA per view/footer).
- `npm run lint` in `frontend/` must pass with zero errors and zero `design-guardrails/*` warnings on all created or modified files.
- External CRM webhook URLs must be `https://` public hosts only (reject `http://`, `localhost`, loopback, and RFC-1918/link-local private IPs), must never appear in `/api/cms/public/*` responses, and must forward asynchronously with a 5,000 ms timeout so buyer inquiry submissions are never blocked.

## Review Focus

1. **SSRF / unsafe CRM webhook URL:** An admin enters `http://localhost:8080/hook` or `https://192.168.1.5/crm`; schema validation and the webhook service must reject it before saving or dispatching. (Pinned in Task 1.)
2. **Slow or failing external CRM:** The CRM endpoint times out (>5s) or returns HTTP 500; `POST /api/inquiries` must still return `201 Created` with the saved inquiry and never throw an unhandled rejection. (Pinned in Task 1 & Task 2.)
3. **Public leak of private routing secrets:** Calling `GET /api/cms/public/page/home-lead-routing` or `GET /api/cms/public/page` must never expose `crm_webhook_url`, `crm_webhook_secret`, or staged `draft` objects. (Pinned in Task 2.)
4. **Missing or unpublished routing config:** A visitor submits the landing page lead form before `home-lead-routing` is published; `POST /api/inquiries` must succeed using normal fallback behavior without crashing. (Pinned in Task 2.)
5. **Edge-case payment math:** A selected property has price `0`/missing, or a marketer sets `interest_rate: 0` or `downpayment_percent: 100` or `dp_months: 0`; `calculateSamplePayment` must return finite numeric values (`0` where appropriate) and never `NaN` or `Infinity`. (Pinned in Task 3.)

---

## File Structure

- `backend/src/services/crmWebhook.service.ts` *(Create)* — Validates safe public HTTPS webhook URLs and forwards sanitized lead JSON with a 5s timeout.
- `backend/src/schemas/cms.schema.ts` *(Modify)* — Validates `payload.crm_webhook_url` and numeric payment terms on CMS create/update.
- `backend/src/services/cms.service.ts` *(Modify)* — Sanitizes public payloads and exposes `getPublishedLeadRouting(pageKey)`.
- `backend/src/controllers/inquiry.controller.ts` *(Modify)* — Applies CMS lead routing (`assigned_agent_id` + async CRM forwarding) on `cms_landing_*` submissions.
- `frontend/src/components/cms/cmsStyleUtils.js` *(Modify)* — Locks brand presets to `DESIGN.md` tokens (including `#FF8559` coral + `#FFFFFF` text).
- `frontend/src/components/cms/cmsSectionRegistry.js` *(Create)* — Locked page-element definitions per page + `calculateSamplePayment(price, terms)`.
- `frontend/src/components/cms/VisualInspectorPanel.jsx` *(Modify)* — Section-based Page Elements sidebar with Hero, Banner, Payment Terms, Featured Properties, FAQ, Lead Routing, and Contact editors.
- `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx` *(Modify)* — Loads live properties & agents, provides section upsert handler, and bridges all section items to the preview iframe.
- `frontend/src/components/ui/sections/ListingHeroGallery.jsx` *(Modify)* — Renders CMS `home-hero` overrides (eyebrow, headline, subheadline, CTAs, hero visual) with safe fallback to `House_Herosection.webp`.
- `frontend/src/components/cms/CmsPaymentTermsSection.jsx` *(Create)* — Public locked section showing selected property live price/status and auto-calculated payment schedule.
- `frontend/src/components/cms/CmsLeadCaptureSection.jsx` *(Create)* — Public locked lead capture form submitting with `source: 'cms_landing_home'`.
- `frontend/src/pages/public/Home.jsx` *(Modify)* — Mounts `CmsPaymentTermsSection` and `CmsLeadCaptureSection`.

---

### Task 1: Backend SSRF-Safe CRM Webhook Service & CMS Schema Validation

**Files:**
- Create: `backend/src/services/crmWebhook.service.ts`
- Modify: `backend/src/schemas/cms.schema.ts:54-160`
- Test: `backend/tests/services/crmWebhook.service.test.ts`
- Test: `backend/tests/schemas/cms.schema.test.ts`

**Interfaces:**
- Consumes: `zod` in `cms.schema.ts`; global `fetch` and `logger` (`backend/src/utils/logger.ts`) in `crmWebhook.service.ts`.
- Produces:
  - `isSafeCrmWebhookUrl(value: string): boolean` exported from `backend/src/services/crmWebhook.service.ts`
  - `CrmWebhookService.forwardLead(webhookUrl: string, lead: CrmLeadPayload): Promise<boolean>` exported from `backend/src/services/crmWebhook.service.ts`

- [ ] **Step 1: Write failing tests for `isSafeCrmWebhookUrl` and `CrmWebhookService.forwardLead`**

Create `backend/tests/services/crmWebhook.service.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import { isSafeCrmWebhookUrl, CrmWebhookService } from '../../src/services/crmWebhook.service';

describe('isSafeCrmWebhookUrl', () => {
  it('accepts valid public https URLs and empty strings', () => {
    expect(isSafeCrmWebhookUrl('')).toBe(true);
    expect(isSafeCrmWebhookUrl('https://hooks.example.com/crm/leads')).toBe(true);
  });

  it('rejects http, localhost, and private IP hosts', () => {
    expect(isSafeCrmWebhookUrl('http://hooks.example.com/leads')).toBe(false);
    expect(isSafeCrmWebhookUrl('https://localhost:3000/hook')).toBe(false);
    expect(isSafeCrmWebhookUrl('https://127.0.0.1/hook')).toBe(false);
    expect(isSafeCrmWebhookUrl('https://192.168.1.10/hook')).toBe(false);
    expect(isSafeCrmWebhookUrl('https://10.0.0.5/hook')).toBe(false);
    expect(isSafeCrmWebhookUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
  });
});

describe('CrmWebhookService.forwardLead', () => {
  afterEach(() => vi.restoreAllMocks());

  it('posts sanitized lead JSON and returns true on 2xx', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 200 }));
    const ok = await CrmWebhookService.forwardLead('https://hooks.example.com/leads', {
      name: 'Ana Cruz',
      email: 'ana@example.com',
      phone: '09171234567',
      message: 'Interested in 2BR unit',
      source: 'cms_landing_home',
    });
    expect(ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://hooks.example.com/leads',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('returns false without throwing when fetch fails or returns 500', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ETIMEDOUT'));
    const ok = await CrmWebhookService.forwardLead('https://hooks.example.com/leads', {
      name: 'Ana Cruz',
      email: 'ana@example.com',
      message: 'Hello',
      source: 'cms_landing_home',
    });
    expect(ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/services/crmWebhook.service.test.ts` (from `backend/`)
Expected: FAIL because `crmWebhook.service.ts` does not exist yet.

- [ ] **Step 3: Implement `backend/src/services/crmWebhook.service.ts`**

Implement `isSafeCrmWebhookUrl(value: string): boolean` (parse with `new URL`, require `protocol === 'https:'`, reject `localhost`, `.local`, `.internal`, IPv6 loopback `::1`, and private IPv4 ranges `127.*`, `10.*`, `192.168.*`, `169.254.*`, `172.16-31.*`) and `CrmWebhookService.forwardLead(webhookUrl, lead)` using `AbortController` with a 5,000 ms timeout and `logger.warn` on failure (never throwing).

- [ ] **Step 4: Run CRM webhook service test to verify it passes**

Run: `npx vitest run tests/services/crmWebhook.service.test.ts` (from `backend/`)
Expected: PASS

- [ ] **Step 5: Add schema validation tests for `crm_webhook_url` and payment terms in `backend/tests/schemas/cms.schema.test.ts`**

Add tests asserting:
- `createCmsContentSchema` / `updateCmsContentSchema` accepts `payload: { crm_webhook_url: 'https://hooks.example.com/leads' }` and `payload: { downpayment_percent: 20, dp_months: 24, loan_years: 15, interest_rate: 7.5 }`.
- Rejects `payload: { crm_webhook_url: 'http://localhost:8080/hook' }` with an issue on `['payload', 'crm_webhook_url']`.
- Rejects `payload: { downpayment_percent: 150 }` with an issue on `['payload', 'downpayment_percent']`.

- [ ] **Step 6: Run schema test to verify new cases fail**

Run: `npx vitest run tests/schemas/cms.schema.test.ts` (from `backend/`)
Expected: FAIL on the new webhook and payment-term assertions.

- [ ] **Step 7: Update `validatePayloadEnums` in `backend/src/schemas/cms.schema.ts`**

Import `isSafeCrmWebhookUrl` from `../services/crmWebhook.service` and validate `payload.crm_webhook_url` (string, `isSafeCrmWebhookUrl`) plus optional numeric bounds (`downpayment_percent` 0..100, `dp_months` 0..120, `loan_years` 1..30, `interest_rate` 0..30, `reservation_fee` >= 0).

- [ ] **Step 8: Run schema tests to verify all pass**

Run: `npx vitest run tests/schemas/cms.schema.test.ts` (from `backend/`)
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add backend/src/services/crmWebhook.service.ts backend/src/schemas/cms.schema.ts backend/tests/services/crmWebhook.service.test.ts backend/tests/schemas/cms.schema.test.ts
git commit -m "feat(cms): add SSRF-safe CRM webhook service and payload schema validation"
```

---

### Task 2: Backend Public Payload Sanitization & Server-Side Lead Routing

**Files:**
- Modify: `backend/src/services/cms.service.ts`
- Modify: `backend/src/controllers/inquiry.controller.ts:18-82`
- Modify: `backend/tests/services/cms.service.test.ts`
- Create: `backend/tests/controllers/inquiry.cms-routing.test.ts`

**Interfaces:**
- Consumes: `CrmWebhookService.forwardLead` from Task 1; `InquiryService.createInquiry` and `AgentService.getAgentById`.
- Produces:
  - `CmsService.sanitizePublicRecord(record: CmsContentRecord): CmsContentRecord` (strips `payload.crm_webhook_url`, `payload.crm_webhook_secret`, `payload.draft`)
  - `CmsService.getPublishedLeadRouting(pageKey: string): Promise<{ assignedAgentId?: string; crmWebhookUrl?: string } | null>`

- [ ] **Step 1: Write failing tests for public payload sanitization and `getPublishedLeadRouting`**

In `backend/tests/services/cms.service.test.ts`, add tests asserting:
- `CmsService.sanitizePublicRecord` strips `crm_webhook_url`, `crm_webhook_secret`, and `draft` from `payload` while preserving public keys (`cta_label`, `theme`).
- `CmsService.getPublishedLeadRouting('home')` returns `{ assignedAgentId, crmWebhookUrl }` when a published `home-lead-routing` page exists, and `null` when none is published.

- [ ] **Step 2: Run CMS service tests to verify new tests fail**

Run: `npx vitest run tests/services/cms.service.test.ts` (from `backend/`)
Expected: FAIL (`sanitizePublicRecord` / `getPublishedLeadRouting` undefined).

- [ ] **Step 3: Implement `sanitizePublicRecord` and `getPublishedLeadRouting` in `backend/src/services/cms.service.ts`**

Apply `sanitizePublicRecord` to the return values of `listPublicContents` and `getPublicContentBySlug`. Implement `getPublishedLeadRouting(pageKey)` to read the published `page` record with slug `${pageKey}-lead-routing` directly (unsanitized, server-side only) and return `{ assignedAgentId, crmWebhookUrl }`.

- [ ] **Step 4: Run CMS service tests to verify pass**

Run: `npx vitest run tests/services/cms.service.test.ts` (from `backend/`)
Expected: PASS

- [ ] **Step 5: Write failing controller test `backend/tests/controllers/inquiry.cms-routing.test.ts`**

Test `InquiryController.create` with mocked `CmsService.getPublishedLeadRouting`, `InquiryService.createInquiry`, `AgentService.getAgentById`, `GmailService.sendInquiryNotification`, and `CrmWebhookService.forwardLead`:
- When `req.body.source === 'cms_landing_home'` and routing returns `{ assignedAgentId: 'agent-42', crmWebhookUrl: 'https://hooks.example.com/crm' }`, `InquiryService.createInquiry` receives `agentId: 'agent-42'`, `CrmWebhookService.forwardLead` is called with `'https://hooks.example.com/crm'`, and response is `201`.
- When `getPublishedLeadRouting` returns `null`, `InquiryController.create` still creates the inquiry and returns `201` without calling `forwardLead`.
- When `forwardLead` rejects or returns `false`, `InquiryController.create` still returns `201`.

- [ ] **Step 6: Run inquiry routing test to verify it fails**

Run: `npx vitest run tests/controllers/inquiry.cms-routing.test.ts` (from `backend/`)
Expected: FAIL because `InquiryController.create` does not look up CMS routing yet.

- [ ] **Step 7: Wire CMS lead routing and async CRM forwarding into `InquiryController.create`**

In `backend/src/controllers/inquiry.controller.ts`, when `typeof req.body.source === 'string' && req.body.source.startsWith('cms_landing_')`, extract `pageKey = req.body.source.slice('cms_landing_'.length)`, await `CmsService.getPublishedLeadRouting(pageKey)` inside a `try/catch`, attach `agentId` / `agent_id` if none was provided, and after `InquiryService.createInquiry` succeeds, fire `void CrmWebhookService.forwardLead(routing.crmWebhookUrl, ...)` if `routing?.crmWebhookUrl` is set.

- [ ] **Step 8: Run inquiry routing tests and full backend CMS tests**

Run: `npx vitest run tests/controllers/inquiry.cms-routing.test.ts tests/controllers/cms.controller.test.ts tests/services/cms.service.test.ts` (from `backend/`)
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add backend/src/services/cms.service.ts backend/src/controllers/inquiry.controller.ts backend/tests/services/cms.service.test.ts backend/tests/controllers/inquiry.cms-routing.test.ts
git commit -m "feat(cms): sanitize public CMS payloads and route landing leads to agent and CRM"
```

---

### Task 3: Frontend Brand-Locked Style Tokens, Section Registry & Payment Calculator

**Files:**
- Modify: `frontend/src/components/cms/cmsStyleUtils.js`
- Create: `frontend/src/components/cms/cmsSectionRegistry.js`
- Create: `frontend/tests/components/cms/cmsSectionRegistry.test.js`

**Interfaces:**
- Consumes: none (pure frontend utilities).
- Produces:
  - `CMS_COLOR_PRESETS` (locked to Teal `#0F766E`, Slate `#1E293B`, Coral `#FF8559` + `#FFFFFF` text, Light `#FFFFFF` + `#1E293B` text) in `cmsStyleUtils.js`
  - `getLockedPageSections(pageId)` returning ordered locked section descriptors for `home`, `properties`, `about`, `contact`, `guides` in `cmsSectionRegistry.js`
  - `calculateSamplePayment(price, terms)` returning `{ propertyPrice, reservationFee, downpaymentTotal, monthlyDownpayment, loanableAmount, estimatedMonthlyAmortization }` in `cmsSectionRegistry.js`

- [ ] **Step 1: Write failing tests in `frontend/tests/components/cms/cmsSectionRegistry.test.js`**

Test:
- `CMS_COLOR_PRESETS` contains `coral` with `bg: '#FF8559'` and `text: '#FFFFFF'`.
- `getLockedPageSections('home')` returns the 9 locked real estate elements (`announcement_bar`, `hero`, `promo_banner`, `payment_terms`, `featured_properties`, `trust_social`, `faqs`, `lead_routing`, `contact_offices`).
- `calculateSamplePayment(5000000, { downpayment_percent: 20, dp_months: 24, loan_years: 15, interest_rate: 7.5, reservation_fee: 50000 })` computes exact finite amounts (`downpaymentTotal: 1000000`, `loanableAmount: 4000000`, `monthlyDownpayment: 39583.33` rounded, `estimatedMonthlyAmortization > 37000 && < 37200`).
- Edge cases: `price = 0`, `interest_rate = 0`, `dp_months = 0`, `downpayment_percent = 100` all return finite numbers (never `NaN` or `Infinity`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/cms/cmsSectionRegistry.test.js` (from `frontend/`)
Expected: FAIL (`cmsSectionRegistry.js` does not exist and `coral` preset is `#FF6B6B`).

- [ ] **Step 3: Update `frontend/src/components/cms/cmsStyleUtils.js` and create `frontend/src/components/cms/cmsSectionRegistry.js`**

Update `coral` in `CMS_COLOR_PRESETS` and `THEME_FALLBACK_COLORS` to `{ bg: '#FF8559', text: '#FFFFFF', accent: '#FFFFFF' }`. Create `cmsSectionRegistry.js` with `getLockedPageSections(pageId)`, default section payloads, and `calculateSamplePayment(price, terms)` using standard fixed-rate amortization $M = P \frac{r(1+r)^n}{(1+r)^n - 1}$ with safe `r === 0` (`P / n`) and zero-price guards.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/cms/cmsSectionRegistry.test.js` (from `frontend/`)
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/cms/cmsStyleUtils.js frontend/src/components/cms/cmsSectionRegistry.js frontend/tests/components/cms/cmsSectionRegistry.test.js
git commit -m "feat(cms): add locked section registry, DESIGN.md presets, and payment calculator"
```

---

### Task 4: Upgraded Locked-Section `VisualInspectorPanel` & `AdminCmsPage` Wiring

**Files:**
- Modify: `frontend/src/components/cms/VisualInspectorPanel.jsx`
- Modify: `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx`
- Create: `frontend/tests/components/cms/VisualInspectorPanel.test.jsx`

**Interfaces:**
- Consumes: `getLockedPageSections`, `calculateSamplePayment` from Task 3; `CMS_COLOR_PRESETS` from `cmsStyleUtils.js`; `propertyService.getProperties`, `agentService.getAgents`, `cmsService.uploadMedia`.
- Produces: Updated `VisualInspectorPanel` accepting `{ items, activePage, selectedSectionKey, onSelectSection, properties, agents, onUpsertSection, onCreateItem, onUpdateItem, onTogglePublish, onRequestDelete, onSwitchToContentList }` and wired in `AdminCmsPage.jsx`.

- [ ] **Step 1: Write failing tests in `frontend/tests/components/cms/VisualInspectorPanel.test.jsx`**

Test:
- Renders all locked Page Elements for `activePage="home"` (Announcement Bar, Hero Section, Promo Offer Banner, Payment & Computation, Featured Properties, Trust & Social Proof, FAQs, Lead Capture & Routing, Contact & Offices).
- Does **not** render raw `<input type="color">` pickers or free-form Font Family / Shadow / Corner Radius controls.
- Selecting **Payment & Computation** renders a property selector populated with `properties`, updates live calculated monthly amortization when terms change, and calls `onUpsertSection`.
- Selecting **Lead Capture & Routing** renders an agent dropdown populated with `agents` and an `https://` CRM webhook URL input with validation feedback on invalid `http://` URLs.
- All non-submit buttons have `type="button"` and icon-only buttons have `aria-label`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/cms/VisualInspectorPanel.test.jsx` (from `frontend/`)
Expected: FAIL against the old Banners/FAQs-only panel with color pickers.

- [ ] **Step 3: Rebuild `frontend/src/components/cms/VisualInspectorPanel.jsx` for locked page elements**

Implement the locked section list on top and section-specific editor below (Hero, Announcement/Promo Banner with brand-only theme pills, Payment & Sample Computation with live property picker + calculation summary, Featured Properties with link to `/admin/properties`, Trust & Social Proof jump button, FAQs add/edit/delete, Lead Capture & Routing with live agent dropdown + HTTPS CRM webhook input, Contact & Offices quick edit). Strictly follow `DESIGN.md` tokens, `shadcn/ui` components, and Section 5.6 Button Protection Standards.

- [ ] **Step 4: Wire live properties, agents, and `handleUpsertSection` in `frontend/src/pages/portals/super-admin/AdminCmsPage.jsx`**

Load `propertyService.getProperties({ limit: 50 })` and `agentService.getAgents()` alongside `cmsService.listAdminContents()` (gracefully degrading to `[]` if either fails). Add `handleUpsertSection(slug, defaults, patch)` that updates an existing `page` record in draft mode or creates a new `DRAFT` `page` record if none exists yet. Pass `properties`, `agents`, and `onUpsertSection` to `VisualInspectorPanel`.

- [ ] **Step 5: Run inspector and AdminCmsPage tests + lint**

Run: `npx vitest run tests/components/cms/VisualInspectorPanel.test.jsx tests/pages/portals/super-admin/AdminCmsPage.test.jsx` (from `frontend/`)
Run: `npm run lint` (from `frontend/`)
Expected: PASS with zero lint errors or `design-guardrails/*` warnings.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/cms/VisualInspectorPanel.jsx frontend/src/pages/portals/super-admin/AdminCmsPage.jsx frontend/tests/components/cms/VisualInspectorPanel.test.jsx
git commit -m "feat(cms): upgrade VisualInspectorPanel to locked real estate page elements"
```

---

### Task 5: Public Landing Page Integration (`Hero`, `Payment Terms`, `Lead Capture`, `Home.jsx`)

**Files:**
- Modify: `frontend/src/components/ui/sections/ListingHeroGallery.jsx`
- Create: `frontend/src/components/cms/CmsPaymentTermsSection.jsx`
- Create: `frontend/src/components/cms/CmsLeadCaptureSection.jsx`
- Modify: `frontend/src/pages/public/Home.jsx`
- Create: `frontend/tests/components/cms/CmsCampaignSections.test.jsx`

**Interfaces:**
- Consumes: `useLiveEdit()` from `LiveCmsEditor.jsx`; `calculateSamplePayment` from Task 3; `cmsService.getPublicContentBySlug`, `propertyService.getPropertyById`, `inquiryService.submitInquiry`.
- Produces: CMS-driven `ListingHeroGallery`, `CmsPaymentTermsSection`, and `CmsLeadCaptureSection` mounted in `Home.jsx`.

- [ ] **Step 1: Write failing tests in `frontend/tests/components/cms/CmsCampaignSections.test.jsx`**

Test:
- `CmsPaymentTermsSection` renders nothing when no published `home-payment-terms` record exists, and renders the live property title, price, status, and computed monthly amortization when a published (or draft preview) record exists.
- `CmsLeadCaptureSection` renders the configured headline & CTA label, disables the submit button with a spinner while submitting, calls `inquiryService.submitInquiry` with `source: 'cms_landing_home'`, and shows a confirmation alert on success.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/cms/CmsCampaignSections.test.jsx` (from `frontend/`)
Expected: FAIL (`CmsPaymentTermsSection` and `CmsLeadCaptureSection` do not exist yet).

- [ ] **Step 3: Implement `CmsPaymentTermsSection.jsx` and `CmsLeadCaptureSection.jsx`**

Build both sections using `DESIGN.md` tokens (`bg-white border border-[#E2E8F0] rounded-xl`, `tabular-nums`, `shadcn/ui` `Card`, `Input`, `Textarea`, `Button`, `Alert`), reading from `useLiveEdit().livePreviewItems` when in preview iframe or `cmsService.getPublicContentBySlug('page', ...)` on the live site. In `CmsPaymentTermsSection`, fetch live property price/status via `propertyService.getPropertyById(propertyId)` and compute values with `calculateSamplePayment`.

- [ ] **Step 4: Wire `home-hero` CMS overrides into `ListingHeroGallery.jsx` and mount sections in `Home.jsx`**

In `ListingHeroGallery.jsx`, read `home-hero` from `livePreviewItems` (in preview) or `cmsService.getPublicContentBySlug('page', 'home-hero')` and optionally display the eyebrow, headline, subheadline, CTA buttons, and custom `media_url` hero visual (falling back cleanly to `houseHeroImg`). In `Home.jsx`, mount `<CmsPaymentTermsSection />` and `<CmsLeadCaptureSection />` above `<CmsPublicCollectionsAndFaqs />`.

- [ ] **Step 5: Run frontend tests, lint, and production build**

Run: `npx vitest run tests/components/cms/CmsCampaignSections.test.jsx tests/CmsPublicBanner.test.jsx` (from `frontend/`)
Run: `npm run lint` (from `frontend/`)
Run: `npm run build` (from `frontend/`)
Expected: All tests PASS, zero lint/design-guardrails warnings, clean Vite build.

- [ ] **Step 6: Run backend test suite & update Graphify**

Run: `npx vitest run tests/services/crmWebhook.service.test.ts tests/schemas/cms.schema.test.ts tests/services/cms.service.test.ts tests/controllers/inquiry.cms-routing.test.ts` (from `backend/`)
Run: `graphify update .` (from repo root)
Expected: All backend tests PASS and knowledge graph updated.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/components/ui/sections/ListingHeroGallery.jsx frontend/src/components/cms/CmsPaymentTermsSection.jsx frontend/src/components/cms/CmsLeadCaptureSection.jsx frontend/src/pages/public/Home.jsx frontend/tests/components/cms/CmsCampaignSections.test.jsx
git commit -m "feat(cms): connect public hero, live payment calculator, and lead capture sections"
```
