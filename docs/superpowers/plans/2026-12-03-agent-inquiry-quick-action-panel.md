# Agent Inquiry Right-Side Quick Action Control Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a reusable right-side tabbed Quick Action Control Panel for the agent inquiry workspace (Split Inbox and Full Inquiry page) with Property Listing Details, Property Search & Suggestions (max 3 cards sent to chat + saved shortlist), Transactional Scheduling (with Broker Approval Gate), and Auto-Fill / Auto-Generate Official A4 Inquiry Form.

**Architecture:** One reusable `AgentInquiryQuickActionPanel` shell composes four focused tab components (`QuickActionListingTab`, `QuickActionSuggestionsTab`, `QuickActionScheduleTab`, `QuickActionInquiryFormTab`) backed by a pure `inquiryAutoFillHelper.js` module. It reuses existing `NewAppointmentModal` and `InquirySummaryModal` (enhanced with `formOverrides`), extends `InquiryConversationPanel` to render property suggestion cards in chat bubbles, and mounts in both `InquiryInboxSplitView` (for agents) and `AgentInquiryDetail`.

**Tech Stack:** React 18, Vite, Tailwind CSS v4 (`DESIGN.md` tokens), `shadcn/ui` primitives (`@/components/ui/*`), `lucide-react`, `sonner` / `useToast`, Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-03-agent-inquiry-quick-action-panel-design.md`

## Global Constraints

- Strictly adhere to `DESIGN.md` tokens (`bg-surface`, `bg-background`, `border-outline`, `text-on-surface`, `text-on-surface-variant`, `text-primary`, `bg-primary`, `tabular-nums`, etc.) and reuse `shadcn/ui` components from `@/components/ui/*`.
- Run `npm run lint` in `frontend/` and resolve all `design-guardrails/*` warnings and ESLint errors on every created/edited file.
- Do NOT add subtitles under portal page titles unless already present or requested.
- Max 3 suggested property cards enforced strictly (`MAX_SUGGESTED_PROPERTIES = 3`).
- Broker Approval Gate enforced strictly for `DOCUMENTATION_RESERVATION` when `pipeline_stage === 'PENDING_BROKER_REVIEW'`.

---

### Task 1: Auto-Fill Helper, Property Normalization & Local Persistence

**Files:**
- Create: `frontend/src/components/inquiries/inquiryAutoFillHelper.js`
- Test: `frontend/src/components/inquiries/__tests__/inquiryAutoFillHelper.test.js`

**Interfaces:**
- Consumes: `mockProperties` shape, `inquiry` object (`id`, `client_name`, `client_email`, `client_phone`, `property_id`, `property_title`, `property_price`, `property_location`, `inquiry_type`, `messages[]`, `last_message`).
- Produces:
  - `MAX_SUGGESTED_PROPERTIES = 3`
  - `normalizePropertyRecord(raw) -> { id, title, price, location, image, propertyType, status, bedrooms, bathrooms, area }`
  - `extractAutoFillFromInquiry(inquiry, propertyRecord) -> { formData, filledFields, missingFields }`
  - `loadInquirySuggestions(inquiryId) -> NormalizedProperty[]`
  - `saveInquirySuggestions(inquiryId, properties) -> NormalizedProperty[]`
  - `loadInquiryFormDraft(inquiryId) -> object | null`
  - `saveInquiryFormDraft(inquiryId, draft) -> object`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/components/inquiries/__tests__/inquiryAutoFillHelper.test.js`:

```js
import { describe, it, expect, beforeEach } from 'vitest';
import {
  MAX_SUGGESTED_PROPERTIES,
  normalizePropertyRecord,
  extractAutoFillFromInquiry,
  loadInquirySuggestions,
  saveInquirySuggestions,
  loadInquiryFormDraft,
  saveInquiryFormDraft,
} from '../inquiryAutoFillHelper';

describe('inquiryAutoFillHelper', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('normalizes both standard and RESO-style property records', () => {
    const standard = normalizePropertyRecord({
      id: 'p-1',
      title: 'Ortigas 2BR Condo',
      price: '₱3,000,000',
      location: 'Pasig City',
      bedrooms: 2,
      bathrooms: 1,
      sqm: '30.60 sqm',
      mainImage: 'https://example.com/a.jpg',
      property_type: 'Condominium',
      status: 'For Sale',
    });
    expect(standard).toMatchObject({
      id: 'p-1',
      title: 'Ortigas 2BR Condo',
      price: '₱3,000,000',
      location: 'Pasig City',
      bedrooms: 2,
      bathrooms: 1,
      area: '30.60 sqm',
      image: 'https://example.com/a.jpg',
    });

    const reso = normalizePropertyRecord({
      id: 'reso-1',
      UnitNumber: 'Penthouse A',
      ListPrice: 18500000,
      City: 'Makati City',
      StateOrProvince: 'Metro Manila',
      BedroomsTotal: 4,
      BathroomsTotalInteger: 3,
      LivingArea: 245.5,
      LivingAreaUnits: 'sqm',
      PropertyType: 'Residential',
      StandardStatus: 'Active',
    });
    expect(reso.title).toContain('Penthouse A');
    expect(reso.price).toContain('18,500,000');
    expect(reso.location).toBe('Makati City, Metro Manila');
    expect(reso.bedrooms).toBe(4);
  });

  it('extracts budget, financing, timeline, and nature of inquiry from chat messages', () => {
    const inquiry = {
      id: 'inq-42',
      client_name: 'Maria Clara',
      client_email: 'maria@example.com',
      client_phone: '+63 917 555 1234',
      property_title: 'Ortigas 2BR Condo',
      property_price: '₱3,000,000',
      property_location: 'Pasig City',
      inquiry_type: 'SITE_VISIT',
      messages: [
        {
          id: 'm1',
          sender: 'client',
          content: 'Hi! My budget is around ₱4.5M and I plan to use Pag-IBIG housing loan. Looking to move within 30 days. Can we schedule a site viewing and sample computation?',
        },
      ],
    };

    const { formData, filledFields } = extractAutoFillFromInquiry(inquiry);
    expect(formData.fullName).toBe('Maria Clara');
    expect(formData.budgetRange).toContain('4.5M');
    expect(formData.financingMode).toBe('Pag-IBIG Housing Loan');
    expect(formData.purchaseTimeline).toBe('Immediate (Within 30 days)');
    expect(formData.natureOfInquiry).toContain('Schedule a Site Viewing / Tripping');
    expect(formData.natureOfInquiry).toContain('Request for Sample Computation / Price List');
    expect(filledFields.length).toBeGreaterThanOrEqual(4);
  });

  it('enforces MAX_SUGGESTED_PROPERTIES = 3 when saving suggestions', () => {
    expect(MAX_SUGGESTED_PROPERTIES).toBe(3);
    const items = [1, 2, 3, 4].map((n) => ({ id: `p-${n}`, title: `Prop ${n}` }));
    const saved = saveInquirySuggestions('inq-1', items);
    expect(saved).toHaveLength(3);
    expect(loadInquirySuggestions('inq-1')).toHaveLength(3);
  });

  it('saves and loads form drafts per inquiry id', () => {
    saveInquiryFormDraft('inq-9', { budgetRange: '₱6M', financingMode: 'Bank Financing' });
    expect(loadInquiryFormDraft('inq-9')).toEqual({
      budgetRange: '₱6M',
      financingMode: 'Bank Financing',
    });
    expect(loadInquiryFormDraft('inq-other')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/inquiryAutoFillHelper.test.js`
Expected: FAIL because `../inquiryAutoFillHelper` does not exist.

- [ ] **Step 3: Write minimal implementation**

Create `frontend/src/components/inquiries/inquiryAutoFillHelper.js`:

```js
export const MAX_SUGGESTED_PROPERTIES = 3;

const SUGGESTIONS_STORAGE_KEY = 'hsr_inquiry_suggestions_v1';
const FORM_DRAFT_STORAGE_KEY = 'hsr_inquiry_form_draft_v1';

function readStorageMap(key) {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStorageMap(key, map) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

export function formatPesoPrice(raw) {
  if (raw == null || raw === '') return 'Price upon request';
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    return `₱${raw.toLocaleString('en-PH')}`;
  }
  const str = String(raw).trim();
  if (!str) return 'Price upon request';
  if (/^[₱$]|PHP/i.test(str)) return str;
  const numeric = Number(str.replace(/,/g, ''));
  if (!Number.isNaN(numeric) && numeric > 0) {
    return `₱${numeric.toLocaleString('en-PH')}`;
  }
  return str;
}

export function normalizePropertyRecord(raw = {}) {
  const id = String(raw.id || raw.ListingKey || raw.ListingId || '');
  const title =
    raw.title ||
    raw.name ||
    (raw.UnitNumber && raw.City ? `${raw.UnitNumber} — ${raw.City}` : raw.UnitNumber) ||
    'Untitled Property';
  const price = formatPesoPrice(raw.price ?? raw.price_raw ?? raw.ListPrice);
  const location =
    raw.location ||
    raw.address ||
    [raw.City, raw.StateOrProvince].filter(Boolean).join(', ') ||
    'Metro Manila';
  const image =
    raw.mainImage ||
    raw.image ||
    raw.images?.[0] ||
    raw.Media?.[0]?.MediaURL ||
    '';
  const bedrooms = raw.bedrooms ?? raw.beds ?? raw.BedroomsTotal ?? null;
  const bathrooms = raw.bathrooms ?? raw.baths ?? raw.BathroomsTotalInteger ?? null;
  const area =
    raw.sqm ||
    raw.area ||
    (raw.floor_area ? `${raw.floor_area} sqm` : null) ||
    (raw.LivingArea ? `${raw.LivingArea} ${raw.LivingAreaUnits || 'sqm'}` : null) ||
    null;
  const propertyType = raw.property_type || raw.propertyType || raw.PropertyType || 'Residential';
  const status = raw.listing_status || raw.status || raw.StandardStatus || 'Available';

  return {
    id,
    title,
    price,
    location,
    image,
    bedrooms,
    bathrooms,
    area,
    propertyType,
    status,
  };
}

export function loadInquirySuggestions(inquiryId) {
  if (!inquiryId) return [];
  const map = readStorageMap(SUGGESTIONS_STORAGE_KEY);
  const list = map[String(inquiryId)];
  return Array.isArray(list) ? list.slice(0, MAX_SUGGESTED_PROPERTIES) : [];
}

export function saveInquirySuggestions(inquiryId, properties = []) {
  if (!inquiryId) return [];
  const trimmed = (Array.isArray(properties) ? properties : [])
    .slice(0, MAX_SUGGESTED_PROPERTIES)
    .map((p) => normalizePropertyRecord(p));
  const map = readStorageMap(SUGGESTIONS_STORAGE_KEY);
  map[String(inquiryId)] = trimmed;
  writeStorageMap(SUGGESTIONS_STORAGE_KEY, map);
  return trimmed;
}

export function loadInquiryFormDraft(inquiryId) {
  if (!inquiryId) return null;
  const map = readStorageMap(FORM_DRAFT_STORAGE_KEY);
  return map[String(inquiryId)] || null;
}

export function saveInquiryFormDraft(inquiryId, draft) {
  if (!inquiryId) return draft;
  const map = readStorageMap(FORM_DRAFT_STORAGE_KEY);
  map[String(inquiryId)] = draft;
  writeStorageMap(FORM_DRAFT_STORAGE_KEY, map);
  return draft;
}

export function extractAutoFillFromInquiry(inquiry = {}, propertyRecord = null) {
  const clientMessages = (Array.isArray(inquiry.messages) ? inquiry.messages : [])
    .filter((m) => m.sender === 'client' || !m.sender)
    .map((m) => m.content || '')
    .filter(Boolean);

  const combinedText = [
    ...clientMessages,
    inquiry.last_message || '',
    inquiry.message || '',
  ]
    .join(' ')
    .trim();
  const lower = combinedText.toLowerCase();

  // Budget extraction
  let budgetRange = '';
  const pesoMatch = combinedText.match(
    /(?:₱|php|p)\s*[\d,]+(?:\.\d+)?\s*(?:m|million|k)?|\b\d+(?:\.\d+)?\s*(?:m|million)\b/i
  );
  if (pesoMatch) {
    budgetRange = pesoMatch[0].trim();
  } else if (propertyRecord?.price && propertyRecord.price !== 'Price upon request') {
    budgetRange = propertyRecord.price;
  } else if (inquiry.property_price) {
    budgetRange = formatPesoPrice(inquiry.property_price);
  }

  // Financing extraction
  let financingMode = '';
  if (/pag[\s-]?ibig/i.test(lower)) financingMode = 'Pag-IBIG Housing Loan';
  else if (/spot\s*cash|\bcash\b/i.test(lower)) financingMode = 'Spot Cash';
  else if (/deferred/i.test(lower)) financingMode = 'Deferred Cash';
  else if (/in[\s-]?house/i.test(lower)) financingMode = 'In-House Financing';
  else if (/bank|loan|mortgage|financing/i.test(lower)) financingMode = 'Bank Financing';

  // Purchase timeline extraction
  let purchaseTimeline = '';
  if (/immediate|asap|this month|within 30 days|urgent|right away/i.test(lower)) {
    purchaseTimeline = 'Immediate (Within 30 days)';
  } else if (/1\s*[-–to]+\s*3\s*months|next month|couple months/i.test(lower)) {
    purchaseTimeline = '1–3 Months';
  } else if (/3\s*[-–to]+\s*6\s*months|later this year|half a year/i.test(lower)) {
    purchaseTimeline = '3–6 Months';
  } else if (/just browsing|exploring|looking around/i.test(lower)) {
    purchaseTimeline = 'Just Browsing';
  }

  // Buyer classification extraction
  let buyerClass = 'Direct Buyer';
  if (/co[\s-]?broker|referring agent|broker/i.test(lower)) {
    buyerClass = 'Co-Broker / Referring Agent';
  } else if (/spa|representing|on behalf|for my (?:parents|mom|dad|sister|brother|family)/i.test(lower)) {
    buyerClass = 'Representing a Buyer (SPA / Family)';
  }

  // Nature of inquiry checkboxes
  const natureSet = new Set();
  if (inquiry.inquiry_type === 'SITE_VISIT' || inquiry.inquiry_type === 'SITE_VISIT_CONSULTATION') {
    natureSet.add('Schedule a Site Viewing / Tripping');
  }
  if (inquiry.inquiry_type === 'CONSULTATION' || inquiry.inquiry_type === 'SITE_VISIT_CONSULTATION') {
    natureSet.add('Financing & Payment Terms Inquiry');
  }
  if (inquiry.inquiry_type === 'DOCUMENTATION_RESERVATION') {
    natureSet.add('Submit a Formal Offer / Letter of Intent');
  }
  if (/computation|price list|sample|amortization|downpayment/i.test(lower)) {
    natureSet.add('Request for Sample Computation / Price List');
  }
  if (/view|visit|tripping|tour|ocular/i.test(lower)) {
    natureSet.add('Schedule a Site Viewing / Tripping');
  }
  if (/availab|still open|available/i.test(lower)) {
    natureSet.add('Check Unit / Lot Availability');
  }
  if (/financing|payment terms|bank|pag[\s-]?ibig/i.test(lower)) {
    natureSet.add('Financing & Payment Terms Inquiry');
  }
  if (/offer|reserve|reservation|letter of intent|loi/i.test(lower)) {
    natureSet.add('Submit a Formal Offer / Letter of Intent');
  }
  if (natureSet.size === 0) {
    natureSet.add('Schedule a Site Viewing / Tripping');
  }

  const preferredSpecs = propertyRecord
    ? [
        propertyRecord.bedrooms ? `${propertyRecord.bedrooms}BR` : null,
        propertyRecord.bathrooms ? `${propertyRecord.bathrooms}BA` : null,
        propertyRecord.area || null,
      ]
        .filter(Boolean)
        .join(' • ')
    : '';

  const formData = {
    fullName: inquiry.client_name || '',
    email: inquiry.client_email || '',
    mobile: inquiry.client_phone || '',
    currentCity: inquiry.client_city || '',
    buyerClass,
    targetReference: propertyRecord?.title || inquiry.property_title || '',
    location: propertyRecord?.location || inquiry.property_location || inquiry.location || '',
    preferredSpecs,
    budgetRange,
    financingMode: financingMode || 'Bank Financing',
    purchaseTimeline: purchaseTimeline || '1–3 Months',
    natureOfInquiry: Array.from(natureSet),
    clientMessage:
      clientMessages.length > 0
        ? clientMessages.slice(-2).join(' | ')
        : inquiry.last_message || inquiry.message || '',
  };

  const filledFields = [];
  const missingFields = [];

  if (formData.fullName) filledFields.push('Client Name');
  else missingFields.push('Client Name');

  if (pesoMatch) filledFields.push('Budget Range');
  else missingFields.push('Budget Range (estimated from listing)');

  if (financingMode) filledFields.push('Financing Mode');
  else missingFields.push('Financing Mode (defaulted)');

  if (purchaseTimeline) filledFields.push('Purchase Timeline');
  else missingFields.push('Purchase Timeline (defaulted)');

  if (formData.natureOfInquiry.length > 0) filledFields.push('Nature of Inquiry');

  return { formData, filledFields, missingFields };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/inquiryAutoFillHelper.test.js`
Expected: PASS (4/4 tests passing).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/inquiryAutoFillHelper.js frontend/src/components/inquiries/__tests__/inquiryAutoFillHelper.test.js
git commit -m "feat(inquiries): add auto-fill extractor, property normalizer, and local draft helpers"
```

---

### Task 2: Enhance `InquirySummaryModal` (`formOverrides`) & `InquiryConversationPanel` (Property Cards in Chat)

**Files:**
- Modify: `frontend/src/components/appointments/InquirySummaryModal.jsx:115-142`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:333-364`
- Test: `frontend/src/components/inquiries/__tests__/QuickActionChatAndModal.test.jsx`

**Interfaces:**
- Consumes: `formOverrides` shape `{ client?: { full_name, current_city, mobile, email, buyer_class }, property?: { target_reference, location, preferred_specs, budget_range, nature_of_inquiry, purchase_timeline, financing_mode, client_message } }`; chat message attachment `{ type: 'property_card', id, title, price, location, image, propertyType, bedrooms, bathrooms, area }`.
- Produces: `InquirySummaryModal` accepts `formOverrides` prop (used by `QuickActionInquiryFormTab`); `InquiryConversationPanel` renders `type === 'property_card'` attachments as rich clickable property cards inside the chat thread.

- [ ] **Step 1: Write the failing test**

Create `frontend/src/components/inquiries/__tests__/QuickActionChatAndModal.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InquirySummaryModal from '@/components/appointments/InquirySummaryModal';
import InquiryConversationPanel from '../InquiryConversationPanel';

describe('InquirySummaryModal formOverrides & InquiryConversationPanel property cards', () => {
  it('renders agent formOverrides inside the A4 InquirySummaryModal', () => {
    const appointment = {
      id: 'appt-1',
      inquiry_id: 'INQ-900',
      client_name: 'Juan Dela Cruz',
      property_title: 'Default Condo',
      location: 'Pasig City',
    };
    render(
      <MemoryRouter>
        <InquirySummaryModal
          open
          onOpenChange={() => {}}
          appointment={appointment}
          role="agent"
          formOverrides={{
            client: { full_name: 'Maria Clara', current_city: 'Quezon City' },
            property: {
              budget_range: '₱4.5M',
              financing_mode: 'Pag-IBIG Housing Loan',
              client_message: 'Auto-filled note from chat',
            },
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Maria Clara')).toBeInTheDocument();
    expect(screen.getByText('₱4.5M')).toBeInTheDocument();
    expect(screen.getByText('Auto-filled note from chat')).toBeInTheDocument();
  });

  it('renders suggested property cards inside InquiryConversationPanel messages', () => {
    const inquiry = {
      id: 'inq-1',
      client_name: 'Maria Clara',
      property_title: 'Ortigas 2BR Condo',
      messages: [
        {
          id: 'msg-1',
          sender: 'agent',
          sender_name: 'Agent Alex',
          timestamp: 'Just now',
          content: 'Here are 2 properties that match your budget:',
          attachments: [
            {
              type: 'property_card',
              id: 'prop-101',
              title: 'BGC Skyline Loft',
              price: '₱5,200,000',
              location: 'Taguig City',
              bedrooms: 2,
              bathrooms: 1,
            },
          ],
        },
      ],
    };

    render(
      <MemoryRouter>
        <InquiryConversationPanel inquiry={inquiry} viewerRole="agent" />
      </MemoryRouter>
    );

    expect(screen.getByText('BGC Skyline Loft')).toBeInTheDocument();
    expect(screen.getByText('₱5,200,000')).toBeInTheDocument();
    expect(screen.getByText('Taguig City')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/QuickActionChatAndModal.test.jsx`
Expected: FAIL (`Maria Clara` / `₱4.5M` not rendered in modal; `BGC Skyline Loft` not rendered as property card).

- [ ] **Step 3: Implement minimal edits**

In `frontend/src/components/appointments/InquirySummaryModal.jsx`, update the props and summary merge:

```jsx
export default function InquirySummaryModal({
  appointment = null,
  role = 'broker',
  open = false,
  onOpenChange,
  formOverrides = null,
}) {
  if (!appointment) return null;

  const baseSummary = getMockInquirySummary(appointment);
  const summary = formOverrides
    ? {
        ...baseSummary,
        client: { ...(baseSummary.client || {}), ...(formOverrides.client || {}) },
        property: { ...(baseSummary.property || {}), ...(formOverrides.property || {}) },
      }
    : baseSummary;
  const intake = summary.intake || {};
  const cli = summary.client || {};
  const prop = summary.property || {};
  const comp = summary.compliance || {};
```

In `frontend/src/components/inquiries/InquiryConversationPanel.jsx`, split `msgAttachments` into `propertyCards = msgAttachments.filter((a) => a.type === 'property_card')` and `fileAttachments = msgAttachments.filter((a) => a.type !== 'property_card')`, and render `propertyCards` as clickable `<Link>` cards (importing `Link` from `react-router-dom` and `MapPin` from `lucide-react`) right below the message bubble:

```jsx
{propertyCards.length > 0 && (
  <div
    className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-md ${
      isOwnMessage ? 'ml-auto' : 'mr-auto'
    }`}
  >
    {propertyCards.map((card, cIdx) => {
      const cardHref =
        viewerRole === 'client'
          ? `/properties/${card.id}`
          : viewerRole === 'broker'
          ? `/broker/properties/${card.id}/edit`
          : `/agent/properties/${card.id}`;
      return (
        <Link
          key={card.id || cIdx}
          to={cardHref}
          className="group rounded-xl border border-outline bg-surface overflow-hidden hover:border-primary transition-colors flex flex-col text-left shadow-xs"
        >
          {card.image ? (
            <img
              src={card.image}
              alt={card.title || 'Suggested property'}
              className="w-full h-24 object-cover bg-surface-variant"
            />
          ) : (
            <div className="w-full h-20 bg-surface-variant flex items-center justify-center">
              <Building2 className="size-6 text-primary/60" />
            </div>
          )}
          <div className="p-2.5 flex flex-col gap-1">
            <p className="text-xs font-semibold text-on-surface line-clamp-1 group-hover:text-primary">
              {card.title}
            </p>
            <p className="text-xs font-bold text-primary tabular-nums">{card.price}</p>
            {card.location && (
              <p className="text-[11px] text-on-surface-variant truncate">{card.location}</p>
            )}
          </div>
        </Link>
      );
    })}
  </div>
)}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/QuickActionChatAndModal.test.jsx`
Expected: PASS (2/2 tests passing).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/appointments/InquirySummaryModal.jsx frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/src/components/inquiries/__tests__/QuickActionChatAndModal.test.jsx
git commit -m "feat(inquiries): support A4 formOverrides and suggested property cards in chat"
```

---

### Task 3: `QuickActionListingTab` & `QuickActionSuggestionsTab`

**Files:**
- Create: `frontend/src/components/inquiries/QuickActionListingTab.jsx`
- Create: `frontend/src/components/inquiries/QuickActionSuggestionsTab.jsx`
- Test: `frontend/src/components/inquiries/__tests__/QuickActionListingAndSuggest.test.jsx`

**Interfaces:**
- Consumes: `inquiry`, `activeProperty` (normalized), `properties` (array of normalized properties), `onSendReply(content, attachments)`, `sendingReply`.
- Produces:
  - `QuickActionListingTab({ inquiry, property, propertyLinkTo })`
  - `QuickActionSuggestionsTab({ inquiry, properties, onSendReply, sendingReply, onSelectionCountChange })`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/components/inquiries/__tests__/QuickActionListingAndSuggest.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import QuickActionListingTab from '../QuickActionListingTab';
import QuickActionSuggestionsTab from '../QuickActionSuggestionsTab';

const SAMPLE_PROPS = [
  { id: 'p1', title: 'Ortigas 2BR Condo', price: '₱3,000,000', location: 'Pasig City', bedrooms: 2, bathrooms: 1, area: '30 sqm', status: 'For Sale' },
  { id: 'p2', title: 'Makati Loft', price: '₱8,500,000', location: 'Makati City', bedrooms: 2, bathrooms: 2, area: '65 sqm', status: 'For Sale' },
  { id: 'p3', title: 'BGC Studio', price: '₱5,200,000', location: 'Taguig City', bedrooms: 1, bathrooms: 1, area: '38 sqm', status: 'For Sale' },
  { id: 'p4', title: 'Alabang Townhouse', price: '₱12,000,000', location: 'Muntinlupa', bedrooms: 3, bathrooms: 3, area: '140 sqm', status: 'For Sale' },
];

describe('QuickActionListingTab & QuickActionSuggestionsTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('displays active listing details and client contact info', () => {
    render(
      <MemoryRouter>
        <QuickActionListingTab
          inquiry={{
            id: 'inq-1',
            client_email: 'buyer@test.com',
            client_phone: '+63 917 111 2222',
            agent_name: 'Agent Alex',
          }}
          property={SAMPLE_PROPS[0]}
          propertyLinkTo="/agent/properties/p1"
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Ortigas 2BR Condo')).toBeInTheDocument();
    expect(screen.getByText('₱3,000,000')).toBeInTheDocument();
    expect(screen.getByText('buyer@test.com')).toBeInTheDocument();
  });

  it('enforces a hard cap of 3 selected cards and sends them into chat', async () => {
    const onSendReply = vi.fn().mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <QuickActionSuggestionsTab
          inquiry={{ id: 'inq-1', property_id: 'other' }}
          properties={SAMPLE_PROPS}
          onSendReply={onSendReply}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Ortigas 2BR Condo/i }));
    fireEvent.click(screen.getByRole('button', { name: /Makati Loft/i }));
    fireEvent.click(screen.getByRole('button', { name: /BGC Studio/i }));

    expect(screen.getByText('3/3 selected')).toBeInTheDocument();
    const fourthCard = screen.getByRole('button', { name: /Alabang Townhouse/i });
    expect(fourthCard).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Send 3 to Chat/i }));
    expect(onSendReply).toHaveBeenCalledTimes(1);
    const [text, attachments] = onSendReply.mock.calls[0];
    expect(text).toContain('3');
    expect(attachments).toHaveLength(3);
    expect(attachments[0].type).toBe('property_card');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/QuickActionListingAndSuggest.test.jsx`
Expected: FAIL because components do not exist yet.

- [ ] **Step 3: Implement `QuickActionListingTab.jsx` and `QuickActionSuggestionsTab.jsx`**

Create both files using `shadcn/ui` primitives (`Badge`, `Button`, `Input`), `DESIGN.md` tokens (`bg-surface`, `bg-background`, `border-outline`, `text-on-surface`, `text-primary`), and `inquiryAutoFillHelper` (`MAX_SUGGESTED_PROPERTIES`, `loadInquirySuggestions`, `saveInquirySuggestions`).

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/QuickActionListingAndSuggest.test.jsx`
Expected: PASS (2/2 tests passing).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/QuickActionListingTab.jsx frontend/src/components/inquiries/QuickActionSuggestionsTab.jsx frontend/src/components/inquiries/__tests__/QuickActionListingAndSuggest.test.jsx
git commit -m "feat(inquiries): add QuickActionListingTab and QuickActionSuggestionsTab (max 3 cards)"
```

---

### Task 4: `QuickActionScheduleTab` & `QuickActionInquiryFormTab`

**Files:**
- Create: `frontend/src/components/inquiries/QuickActionScheduleTab.jsx`
- Create: `frontend/src/components/inquiries/QuickActionInquiryFormTab.jsx`
- Test: `frontend/src/components/inquiries/__tests__/QuickActionScheduleAndForm.test.jsx`

**Interfaces:**
- Consumes: `NewAppointmentModal`, `InquirySummaryModal`, `mockAppointmentScheduling` helpers (`INQUIRY_TYPE_OPTIONS`, `PIPELINE_STAGE_META`, `getInquiryPipelineState`, `saveInquiryPipelineState`, `getInquiryTypeMeta`), `extractAutoFillFromInquiry`, `loadInquiryFormDraft`, `saveInquiryFormDraft`.
- Produces:
  - `QuickActionScheduleTab({ inquiry, property, onPipelineChange, onSendReply })`
  - `QuickActionInquiryFormTab({ inquiry, property, onSendReply, sendingReply })`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/components/inquiries/__tests__/QuickActionScheduleAndForm.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import QuickActionScheduleTab from '../QuickActionScheduleTab';
import QuickActionInquiryFormTab from '../QuickActionInquiryFormTab';

describe('QuickActionScheduleTab & QuickActionInquiryFormTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('locks scheduling when DOCUMENTATION_RESERVATION is selected (Broker Approval Gate)', () => {
    render(
      <MemoryRouter>
        <QuickActionScheduleTab
          inquiry={{
            id: 'inq-sched-1',
            client_name: 'Maria Clara',
            property_id: 'p1',
            property_title: 'Ortigas 2BR Condo',
            inquiry_type: 'SITE_VISIT',
          }}
        />
      </MemoryRouter>
    );

    const scheduleBtn = screen.getByRole('button', { name: /Open Scheduler/i });
    expect(scheduleBtn).not.toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Transactional Purpose/i), {
      target: { value: 'DOCUMENTATION_RESERVATION' },
    });

    expect(screen.getByText(/Pending Broker Review/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Scheduler/i })).toBeDisabled();
  });

  it('auto-fills the inquiry form from chat and opens the official A4 modal with overrides', () => {
    const inquiry = {
      id: 'inq-form-1',
      client_name: 'Maria Clara',
      client_email: 'maria@example.com',
      client_phone: '+63 917 555 1234',
      property_title: 'Ortigas 2BR Condo',
      property_location: 'Pasig City',
      messages: [
        {
          id: 'm1',
          sender: 'client',
          content: 'Budget is ₱4.5M via Pag-IBIG housing loan, looking within 30 days.',
        },
      ],
    };

    render(
      <MemoryRouter>
        <QuickActionInquiryFormTab inquiry={inquiry} onSendReply={vi.fn()} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Auto-Fill from Chat/i }));
    expect(screen.getByLabelText(/Budget Range/i)).toHaveValue('₱4.5M');

    fireEvent.click(screen.getByRole('button', { name: /Auto-Generate A4 Form/i }));
    expect(screen.getByTestId('a4-summary-sheet')).toBeInTheDocument();
    expect(screen.getByText('₱4.5M')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/QuickActionScheduleAndForm.test.jsx`
Expected: FAIL because components do not exist yet.

- [ ] **Step 3: Implement `QuickActionScheduleTab.jsx` and `QuickActionInquiryFormTab.jsx`**

Create both files using `shadcn/ui` components (`Button`, `Badge`, `Alert`, `Input`, `Textarea`, `Label`, `NativeSelect`), reusing `NewAppointmentModal` and `InquirySummaryModal`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/QuickActionScheduleAndForm.test.jsx`
Expected: PASS (2/2 tests passing).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/QuickActionScheduleTab.jsx frontend/src/components/inquiries/QuickActionInquiryFormTab.jsx frontend/src/components/inquiries/__tests__/QuickActionScheduleAndForm.test.jsx
git commit -m "feat(inquiries): add QuickActionScheduleTab and QuickActionInquiryFormTab"
```

---

### Task 5: `AgentInquiryQuickActionPanel` Unified Container

**Files:**
- Create: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`
- Test: `frontend/src/components/inquiries/__tests__/AgentInquiryQuickActionPanel.test.jsx`

**Interfaces:**
- Consumes: `QuickActionListingTab`, `QuickActionSuggestionsTab`, `QuickActionScheduleTab`, `QuickActionInquiryFormTab`, `propertyService`, `mockProperties`, `normalizePropertyRecord`, `loadInquirySuggestions`.
- Produces: `AgentInquiryQuickActionPanel({ inquiry, propertyLinkTo, onSendReply, sendingReply, onPipelineChange, showOpenFullLink, fullInquiryPath })`

- [ ] **Step 1: Write the failing test**

Create `frontend/src/components/inquiries/__tests__/AgentInquiryQuickActionPanel.test.jsx` verifying all 4 tabs (`Listing`, `Suggest`, `Schedule`, `Form`) switch cleanly and render their core controls.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/AgentInquiryQuickActionPanel.test.jsx`
Expected: FAIL because `AgentInquiryQuickActionPanel.jsx` does not exist yet.

- [ ] **Step 3: Implement `AgentInquiryQuickActionPanel.jsx`**

Loads properties once via `propertyService.getProperties().catch(() => mockProperties)` with fallback to `mockProperties`, normalizes them with `normalizePropertyRecord`, resolves the active listing, renders the client identity header + `shadcn/ui` `Tabs` (`Listing`, `Suggest (N/3)`, `Schedule`, `Form`), and renders an optional `Open Full Inquiry Workspace` link when in Split Inbox mode.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/AgentInquiryQuickActionPanel.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx frontend/src/components/inquiries/__tests__/AgentInquiryQuickActionPanel.test.jsx
git commit -m "feat(inquiries): add AgentInquiryQuickActionPanel 4-tab right-side control plane"
```

---

### Task 6: Wire into Split Inbox (`InquiryInboxSplitView`) & Full Inquiry Page (`AgentInquiryDetail`) + Full Verification

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:95-202,362-390`
- Modify: `frontend/src/pages/portals/agent/AgentInquiryDetail.jsx:107-144,363-444`

**Interfaces:**
- Consumes: `AgentInquiryQuickActionPanel`
- Produces:
  - In `InquiryInboxSplitView.jsx`: when `viewerRole === 'agent'`, Pane 3 and the mobile bottom `Drawer` render `AgentInquiryQuickActionPanel` wired to `onSendReply` and `sendingReply` (and header title updates to `Quick Action Panel`).
  - In `AgentInquiryDetail.jsx`: `handleSendReply` accepts optional `attachments = []` so property suggestion cards attach cleanly; main body renders a responsive 12-col layout (`xl:col-span-8` main workspace + `xl:col-span-4` sticky `AgentInquiryQuickActionPanel` card).

- [ ] **Step 1: Update `InquiryInboxSplitView.jsx` and `AgentInquiryDetail.jsx`**

Wire `AgentInquiryQuickActionPanel` into both views cleanly.

- [ ] **Step 2: Run all inquiry tests**

Run: `cd frontend; npx vitest run src/components/inquiries/__tests__/`
Expected: All tests PASS.

- [ ] **Step 3: Run ESLint & Design Guardrails**

Run: `cd frontend; npm run lint`
Expected: 0 errors, 0 `design-guardrails/*` warnings on all created/edited files.

- [ ] **Step 4: Run Production Build**

Run: `cd frontend; npm run build`
Expected: Build succeeds cleanly.

- [ ] **Step 5: Update graphify & Commit**

Run: `graphify update .` (if installed) and commit the wired views:

```bash
git add frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/src/pages/portals/agent/AgentInquiryDetail.jsx
git commit -m "feat(agent): mount right-side Quick Action Control Panel in Split Inbox and Full Inquiry page"
```
