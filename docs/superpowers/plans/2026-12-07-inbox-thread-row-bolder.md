# Inbox Thread Row Bolder Amplification Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the thread list item in `InquiryInboxSplitView` feel custom-designed for Human Shelter Realty using `$impeccable bolder` amplification, while strictly preserving `DESIGN.md` colors, `shadcn/ui` components, and everything outside the thread row.

**Architecture:** Scope changes strictly to the thread list item `<Button>` in `InquiryInboxSplitView.jsx` (lines 676–742) plus a small `formatShortThreadDate` helper. Amplify hierarchy using existing tokens: an inset left primary bar (`w-1 bg-primary`) and `bg-primary text-white` avatar on the active row, bolder unread/selected typography, `item.property_price` deal-value display alongside the property title, and cleaner date formatting without repetitive clock icons.

**Tech Stack:** React 19, Tailwind CSS v4, shadcn/ui (`Button`, `Avatar`, `AvatarFallback`), Vitest + `@testing-library/react`.

**Spec:** User `/impeccable bolder` request on `/agent/inquiries/:id` thread item (`InquiryInboxSplitView.jsx`) and `.agents/skills/impeccable/reference/bolder.md`.

## Global Constraints

- Touch ONLY the thread list item in `InquiryInboxSplitView.jsx` (everything outside stays unchanged).
- Use ONLY existing `DESIGN.md` colors (`bg-primary`, `text-white`, `bg-teal-50/90`, `bg-teal-100`, `bg-amber-50/40`, `bg-accent`, `text-on-surface`, `text-on-surface-variant`, `bg-surface`) and existing components.
- Do not reintroduce `border-b-2` / `border-r-2` on rounded cards (`border-accent-on-rounded`).
- Run `npm test`, `npx eslint`, and `impeccable.cmd detect --json` on `InquiryInboxSplitView.jsx` after edits.

---

### Task 1: Amplify Thread List Item Hierarchy & Selection Anchor (`InquiryInboxSplitView.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:1-20, 676-742`
- Test: `frontend/tests/inquiries/InquiryInboxSplitView.bolder.test.jsx`

**Interfaces:**
- Consumes: `item.client_name`, `item.property_title`, `item.property_price`, `item.status`, `item.created_at`, `item.last_message`, `isSelected`, `isUnread`.
- Produces: Active left-rail indicator (`data-testid="active-thread-rail"`), high-contrast selected avatar (`bg-primary text-white`), `property_price` display when available, and formatted date without repetitive `<Clock />` icons.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/InquiryInboxSplitView.bolder.test.jsx`:

```jsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import InquiryInboxSplitView from '@/components/inquiries/InquiryInboxSplitView';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'agent-1', name: 'Agent User', role: 'agent' } }),
}));

vi.mock('@/services/inquiryService', () => ({
  inquiryService: { getTimeline: vi.fn().mockResolvedValue({ data: { timeline: [] } }) },
}));

vi.mock('@/components/inquiries/AgentInquiryQuickActionPanel', () => ({
  default: () => <div>Quick Actions</div>,
}));

describe('InquiryInboxSplitView bolder thread row', () => {
  it('renders active left rail, selected primary avatar, and property price anchor', () => {
    render(
      <MemoryRouter>
        <InquiryInboxSplitView
          viewerRole="agent"
          items={[
            {
              id: 'inq-1',
              client_name: 'Maria Santos',
              property_title: 'Makati Loft',
              property_price: '₱8,500,000',
              status: 'NEW',
              created_at: '2026-12-04T08:00:00Z',
              last_message: 'Is parking included?',
              messages: [],
            },
          ]}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId('active-thread-rail')).toBeInTheDocument();
    expect(screen.getByText('₱8,500,000')).toBeInTheDocument();
    expect(screen.getByText('Dec 4')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryInboxSplitView.bolder.test.jsx`
Expected: FAIL because `active-thread-rail`, `₱8,500,000`, and `Dec 4` are not rendered in the thread row.

- [ ] **Step 3: Implement the bolder thread row in `InquiryInboxSplitView.jsx`**

1. Add a small helper near the top of `InquiryInboxSplitView.jsx`:
   ```jsx
   function formatThreadShortDate(iso) {
     if (!iso) return 'Recent';
     const parsed = new Date(iso);
     if (Number.isNaN(parsed.getTime())) return String(iso).slice(0, 10) || 'Recent';
     return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
   }
   ```
2. Update the thread `<Button>` (lines 676–742):
   - Add `relative overflow-hidden` to the `<Button>` className, use `bg-teal-50/90 hover:bg-teal-50` for `isSelected`, and keep `bg-amber-50/40 hover:bg-amber-50/60` for `waiting`.
   - When `isSelected`, render `<span data-testid="active-thread-rail" aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-primary" />`.
   - On `<AvatarFallback>`, use `isSelected ? 'bg-primary text-white font-bold text-xs' : 'bg-teal-100 text-primary font-semibold text-xs'`.
   - On Row 1, render `displayTitle` with `isSelected || isUnread ? 'font-bold text-sm text-on-surface truncate' : 'font-semibold text-sm text-on-surface truncate'` and `formatThreadShortDate(item.created_at)` (removing the repetitive `<Clock />` icon).
   - On Row 2, pair `displaySub` with `item.property_price` (when present, in `tabular-nums font-semibold text-on-surface`) and the `lifecycleBadge` pill.
   - On Row 3, use `isUnread ? 'text-on-surface font-medium' : 'text-on-surface-variant'` for `item.last_message`.
   - Remove `Clock` from `lucide-react` imports if no longer used elsewhere in `InquiryInboxSplitView.jsx` (verify before removing!).

- [ ] **Step 4: Run tests, ESLint, and Impeccable detector**

Run in `frontend/`:
- `npm test -- tests/inquiries/InquiryInboxSplitView.bolder.test.jsx tests/inquiries/InquiryInboxSplitView.polish.test.jsx tests/inquiries/InquiryInboxSplitView.toggle.test.jsx tests/inquiries/InquiryInboxSplitView.urlSync.test.jsx tests/inquiries/BrokerTeamOversight.test.jsx tests/inquiries/InquirySafetyAndTokens.test.jsx`
- `npx eslint src/components/inquiries/InquiryInboxSplitView.jsx`
Run at repo root:
- `.agents\skills\impeccable\scripts\impeccable.cmd detect --json frontend/src/components/inquiries/InquiryInboxSplitView.jsx`

Expected: All 6 test files PASS, ESLint 0 errors, and `impeccable detect --json` returns `[]`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/InquiryInboxSplitView.jsx
git commit -m "style(inquiries): amplify thread row hierarchy and active selection rail"
```
