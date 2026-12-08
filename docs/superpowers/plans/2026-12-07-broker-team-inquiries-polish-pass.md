# Broker Team Inquiries Polish Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Polish `/broker/inquiries/team` (queue `tablist`, `SidebarContent`, and `InquiryInboxSplitView` 3-pane grid) by removing cards-inside-cards, filler labels, and spacing drift against `DESIGN.md`.

**Architecture:** Replace the 3 separate floating cards and heavy bordered thread cards in `InquiryInboxSplitView` with one unified `rounded-xl border border-outline bg-surface` shell divided by `1px` hairlines and flat divider-separated thread rows; restyle `InquiryOverviewShell`'s queue `TabsList` as an underline strip; and align `DashboardLayout` / `DashboardSidebar` to `16rem` (`256px`) width and tighter vertical rhythm.

**Tech Stack:** React 19, Tailwind CSS v4, shadcn/ui (`Tabs`, `Button`, `Sidebar`), Vitest + `@testing-library/react`.

**Spec:** User `/impeccable` + `/grill-me` decisions on `/broker/inquiries/team` (`1920×957`) and `DESIGN.md` Section 4.2 & 5.

## Global Constraints

- Strictly adhere to `DESIGN.md` tokens, `16rem` (`256px`) sidebar width, `40px–44px` touch targets, and `gap-2` spacing.
- Eliminate nested cards (`border-r-2 border-b-2 shadow-sm` inside `<Card>`) and resolve the `impeccable detect` `border-accent-on-rounded` warning.
- Run `npm test` and `npx eslint` in `frontend/` and `impeccable.cmd detect --json` on all modified files after edits.

---

### Task 1: Unify `InquiryInboxSplitView` into a Single 3-Pane Shell with Flat Thread Rows

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryConversationPanel.jsx:230-241, 415-417, 1410-1435`
- Modify: `frontend/src/components/inquiries/InquiryInboxSplitView.jsx:605-747, 768-811`
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx:200-265`
- Test: `frontend/tests/inquiries/InquiryInboxSplitView.polish.test.jsx`

**Interfaces:**
- Consumes: optional `embedded?: boolean` prop on `InquiryConversationPanel` (defaults to `false`).
- Produces: Unified `rounded-xl border border-outline bg-surface overflow-hidden lg:divide-x lg:divide-outline` 3-pane workspace with flat `divide-y` thread rows (no `border-r-2 border-b-2` card chrome) and flat inspector summary section.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/inquiries/InquiryInboxSplitView.polish.test.jsx`:

```jsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import InquiryInboxSplitView from '@/components/inquiries/InquiryInboxSplitView';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'broker-1', name: 'Broker User', role: 'broker' } }),
}));

vi.mock('@/services/inquiryService', () => ({
  inquiryService: { getTimeline: vi.fn().mockResolvedValue({ data: { timeline: [] } }) },
}));

vi.mock('@/components/inquiries/AgentInquiryQuickActionPanel', () => ({
  default: () => <div>Quick Actions Body</div>,
}));

describe('InquiryInboxSplitView unified shell polish', () => {
  it('renders a unified 3-pane shell and flat thread rows without heavy 3D card borders', () => {
    render(
      <MemoryRouter>
        <InquiryInboxSplitView
          viewerRole="broker"
          items={[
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
          ]}
        />
      </MemoryRouter>
    );

    const shell = screen.getByTestId('inquiry-split-shell');
    expect(shell.className).toContain('divide-outline');
    expect(shell.className).toContain('border-outline');

    const threadBtn = screen.getByRole('button', { name: /Maria Santos/i });
    expect(threadBtn.className).not.toContain('border-b-2');
    expect(threadBtn.className).not.toContain('border-r-2');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryInboxSplitView.polish.test.jsx`
Expected: FAIL because `inquiry-split-shell` does not exist and thread rows still have `border-b-2` / `border-r-2`.

- [ ] **Step 3: Implement unified shell and flat rows**

1. In `frontend/src/components/inquiries/InquiryConversationPanel.jsx`:
   - Add `embedded = false` to component props.
   - Replace outer `<Card className="bg-surface border border-outline shadow-xs flex flex-col overflow-hidden h-full">` with:
     ```jsx
     const OuterContainer = embedded ? 'div' : Card;
     const outerClassName = embedded
       ? 'bg-surface flex flex-col overflow-hidden h-full'
       : 'bg-surface border border-outline shadow-xs flex flex-col overflow-hidden h-full';
     ```
     and render `<OuterContainer className={outerClassName}>...</OuterContainer>`.
2. In `frontend/src/components/inquiries/InquiryInboxSplitView.jsx`:
   - Change the grid wrapper (line 607) to:
     ```jsx
     <div
       data-testid="inquiry-split-shell"
       className="grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch min-w-0 h-[calc(100dvh-8.5rem)] min-h-96 rounded-xl border border-outline bg-surface shadow-xs overflow-hidden lg:divide-x lg:divide-outline"
     >
     ```
   - Replace Pane 1 `<Card ...>` with `<div className={\`lg:col-span-4 xl:col-span-3 flex flex-col overflow-hidden min-w-0 h-full \${mobileShowChat ? 'hidden lg:flex' : 'flex'}\`}>` and change its scroll container `<CardContent>` to `<div data-lenis-prevent="true" className="flex flex-col divide-y divide-outline/60 bg-surface flex-1 min-h-0 overflow-y-auto custom-scrollbar">`.
   - Flatten each thread `<Button>` (line 678): remove `rounded-xl border border-r-2 border-b-2 shadow-sm hover:shadow-md` and use clean flat row styling (`w-full shrink-0 h-auto text-left px-4 py-3 rounded-none normal-case tracking-normal font-normal whitespace-normal transition-colors min-h-11 flex items-start justify-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30`) with `bg-teal-50/70` for selected, `bg-amber-50/35 hover:bg-amber-50/60` for waiting, and `bg-surface hover:bg-background/70` for default.
   - Pass `embedded` to `<InquiryConversationPanel ... embedded />` in Pane 2.
   - Replace Pane 3 `<Card ...>` with `<div className="hidden lg:flex lg:col-span-3 bg-surface flex-col overflow-hidden min-w-0 h-full">` and `<CardContent>` with `<div className="p-4 flex-1 min-h-0 flex flex-col overflow-y-auto custom-scrollbar">`.
3. In `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx` (around line 200):
   - Replace the inner card box (`rounded-lg border border-outline bg-background p-3`) around the client summary with a flat border-bottom section (`pb-3 border-b border-outline flex flex-col gap-2`).

- [ ] **Step 4: Run test to verify it passes**

Run in `frontend/`: `npm test -- tests/inquiries/InquiryInboxSplitView.polish.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx
git commit -m "refactor(inquiries): unify split view into 3-pane hairline shell with flat thread rows"
```

---

### Task 2: Restyle Queue `tablist` as an Integrated Underline Strip

**Files:**
- Modify: `frontend/src/components/inquiries/InquiryOverviewShell.jsx:176-195`
- Test: `frontend/tests/inquiries/BrokerTeamOversight.test.jsx`

**Interfaces:**
- Consumes: `queueTabs`, `activeTab`, `onTabChange`, `tabsTestId` in `InquiryOverviewShell`.
- Produces: Clean bottom-bordered underline `TabsList` (`border-b border-outline bg-transparent rounded-none`) with `border-b-2` active indicator, flush above the split/table workspace.

- [ ] **Step 1: Write the failing assertion**

Add to `frontend/tests/inquiries/BrokerTeamOversight.test.jsx`:

```jsx
    const tablist = screen.getByRole('tablist');
    expect(tablist.className).toContain('border-b');
    expect(tablist.className).toContain('bg-transparent');
    expect(tablist.className).toContain('rounded-none');
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/inquiries/BrokerTeamOversight.test.jsx`
Expected: FAIL because `TabsList` currently uses `bg-background border border-outline` (a boxed pill strip).

- [ ] **Step 3: Update `TabsList` and `TabsTrigger` in `InquiryOverviewShell.jsx`**

In `frontend/src/components/inquiries/InquiryOverviewShell.jsx` lines 182–193:

```jsx
            <TabsList className="w-full justify-start flex-wrap h-auto p-0 gap-4 bg-transparent border-b border-outline rounded-none">
              {queueTabs.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="min-h-10 px-1 pb-2.5 pt-1 text-xs font-semibold rounded-none bg-transparent shadow-none border-b-2 border-transparent text-on-surface-variant hover:text-on-surface data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-primary data-[state=active]:text-primary"
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
```

- [ ] **Step 4: Run test to verify it passes**

Run in `frontend/`: `npm test -- tests/inquiries/BrokerTeamOversight.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/inquiries/InquiryOverviewShell.jsx
git commit -m "style(inquiries): restyle queue tablist as an integrated underline strip"
```

---

### Task 3: Align `DashboardLayout` & `DashboardSidebar` to `DESIGN.md` (`16rem` Width & Tighter Rhythm)

**Files:**
- Modify: `frontend/src/components/dashboard/DashboardLayout.jsx:179`
- Modify: `frontend/src/components/dashboard/DashboardSidebar.jsx:288-298`
- Test: `frontend/tests/dashboard/DashboardSidebar.polish.test.jsx`

**Interfaces:**
- Consumes: `SidebarProvider` style in `DashboardLayout.jsx` and `sections` in `DashboardSidebar.jsx`.
- Produces: `--sidebar-width: 16rem` (`256px` per `DESIGN.md` 4.2), tighter `SidebarContent` (`px-3 py-3 gap-4`) and `SidebarMenu` (`gap-1`), and hides redundant `SidebarGroupLabel` when a section has only 1 item (e.g. `Overview`).

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/dashboard/DashboardSidebar.polish.test.jsx`:

```jsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import DashboardSidebar from '@/components/dashboard/DashboardSidebar';
import { SidebarProvider } from '@/components/ui/sidebar';

vi.mock('@/services/inquiryService', () => ({
  inquiryService: { getInquiries: vi.fn().mockResolvedValue([]) },
}));

vi.mock('@/services/clientUserService', () => ({
  clientUserService: { getClientInquiries: vi.fn().mockResolvedValue([]) },
}));

describe('DashboardSidebar polish', () => {
  it('omits single-item filler group labels like Overview for broker role', () => {
    render(
      <MemoryRouter initialEntries={['/broker/inquiries/team']}>
        <SidebarProvider>
          <DashboardSidebar role="broker" />
        </SidebarProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Overview')).not.toBeInTheDocument();
    expect(screen.getByText('Management')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run in `frontend/`: `npm test -- tests/dashboard/DashboardSidebar.polish.test.jsx`
Expected: FAIL because `Overview` is currently rendered as a `SidebarGroupLabel`.

- [ ] **Step 3: Update `DashboardLayout.jsx` and `DashboardSidebar.jsx`**

In `frontend/src/components/dashboard/DashboardLayout.jsx` line 179:
Change `'--sidebar-width': '18rem'` to `'--sidebar-width': '16rem'`.

In `frontend/src/components/dashboard/DashboardSidebar.jsx` lines 288–298:

```jsx
      <SidebarContent
        className="px-3 py-3 gap-4 group-data-[collapsible=icon]:px-2 custom-scrollbar"
        data-lenis-prevent="true"
      >
        {sections.map((section) => (
          <SidebarGroup key={section.title} className="p-0">
            {section.title && section.items.length > 1 && (
              <SidebarGroupLabel className="text-xs font-semibold text-tertiary-container/80 uppercase tracking-wider px-2">
                {section.title}
              </SidebarGroupLabel>
            )}
            <SidebarMenu className="gap-1">
```

- [ ] **Step 4: Run all tests, ESLint, and Impeccable detector**

Run in `frontend/`:
- `npm test -- tests/inquiries/InquiryInboxSplitView.polish.test.jsx tests/inquiries/InquiryInboxSplitView.toggle.test.jsx tests/inquiries/BrokerTeamOversight.test.jsx tests/inquiries/InquiryConversationPanel.takeover.test.jsx tests/inquiries/InquiryDesignGuardrails.test.jsx tests/dashboard/DashboardHeader.inboxSearch.test.jsx tests/dashboard/DashboardSidebar.polish.test.jsx`
- `npx eslint src/components/inquiries/InquiryInboxSplitView.jsx src/components/inquiries/InquiryConversationPanel.jsx src/components/inquiries/InquiryOverviewShell.jsx src/components/inquiries/AgentInquiryQuickActionPanel.jsx src/components/dashboard/DashboardSidebar.jsx src/components/dashboard/DashboardLayout.jsx`
Run at repo root:
- `.agents\skills\impeccable\scripts\impeccable.cmd detect --json frontend/src/components/inquiries/InquiryOverviewShell.jsx frontend/src/components/inquiries/InquiryInboxSplitView.jsx frontend/src/components/inquiries/InquiryConversationPanel.jsx frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx frontend/src/components/dashboard/DashboardSidebar.jsx frontend/src/components/dashboard/DashboardLayout.jsx`

Expected: All 7 test files PASS, ESLint 0 errors, and `impeccable detect --json` returns `[]` (0 findings, `border-accent-on-rounded` resolved).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/dashboard/DashboardLayout.jsx frontend/src/components/dashboard/DashboardSidebar.jsx
git commit -m "style(sidebar): align width to DESIGN.md 16rem, tighten rhythm, and remove single-item filler label"
```
