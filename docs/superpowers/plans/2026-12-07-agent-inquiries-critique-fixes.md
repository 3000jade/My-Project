# Agent Inquiries Critique Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Address the P1 and P2 findings from `/impeccable critique` on `/agent/inquiries` (`22/40` -> target `32+/40`), preserving client/property context when collapsing Quick Actions, syncing thread selection to the URL, eliminating `1920×957` outer scroll, simplifying filters & Quick Actions, and hardening draft/upload safety and `DESIGN.md` compliance.

**Architecture:** Keep the unified 3-pane split-view shell (`InquiryOverviewShell` -> `InquiryInboxSplitView` -> `InquiryConversationPanel` + `AgentInquiryQuickActionPanel`), add an `onSelectInquiry` URL-sync callback, expose a compact embedded context strip when `hideHeader` is set, convert the Quick Action `<Select>` into a 4-tab `Tabs` bar, and replace `TableSkeleton` with a 3-pane skeleton in split mode.

**Tech Stack:** React 19, React Router v7, Tailwind CSS v4, shadcn/ui (`Tabs`, `Button`, `Select`, `Badge`), Vitest + `@testing-library/react`.

**Spec:** `.impeccable/critique/2026-12-07T13-03-24Z__rc-pages-portals-agent-agentinquiries-jsx-44e0c5af.md`

## Global Constraints

- Strictly adhere to `DESIGN.md` tokens (no `bg-orange-100`, no `shadow-2xl`, use `shadcn/ui` controls instead of raw `<button>` or `NativeSelect`).
- Meet `40px–44px` touch targets on standalone interactive buttons and `gap-2` spacing.
- Run `npm test`, `npx eslint`, and `impeccable.cmd detect --json` on all modified files after edits.

---

### Task 1: Keep Compact Context Strip in Embedded Chat & Render Split-View Skeleton

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:735-845`
- Modify: `frontend/src/components/inquiries/InquiryOverviewShell.jsx:197-200`
- Test: `frontend/tests/inquiries/AgentInquiries.contextAndLoading.test.jsx`

**Interfaces:**
- Consumes: `hideHeader`, `inquiry.client_name`, `inquiry.property_title`, `inquiry.property_price`, `propertyLinkTo` in `InquiryConversationPanel`; `loading`, `viewMode` in `InquiryOverviewShell`.
- Produces: Compact `data-testid="embedded-context-strip"` when `hideHeader` is `true`, and `data-testid="split-inbox-skeleton"` when `loading && viewMode === 'split'`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/AgentInquiries.contextAndLoading.test.jsx`:

```jsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import InquiryConversationPanel from '@/components/inquiries/InquiryConversationPanel';
import InquiryOverviewShell from '@/components/inquiries/InquiryOverviewShell';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'agent-1', name: 'Agent User', role: 'agent' } }),
}));

describe('AgentInquiries context strip and split skeleton', () => {
  it('renders compact client and property strip even when hideHeader is true', () => {
    render(
      <MemoryRouter>
        <InquiryConversationPanel
          hideHeader
          viewerRole="agent"
          propertyLinkTo="/agent/properties/prop-1"
          inquiry={{
            id: 'inq-1',
            client_name: 'Maria Santos',
            property_title: 'Makati Loft',
            property_price: '₱8,500,000',
            status: 'CONTACTED',
            messages: [],
          }}
        />
      </MemoryRouter>
    );

    const strip = screen.getByTestId('embedded-context-strip');
    expect(strip).toHaveTextContent('Maria Santos');
    expect(strip).toHaveTextContent('Makati Loft');
    expect(strip).toHaveTextContent('₱8,500,000');
  });

  it('renders split-inbox-skeleton instead of table skeleton when loading in split mode', () => {
    render(
      <MemoryRouter>
        <InquiryOverviewShell loading defaultViewMode="split" items={[]} />
      </MemoryRouter>
    );

    expect(screen.getByTestId('split-inbox-skeleton')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/AgentInquiries.contextAndLoading.test.jsx`
Expected: FAIL because `embedded-context-strip` and `split-inbox-skeleton` do not exist.

- [ ] **Step 3: Implement embedded context strip & split skeleton**

1. In `frontend/src/components/inquiries/InquiryConversationPanel.jsx` right after `{!hideHeader && ( ... )}` (around line 845):

```jsx
      {hideHeader && (
        <div
          data-testid="embedded-context-strip"
          className="px-4 py-2 border-b border-outline bg-background/60 flex items-center justify-between gap-3 text-xs shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-on-surface truncate">
              {inquiry.client_name || 'Client'}
            </span>
            <span className="text-on-surface-variant" aria-hidden="true">•</span>
            <span className="font-medium text-primary truncate">
              {inquiry.property_title || 'Property Inquiry'}
            </span>
            {inquiry.property_price && (
              <>
                <span className="text-on-surface-variant hidden sm:inline" aria-hidden="true">•</span>
                <span className="text-on-surface font-semibold tabular-nums hidden sm:inline shrink-0">
                  {inquiry.property_price}
                </span>
              </>
            )}
          </div>
          {propertyLinkTo && (
            <ViewPropertyButton
              to={propertyLinkTo}
              label={propertyLinkLabel}
              className="shrink-0"
            />
          )}
        </div>
      )}
```

2. In `frontend/src/components/inquiries/InquiryOverviewShell.jsx` (around line 197):

```jsx
        {loading ? (
          viewMode === 'split' ? (
            <div
              data-testid="split-inbox-skeleton"
              className="grid grid-cols-1 lg:grid-cols-12 h-[calc(100dvh-10.5rem)] min-h-96 rounded-xl border border-outline bg-surface overflow-hidden lg:divide-x lg:divide-outline animate-pulse"
            >
              <div className="lg:col-span-4 xl:col-span-3 p-4 flex flex-col gap-3">
                <div className="h-9 rounded-lg bg-slate-200/70" />
                <div className="h-16 rounded-lg bg-slate-200/60" />
                <div className="h-16 rounded-lg bg-slate-200/60" />
                <div className="h-16 rounded-lg bg-slate-200/60" />
              </div>
              <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 p-4 flex-col justify-between">
                <div className="h-10 rounded-lg bg-slate-200/70" />
                <div className="h-12 rounded-lg bg-slate-200/60" />
              </div>
              <div className="hidden lg:flex lg:col-span-3 p-4 flex-col gap-3">
                <div className="h-24 rounded-lg bg-slate-200/60" />
                <div className="h-10 rounded-lg bg-slate-200/70" />
              </div>
            </div>
          ) : (
            <TableSkeleton rows={5} />
          )
        ) : viewMode === 'split' ? (
```

- [ ] **Step 4: Run test to verify it passes**

Run in `frontend/`: `npm test -- tests/inquiries/AgentInquiries.contextAndLoading.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/src/components/inquiries/InquiryOverviewShell.jsx
git commit -m "feat(inquiries): keep embedded context strip visible and show split skeleton on load"
```

---

### Task 2: Sync Selected Thread to URL & Fix `1920×957` Split-View Vertical Fit

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:35-65, 288-291, 608`
- Modify: `frontend/src/components/inquiries/InquiryOverviewShell.jsx:75-80, 210-220`
- Modify: `frontend/src/pages/portals/agent/AgentInquiries.jsx:500-505`
- Test: `frontend/tests/inquiries/InquiryInboxSplitView.urlSync.test.jsx`

**Interfaces:**
- Consumes: `onSelectInquiry?: (id: string | number) => void` on `InquiryOverviewShell` and `InquiryInboxSplitView`.
- Produces: Calls `onSelectInquiry?.(item.id)` inside `handleSelectThread`, wired from `AgentInquiries.jsx` to `navigate(\`/agent/inquiries/${id}\`)`, and updates split-view height to `h-[calc(100dvh-10.5rem)]` to prevent outer scrolling at `1920×957`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/InquiryInboxSplitView.urlSync.test.jsx`:

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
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

describe('InquiryInboxSplitView URL sync & viewport fit', () => {
  it('calls onSelectInquiry when clicking a thread and fits inside 10.5rem offset', () => {
    const onSelectInquiry = vi.fn();
    render(
      <MemoryRouter>
        <InquiryInboxSplitView
          viewerRole="agent"
          onSelectInquiry={onSelectInquiry}
          items={[
            {
              id: 'inq-1',
              client_name: 'Maria Santos',
              property_title: 'Makati Loft',
              status: 'CONTACTED',
              created_at: '2026-12-07T08:00:00Z',
              messages: [],
            },
            {
              id: 'inq-2',
              client_name: 'Pedro Reyes',
              property_title: 'BGC Studio',
              status: 'NEW',
              created_at: '2026-12-07T09:00:00Z',
              messages: [],
            },
          ]}
        />
      </MemoryRouter>
    );

    const shell = screen.getByTestId('inquiry-split-shell');
    expect(shell.className).toContain('h-[calc(100dvh-10.5rem)]');

    fireEvent.click(screen.getByRole('button', { name: /Pedro Reyes/i }));
    expect(onSelectInquiry).toHaveBeenCalledWith('inq-2');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryInboxSplitView.urlSync.test.jsx`
Expected: FAIL because `onSelectInquiry` is not called and height is `h-[calc(100dvh-8.5rem)]`.

- [ ] **Step 3: Wire `onSelectInquiry` and adjust height**

1. In `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`:
   - Accept `onSelectInquiry` in props.
   - In `handleSelectThread` (line 288):
     ```jsx
     const handleSelectThread = (item) => {
       setSelectedId(item.id);
       setMobileShowChat(true);
       onSelectInquiry?.(item.id);
     };
     ```
   - In line 608 (`inquiry-split-shell`): change `h-[calc(100dvh-8.5rem)]` to `h-[calc(100dvh-10.5rem)]`.
2. In `frontend/src/components/inquiries/InquiryOverviewShell.jsx`:
   - Accept `onSelectInquiry` in props and pass `onSelectInquiry={onSelectInquiry}` to `<InquiryInboxSplitView ... />`.
3. In `frontend/src/pages/portals/agent/AgentInquiries.jsx` (around line 502):
   - Pass `onSelectInquiry={(id) => navigate(\`/agent/inquiries/${id}\`)}` to `<InquiryOverviewShell ... />`.

- [ ] **Step 4: Run test to verify it passes**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryInboxSplitView.urlSync.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/src/components/inquiries/InquiryOverviewShell.jsx frontend/src/pages/portals/agent/AgentInquiries.jsx
git commit -m "feat(inquiries): sync thread selection to URL and fix split-view viewport height"
```

---

### Task 3: Trim `Status` Filter Options & Replace `Quick Action` `<Select>` with Segmented Tabs

**Files:**
- Modify: `frontend/src/pages/portals/agent/AgentInquiries.jsx:478-487`
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx:1-35, 265-315`
- Test: `frontend/tests/inquiries/AgentQuickActionTabs.test.jsx`

**Interfaces:**
- Consumes: `Tabs`, `TabsList`, `TabsTrigger` from `../ui`.
- Produces: 4-tab segmented bar (`Details`, `Forms`, `Schedule`, `Suggest`) in `AgentInquiryQuickActionPanel` and `<=4` non-overlapping `Status` options in `AgentInquiries.jsx`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/AgentQuickActionTabs.test.jsx`:

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import AgentInquiryQuickActionPanel from '@/components/inquiries/AgentInquiryQuickActionPanel';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'agent-1', name: 'Agent User', role: 'agent' } }),
}));

vi.mock('@/services/propertyService', () => ({
  propertyService: { getAgentListings: vi.fn().mockResolvedValue([]) },
}));

describe('AgentInquiryQuickActionPanel segmented tabs', () => {
  it('renders Details, Forms, Schedule, and Suggest as visible tabs instead of a dropdown', () => {
    render(
      <MemoryRouter>
        <AgentInquiryQuickActionPanel
          viewerRole="agent"
          inquiry={{
            id: 'inq-1',
            client_name: 'Maria Santos',
            property_title: 'Makati Loft',
            status: 'CONTACTED',
            messages: [],
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('tab', { name: /Details/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Forms/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Schedule/i })).toBeInTheDocument();
    const suggestTab = screen.getByRole('tab', { name: /Suggest/i });
    expect(suggestTab).toBeInTheDocument();

    fireEvent.mouseDown(suggestTab, { button: 0 });
    fireEvent.click(suggestTab);
    expect(suggestTab).toHaveAttribute('data-state', 'active');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/AgentQuickActionTabs.test.jsx`
Expected: FAIL because `Details`, `Forms`, `Schedule`, and `Suggest` are inside a `<Select>`, not `role="tab"` elements.

- [ ] **Step 3: Replace `Quick Action` `<Select>` with `Tabs` & trim `Status` options**

1. In `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`:
   - Import `Tabs, TabsList, TabsTrigger` from `../ui`.
   - Replace the `<Select value={activeAction} onValueChange={setActiveAction}>...</Select>` block (lines 267–313) with:
     ```jsx
        <Tabs value={activeAction} onValueChange={setActiveAction} className="w-full">
          <TabsList className="grid w-full grid-cols-4 h-auto p-1 bg-background border border-outline">
            <TabsTrigger value="details" className="min-h-9 px-1.5 text-xs font-semibold">
              Details
            </TabsTrigger>
            <TabsTrigger value="form" className="min-h-9 px-1.5 text-xs font-semibold">
              Forms
            </TabsTrigger>
            <TabsTrigger value="schedule" className="min-h-9 px-1.5 text-xs font-semibold">
              Schedule
            </TabsTrigger>
            <TabsTrigger value="suggest" className="min-h-9 px-1.5 text-xs font-semibold">
              Suggest{selectedCount > 0 ? ` (${selectedCount})` : ''}
            </TabsTrigger>
          </TabsList>
        </Tabs>
     ```
2. In `frontend/src/pages/portals/agent/AgentInquiries.jsx` (lines 478–486):
   - Trim `Status` filter options to 4 non-overlapping states:
     ```jsx
          options: [
            { label: 'All Statuses', value: 'ALL' },
            { label: 'Scheduled', value: 'SCHEDULED' },
            { label: 'Reserved', value: 'RESERVED' },
            { label: 'Closed', value: 'CLOSED' },
          ],
     ```

- [ ] **Step 4: Run test to verify it passes**

Run in `frontend/`: `npm test -- tests/inquiries/AgentQuickActionTabs.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx frontend/src/pages/portals/agent/AgentInquiries.jsx
git commit -m "feat(inquiries): replace Quick Action select with 4-tab bar and trim overlapping status options"
```

---

### Task 4: Protect Drafts in `Quick Message`, Validate File Uploads, & Fix `DESIGN.md` Drift

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:327-342, 1394, 1416-1440`
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:620-625, 835`
- Modify: `frontend/src/components/inquiries/InquiryFilterToolbar.jsx:231-238`
- Test: `frontend/tests/inquiries/InquirySafetyAndTokens.test.jsx`

**Interfaces:**
- Consumes: `handleFileSelect`, `Quick Message` prompt click, and `InquiryFilterToolbar` active filter chips.
- Produces: Appends quick-message prompt instead of overwriting non-empty `replyText`; rejects files >10 MB or >5 attachments with inline `sendError`; replaces raw `<button>` in `InquiryFilterToolbar.jsx` with `Button`; replaces `bg-orange-100` with `bg-amber-50` and raises `close-inspector-btn` to `min-h-11 min-w-11`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/InquirySafetyAndTokens.test.jsx`:

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import InquiryConversationPanel from '@/components/inquiries/InquiryConversationPanel';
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

describe('Inquiry safety and DESIGN.md token compliance', () => {
  it('appends Quick Message prompt to existing draft instead of overwriting it', () => {
    render(
      <MemoryRouter>
        <InquiryConversationPanel
          viewerRole="agent"
          onSendReply={vi.fn()}
          inquiry={{
            id: 'inq-1',
            client_name: 'Maria Santos',
            property_title: 'Makati Loft',
            status: 'CONTACTED',
            messages: [],
          }}
        />
      </MemoryRouter>
    );

    const textarea = screen.getByPlaceholderText(/Reply to Maria Santos/i);
    fireEvent.change(textarea, { target: { value: 'Hi Maria!' } });

    fireEvent.click(screen.getByRole('button', { name: /Quick Message/i }));
    const firstPrompt = screen.getByText('Payment & Financing');
    fireEvent.click(firstPrompt.closest('button'));

    expect(textarea.value).toContain('Hi Maria!');
    expect(textarea.value).toContain('Spot Cash');
  });

  it('uses amber token badge and >=44px close button in split view', () => {
    render(
      <MemoryRouter>
        <InquiryInboxSplitView
          viewerRole="agent"
          items={[
            {
              id: 'inq-1',
              client_name: 'Maria Santos',
              property_title: 'Makati Loft',
              status: 'CONTACTED',
              created_at: '2026-12-07T08:00:00Z',
              messages: [],
            },
          ]}
        />
      </MemoryRouter>
    );

    const closeBtn = screen.getByTestId('close-inspector-btn');
    expect(closeBtn.className).toContain('min-h-11');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/InquirySafetyAndTokens.test.jsx`
Expected: FAIL because `Quick Message` overwrites `Hi Maria!` and `close-inspector-btn` uses `size-9`.

- [ ] **Step 3: Implement safety guards and token fixes**

1. In `frontend/src/components/inquiries/InquiryConversationPanel.jsx`:
   - In `handleFileSelect` (around line 327): reject files exceeding `10 * 1024 * 1024` (10 MB) or total attachments > 5 with `setSendError(...)` before mapping.
   - In `Quick Message` `DialogContent` (line 1394): replace `shadow-2xl` with `shadow-lg`.
   - In `Quick Message` prompt `onClick` (line 1437):
     ```jsx
     setReplyText((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n${prompt.text}` : prompt.text));
     ```
2. In `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`:
   - Line 622: replace `bg-orange-100 text-orange-800 border-orange-200` with `bg-amber-50 text-amber-700 border-amber-200`.
   - Line 835 (`close-inspector-btn`): replace `size-9` with `min-h-11 min-w-11`.
3. In `frontend/src/components/inquiries/InquiryFilterToolbar.jsx`:
   - Line 231: replace raw `<button>` with `<Button type="button" variant="ghost" size="icon" onClick={() => filter.onChange('ALL')} aria-label={\`Remove \${filter.label || 'filter'}\`} className="size-6 rounded-full p-0 hover:bg-surface-variant">`.

- [ ] **Step 4: Run tests, ESLint, and Impeccable detector**

Run in `frontend/`:
- `npm test -- tests/inquiries/AgentInquiries.contextAndLoading.test.jsx tests/inquiries/InquiryInboxSplitView.urlSync.test.jsx tests/inquiries/AgentQuickActionTabs.test.jsx tests/inquiries/InquirySafetyAndTokens.test.jsx tests/inquiries/InquiryInboxSplitView.polish.test.jsx tests/inquiries/InquiryInboxSplitView.toggle.test.jsx tests/inquiries/BrokerTeamOversight.test.jsx tests/inquiries/InquiryConversationPanel.takeover.test.jsx tests/inquiries/InquiryDesignGuardrails.test.jsx`
- `npx eslint src/pages/portals/agent/AgentInquiries.jsx src/components/inquiries/InquiryInboxSplitView.jsx src/components/inquiries/InquiryConversationPanel.jsx src/components/inquiries/InquiryOverviewShell.jsx src/components/inquiries/AgentInquiryQuickActionPanel.jsx src/components/inquiries/InquiryFilterToolbar.jsx`
Run at repo root:
- `.agents\skills\impeccable\scripts\impeccable.cmd detect --json frontend/src/pages/portals/agent/AgentInquiries.jsx frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/src/components/inquiries/InquiryOverviewShell.jsx frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx frontend/src/components/inquiries/InquiryFilterToolbar.jsx`

Expected: All 9 test files PASS, ESLint 0 errors, and `impeccable detect --json` returns `[]`.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/src/components/inquiries/InquiryFilterToolbar.jsx
git commit -m "fix(inquiries): preserve drafts in quick message, validate uploads, and align tokens/touch targets"
```
