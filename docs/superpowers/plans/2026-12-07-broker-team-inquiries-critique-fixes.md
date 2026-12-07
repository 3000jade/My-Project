# Broker Team Inquiries Critique Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve the P1 and P2 UX, hierarchy, and layout issues identified in the `/impeccable critique` of `/broker/inquiries/team` (`21/40` -> target `32+/40`).

**Architecture:** Keep the existing 3-pane split-view inbox architecture (`InquiryOverviewShell` -> `InquiryInboxSplitView` -> `InquiryConversationPanel` + `AgentInquiryQuickActionPanel`), while surfacing broker-specific supervision cues (visible queue tabs, assigned agent names, takeover confirmation dialog), restoring the panel collapse/open toggle, fixing the `1920×957` vertical overflow, and aligning CTA hierarchy and touch targets with `DESIGN.md`.

**Tech Stack:** React 19, Vite 8, Tailwind CSS v4, shadcn/ui (`AlertDialog`, `Tabs`, `Button`, `Select`), Vitest + `@testing-library/react` (`jsdom`).

**Spec:** `.impeccable/critique/2026-12-07T08-19-18Z__pages-portals-broker-brokerinquiries-jsx-92f19071.md`

## Global Constraints

- Strictly adhere to `DESIGN.md` tokens, spacing, and radii (`16px` / `40px–44px` touch targets, `gap-2` spacing, at most one solid primary CTA per view).
- Reuse `shadcn/ui` components from `@/components/ui/` (`AlertDialog`, `Tabs`, `Button`, `Select`).
- Set explicit `type="button"` on all non-submit buttons and `aria-label` on icon-only buttons.
- Run `npm run lint` and `npm test` inside `frontend/` after edits and resolve all `design-guardrails/*` warnings.

---

### Task 1: Restore Right-Panel Toggle in Split View & Mobile Bar

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:754-805`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:642-669`
- Test: `frontend/tests/inquiries/InquiryInboxSplitView.toggle.test.jsx`

**Interfaces:**
- Consumes: `inspectorOpen: boolean`, `onToggleInspector: () => void`, `hideHeader: boolean` in `InquiryConversationPanel`.
- Produces: Accessible toggle button (`data-testid="toggle-inspector-btn"`) visible in `InquiryConversationPanel` banner when `hideHeader` is `true`, plus a close button (`data-testid="close-inspector-btn"`) in Pane 3's header and a mobile `Details` button in Pane 2's mobile bar.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/InquiryInboxSplitView.toggle.test.jsx`:

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import InquiryInboxSplitView from '@/components/inquiries/InquiryInboxSplitView';

vi.mock('@/services/inquiryService', () => ({
  default: { getClientTimeline: vi.fn().mockResolvedValue({ data: [] }) },
}));

vi.mock('@/components/inquiries/AgentInquiryQuickActionPanel', () => ({
  default: () => <div data-testid="mock-quick-actions">Quick Actions Body</div>,
}));

const sampleItems = [
  {
    id: 'inq-1',
    client_name: 'Maria Santos',
    agent_name: 'Juan Dela Cruz',
    property_title: 'Makati Loft',
    status: 'ASSIGNED',
    session_status: 'ongoing',
    created_at: '2026-12-07T08:00:00Z',
    messages: [],
  },
];

describe('InquiryInboxSplitView inspector toggle', () => {
  it('allows collapsing and reopening Pane 3 on desktop', () => {
    render(
      <MemoryRouter>
        <InquiryInboxSplitView items={sampleItems} viewerRole="broker" />
      </MemoryRouter>
    );

    expect(screen.getByTestId('mock-quick-actions')).toBeInTheDocument();

    const closeBtn = screen.getByTestId('close-inspector-btn');
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId('mock-quick-actions')).not.toBeInTheDocument();

    const reopenBtn = screen.getByTestId('toggle-inspector-btn');
    fireEvent.click(reopenBtn);
    expect(screen.getByTestId('mock-quick-actions')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryInboxSplitView.toggle.test.jsx`
Expected: FAIL because `close-inspector-btn` and `toggle-inspector-btn` do not exist when `hideHeader` is `true`.

- [ ] **Step 3: Add toggle buttons in `InquiryConversationPanel.jsx` and `InquiryInboxSplitView.jsx`**

In `frontend/src/components/inquiries/InquiryConversationPanel.jsx` inside the `session-connection-banner` right-hand controls (around line 667, before closing `</div>` of the banner):

```jsx
          {hideHeader && onToggleInspector && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleInspector}
              data-testid="toggle-inspector-btn"
              aria-label={inspectorOpen ? 'Hide inquiry details' : 'Show inquiry details'}
              className="hidden lg:inline-flex min-h-10 px-2.5 gap-1.5 shrink-0"
            >
              {inspectorOpen ? (
                <PanelRightClose className="size-4" aria-hidden="true" />
              ) : (
                <PanelRightOpen className="size-4" aria-hidden="true" />
              )}
              <span className="hidden xl:inline">{inspectorOpen ? 'Hide Info' : 'Details'}</span>
            </Button>
          )}
```

In `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`:
1. In the Mobile Back-to-List Bar (lines 755–766), add a `Details` button:

```jsx
          <div className="flex lg:hidden items-center justify-between gap-2 mb-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMobileShowChat(false)}
              className="min-h-11 px-3"
            >
              <ArrowLeft data-icon="inline-start" />
              <span>All Conversations</span>
            </Button>
            {selectedInquiry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleToggleInspector}
                className="min-h-11 px-3 gap-1.5"
              >
                <PanelRightOpen className="size-4" aria-hidden="true" />
                <span>Details</span>
              </Button>
            )}
          </div>
```

(Import `PanelRightOpen, X` from `lucide-react` at the top of `InquiryInboxSplitView.jsx`.)

2. In Pane 3 header (lines 799–805), add `close-inspector-btn`:

```jsx
            <div className="px-4 py-3 border-b border-outline bg-background/70 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface">
                {viewerRole === 'agent' || viewerRole === 'broker'
                  ? 'Quick Actions'
                  : 'Transaction Status'}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setInspectorOpen(false)}
                data-testid="close-inspector-btn"
                aria-label="Close details panel"
                className="size-9 text-on-surface-variant hover:text-on-surface"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
```

- [ ] **Step 4: Run test to verify it passes**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryInboxSplitView.toggle.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/tests/inquiries/InquiryInboxSplitView.toggle.test.jsx
git commit -m "fix(inquiries): restore inspector collapse and mobile drawer toggles in split view"
```

---

### Task 2: Surface Queue Tabs Inline & Show Assigned Agent Name on Broker Thread Cards

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryOverviewShell.jsx:82-109, 185-195`
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:709-717`
- Test: `frontend/tests/inquiries/BrokerTeamOversight.test.jsx`

**Interfaces:**
- Consumes: `queueTabs`, `activeTab`, `onTabChange`, `tabsTestId` in `InquiryOverviewShell`; `item.agent_name` and `viewerRole` in `InquiryInboxSplitView`.
- Produces: Visible queue tab buttons (`role="tab"`) rendered above the split/table view instead of buried in `mergedFilters`, and `Agent: <name>` metadata on thread cards when `viewerRole === 'broker'`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/BrokerTeamOversight.test.jsx`:

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import InquiryOverviewShell from '@/components/inquiries/InquiryOverviewShell';

vi.mock('@/services/inquiryService', () => ({
  default: { getClientTimeline: vi.fn().mockResolvedValue({ data: [] }) },
}));

vi.mock('@/components/inquiries/AgentInquiryQuickActionPanel', () => ({
  default: () => <div>Quick Actions</div>,
}));

describe('Broker team oversight visibility', () => {
  it('renders queue tabs inline and shows assigned agent name on broker thread cards', () => {
    const onTabChange = vi.fn();
    render(
      <MemoryRouter>
        <InquiryOverviewShell
          title="Team Inquiries"
          defaultViewMode="split"
          viewerRole="broker"
          queueTabs={[
            { value: 'ALL', label: 'All (2)' },
            { value: 'OVERDUE', label: 'Overdue SLA (1)' },
          ]}
          activeTab="ALL"
          onTabChange={onTabChange}
          items={[
            {
              id: 'inq-1',
              client_name: 'Maria Santos',
              agent_name: 'Juan Dela Cruz',
              property_title: 'Makati Loft',
              status: 'ASSIGNED',
              created_at: '2026-12-07T08:00:00Z',
              messages: [],
            },
          ]}
        />
      </MemoryRouter>
    );

    const overdueTab = screen.getByRole('tab', { name: 'Overdue SLA (1)' });
    expect(overdueTab).toBeInTheDocument();
    fireEvent.click(overdueTab);
    expect(onTabChange).toHaveBeenCalledWith('OVERDUE');

    expect(screen.getByText(/Agent:\s*Juan Dela Cruz/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/BrokerTeamOversight.test.jsx`
Expected: FAIL because `Overdue SLA (1)` is inside the closed `Filters` popover and `Agent: Juan Dela Cruz` is not rendered on the thread card.

- [ ] **Step 3: Render `queueTabs` inline in `InquiryOverviewShell.jsx` and `agent_name` in `InquiryInboxSplitView.jsx`**

In `frontend/src/components/inquiries/InquiryOverviewShell.jsx`:
1. Remove the `queueTabs` block from `mergedFilters` (lines 82–95) so `mergedFilters = filters`.
2. Import `Tabs, TabsList, TabsTrigger` from `../ui`.
3. Render the inline tab strip right above `viewMode === 'table' && filterToolbarEl` (around line 185):

```jsx
      <div className="flex flex-col gap-4">
        {queueTabs.length > 0 && onTabChange && (
          <Tabs
            value={activeTab ?? queueTabs[0]?.value ?? 'ALL'}
            onValueChange={onTabChange}
            data-testid={tabsTestId}
          >
            <TabsList className="w-full sm:w-auto flex-wrap h-auto p-1 bg-background border border-outline">
              {queueTabs.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="min-h-9 px-3 text-xs font-semibold"
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
        {viewMode === 'table' && filterToolbarEl}
```

In `frontend/src/components/inquiries/InquiryInboxSplitView.jsx` (around line 709–717):

```jsx
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-primary truncate">{displaySub}</p>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold shrink-0 ${lifecycleBadge.pillClass}`}
                      >
                        <span className={`size-1.5 rounded-full ${lifecycleBadge.dotClass}`} />
                        {lifecycleBadge.label}
                      </span>
                    </div>
                    {viewerRole === 'broker' && item.agent_name && (
                      <p className="text-xs text-on-surface-variant truncate">
                        Agent: <span className="font-medium text-on-surface">{item.agent_name}</span>
                      </p>
                    )}
```

- [ ] **Step 4: Run test to verify it passes**

Run in `frontend/`: `npm test -- tests/inquiries/BrokerTeamOversight.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/InquiryOverviewShell.jsx frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/tests/inquiries/BrokerTeamOversight.test.jsx
git commit -m "feat(inquiries): surface queue tabs inline and show agent name on broker thread cards"
```

---

### Task 3: Confirm Before Broker Takes Over an Agent's Waiting Team Thread

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:360-378, 642-667`
- Test: `frontend/tests/inquiries/InquiryConversationPanel.takeover.test.jsx`

**Interfaces:**
- Consumes: `viewerRole`, `inquiry.agent_name`, `isWaitingForConnect`, `onConnectSession`, `onSendReply`.
- Produces: `AlertDialog` confirmation when `viewerRole === 'broker' && Boolean(inquiry?.agent_name) && isWaitingForConnect` before executing `onConnectSession(inquiry.id)` (both from the **Take Over & Connect** button and from submitting a reply while waiting).

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/InquiryConversationPanel.takeover.test.jsx`:

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import InquiryConversationPanel from '@/components/inquiries/InquiryConversationPanel';

describe('InquiryConversationPanel broker takeover confirmation', () => {
  it('requires confirmation before taking over an agent-assigned waiting thread', () => {
    const onConnectSession = vi.fn().mockResolvedValue({});
    render(
      <MemoryRouter>
        <InquiryConversationPanel
          viewerRole="broker"
          onConnectSession={onConnectSession}
          inquiry={{
            id: 'inq-9',
            client_name: 'Maria Santos',
            agent_name: 'Juan Dela Cruz',
            property_title: 'Makati Loft',
            status: 'ASSIGNED',
            session_status: 'waiting',
            messages: [],
          }}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByTestId('connect-session-btn'));
    expect(onConnectSession).not.toHaveBeenCalled();
    expect(screen.getByText(/Take over thread from Juan Dela Cruz\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirm Take Over/i }));
    expect(onConnectSession).toHaveBeenCalledWith('inq-9');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryConversationPanel.takeover.test.jsx`
Expected: FAIL because clicking `connect-session-btn` calls `onConnectSession('inq-9')` immediately without opening a dialog.

- [ ] **Step 3: Add `AlertDialog` confirmation in `InquiryConversationPanel.jsx`**

In `frontend/src/components/inquiries/InquiryConversationPanel.jsx`:
1. Import `AlertDialog`, `AlertDialogAction`, `AlertDialogCancel`, `AlertDialogContent`, `AlertDialogDescription`, `AlertDialogFooter`, `AlertDialogHeader`, `AlertDialogTitle` from `../ui/alert-dialog`.
2. Add state `const [pendingTakeoverAction, setPendingTakeoverAction] = useState(null);` (`null` | `'connect'` | `{ type: 'reply', text: string, attachments: Array }`).
3. Define `const requiresTakeoverConfirm = viewerRole === 'broker' && Boolean(inquiry?.agent_name) && isWaitingForConnect;`.
4. In `handleSubmit` (line 361): if `requiresTakeoverConfirm`, set `setPendingTakeoverAction({ type: 'reply', text: fallbackText, attachments: attachmentsToSend })` and `return;` instead of calling `onConnectSession` immediately. Extract `executeSendReply(fallbackText, attachmentsToSend)` so the confirm handler can run it cleanly.
5. On `connect-session-btn` `onClick` (line 653): if `requiresTakeoverConfirm`, call `setPendingTakeoverAction('connect')`; otherwise call `onConnectSession(inquiry.id)`.
6. Render the `<AlertDialog open={Boolean(pendingTakeoverAction)} onOpenChange={(open) => !open && setPendingTakeoverAction(null)}>` with title `Take over thread from {inquiry?.agent_name}?`, description explaining that the thread is currently assigned to `{inquiry?.agent_name}`, a `Cancel` button, and a `Confirm Take Over` button that executes the pending action.

- [ ] **Step 4: Run test to verify it passes**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryConversationPanel.takeover.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/tests/inquiries/InquiryConversationPanel.takeover.test.jsx
git commit -m "feat(inquiries): require confirmation before broker takes over an agent thread"
```

---

### Task 4: Fix Split-View Viewport Overflow & Hide Redundant Header Search on Inbox Routes

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:605`
- Modify: `frontend/src/components/dashboard/DashboardHeader.jsx:336-363`
- Test: `frontend/tests/dashboard/DashboardHeader.inboxSearch.test.jsx`

**Interfaces:**
- Consumes: `location.pathname` in `DashboardHeader.jsx`.
- Produces: Split-view container height `h-[calc(100dvh-8.5rem)]` that fits inside `1920×957` without outer page scroll, and hides the non-functional header search bar on `/inquiries` routes where local `/` search is present.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/dashboard/DashboardHeader.inboxSearch.test.jsx`:

```jsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import DashboardHeader from '@/components/dashboard/DashboardHeader';

vi.mock('@/components/ui/sidebar', () => ({
  SidebarTrigger: () => <button type="button">Menu</button>,
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { name: 'Broker User', role: 'broker' }, logout: vi.fn() }),
}));

describe('DashboardHeader search visibility', () => {
  it('hides the global search input on inbox routes', () => {
    render(
      <MemoryRouter initialEntries={['/broker/inquiries/team']}>
        <DashboardHeader />
      </MemoryRouter>
    );

    expect(
      screen.queryByPlaceholderText(/Search properties, clients, or inquiries/i)
    ).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/dashboard/DashboardHeader.inboxSearch.test.jsx`
Expected: FAIL because the global search input is rendered on `/broker/inquiries/team`.

- [ ] **Step 3: Update `DashboardHeader.jsx` and `InquiryInboxSplitView.jsx`**

In `frontend/src/components/dashboard/DashboardHeader.jsx` (around line 336):
Wrap the global search `<div>` with `{!location.pathname.includes('/inquiries') && ( ... )}` (using `useLocation()` already imported/used in `DashboardHeader.jsx`).

In `frontend/src/components/inquiries/InquiryInboxSplitView.jsx` line 605:
Change `h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-7rem)]` to `h-[calc(100dvh-8.5rem)] lg:h-[calc(100dvh-8.5rem)]` (accounting for the `4rem` header + `4rem` `lg:p-8` main padding + inline queue tabs).

- [ ] **Step 4: Run test to verify it passes**

Run in `frontend/`: `npm test -- tests/dashboard/DashboardHeader.inboxSearch.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/dashboard/DashboardHeader.jsx frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/tests/dashboard/DashboardHeader.inboxSearch.test.jsx
git commit -m "fix(inquiries): prevent split-view outer scroll and hide redundant header search on inbox routes"
```

---

### Task 5: Align CTA Hierarchy & Touch Targets with `DESIGN.md`

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx:272-280`
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:590, 605, 655`
- Test: `frontend/tests/inquiries/InquiryDesignGuardrails.test.jsx`

**Interfaces:**
- Consumes: `AgentInquiryQuickActionPanel` `SelectTrigger` and `InquiryConversationPanel` banner action buttons (`invite-broker-btn`, `join-broker-btn`, `connect-session-btn`).
- Produces: Outline styling on `Quick Action` `<SelectTrigger>` (preserving `Send` as the single solid primary CTA) and `min-h-11 sm:min-h-10` touch targets on banner buttons.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/InquiryDesignGuardrails.test.jsx`:

```jsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import InquiryConversationPanel from '@/components/inquiries/InquiryConversationPanel';

describe('Inquiry DESIGN.md button & CTA guardrails', () => {
  it('uses >=40px/44px touch target classes on banner action buttons', () => {
    render(
      <MemoryRouter>
        <InquiryConversationPanel
          viewerRole="broker"
          onConnectSession={vi.fn()}
          inquiry={{
            id: 'inq-10',
            client_name: 'Maria Santos',
            agent_name: 'Juan Dela Cruz',
            property_title: 'Makati Loft',
            status: 'ASSIGNED',
            session_status: 'waiting',
            messages: [],
          }}
        />
      </MemoryRouter>
    );

    const btn = screen.getByTestId('connect-session-btn');
    expect(btn.className).toContain('min-h-11');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryDesignGuardrails.test.jsx`
Expected: FAIL because `connect-session-btn` currently uses `h-8`.

- [ ] **Step 3: Update `AgentInquiryQuickActionPanel.jsx` and `InquiryConversationPanel.jsx`**

In `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx` (lines 272–278):

```jsx
            <SelectTrigger
              aria-label="Select quick action"
              className="min-h-10 w-full bg-surface text-on-surface border-outline hover:border-primary/50 text-sm font-medium"
            >
              <span className="flex items-center gap-2 min-w-0">
                <ActiveActionIcon className="size-4 text-primary shrink-0" />
                <SelectValue />
              </span>
            </SelectTrigger>
```

In `frontend/src/components/inquiries/InquiryConversationPanel.jsx`:
- Line 590 (`invite-broker-btn`): replace `h-8` with `min-h-11 sm:min-h-10`.
- Line 605 (`join-broker-btn`): replace `h-8` with `min-h-11 sm:min-h-10`.
- Line 655 (`connect-session-btn`): replace `h-8` with `min-h-11 sm:min-h-10`.

- [ ] **Step 4: Run tests and ESLint verification**

Run in `frontend/`:
- `npm test`
- `npm run lint`

Expected: All Vitest tests PASS and `npm run lint` reports 0 errors and 0 `design-guardrails/*` warnings on edited files.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/tests/inquiries/InquiryDesignGuardrails.test.jsx
git commit -m "style(inquiries): align Quick Action dropdown and banner touch targets with DESIGN.md"
```
