---
target: /broker/inquiries/team
total_score: 21
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
target_identity: "file:C:\\Users\\Win11x64\\Desktop\\My code space\\CP_kerby\\frontend\\src\\pages\\portals\\broker\\BrokerInquiries.jsx"
target_fingerprint: "sha256:5375af3cd158027632ec94142cdc5edf0829ccd5586ec73fe7ad0a09d5790f7a"
target_path: "C:\\Users\\Win11x64\\Desktop\\My code space\\CP_kerby\\frontend\\src\\pages\\portals\\broker\\BrokerInquiries.jsx"
timestamp: 2026-12-07T08-19-18Z
slug: pages-portals-broker-brokerinquiries-jsx-92f19071
---
## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3/4 | Good typing/online/Seen signals, but `scope="team"` hides SLA wait timers on thread rows (`InquiryInboxSplitView.jsx:178` limits the 1s tick to agents). |
| 2 | Match Between System and Real World | 2/4 | `InquiryConversationPanel.jsx:545` tells a supervising broker "Client is waiting for you to connect", and `StatusBadge.jsx:63` shows raw uppercase database words (`NEW`, `ASSIGNED`). |
| 3 | User Control and Freedom | 1/4 | `InquiryInboxSplitView.jsx:785` hides the panel header, removing the button to collapse/open the right-hand Quick Actions panel; replying to a waiting thread auto-connects without asking. |
| 4 | Consistency and Standards | 2/4 | Sidebar width (`18rem`) differs from `DESIGN.md` (`16rem`), `Quick Action` dropdown uses a solid primary button style, and `join-broker-btn` / `connect-session-btn` are `32px` (`h-8`) instead of `40px–44px`. |
| 5 | Error Prevention | 2/4 | Clicking "Take Over & Connect" or typing a reply on a waiting team thread immediately takes over the client session with no confirmation dialog. |
| 6 | Recognition Rather Than Recall | 2/4 | Important queue tabs (`All`, `Active`, `Overdue SLA`, `Inactive`) are hidden inside a `Filters` popover, and thread cards do not show which agent owns the conversation. |
| 7 | Flexibility and Efficiency | 2/4 | `/` focuses thread search, but there is no arrow-key list navigation, no bulk reassign for overdue threads, and the `⌘K` header search bar does nothing when pressed or submitted. |
| 8 | Aesthetic and Minimalist Design | 3/4 | Clean colors and borders, but Pane 3 repeats client/property details already shown in Pane 1 and 2, and the split view height (`100dvh - 7rem`) overflows a `957px` screen by ~16px. |
| 9 | Error Recovery | 2/4 | Main list errors show a Retry alert and failed replies keep the user's draft, but `clientTimeline` and `getAgents()` failures are swallowed silently with no message. |
| 10 | Help and Documentation | 1/4 | No tooltips or short hints explaining what triggers `Overdue SLA` or the difference between `Join Chat` and `Take Over & Connect`. |
| **Total** | | **21/40** | **Acceptable** |

## Design Specificity Verdict

**LLM assessment:** Partially grounded in real estate, but `/broker/inquiries/team` is mostly a copy of the agent chat screen rather than a team supervision console. While the quick-reply templates (Pag-IBIG, Spot Cash, KYC) and transaction tracker fit real estate, the left list omits the assigned agent's name, the center banner talks to the broker as if they are the assigned agent, and the right panel shows agent sales tools instead of broker controls like reassigning an agent or checking SLA timers.

**Deterministic scan:** `impeccable detect --json` exited `0` with `0` findings across `BrokerInquiries.jsx` and its 4 direct child components (`StatusBadge.jsx`, `InquiryOverviewShell.jsx`, `InquiryFilterToolbar.jsx`, `InquiryConversationPanel.jsx`). No false positives.

**Visual overlays:** Unavailable / skipped for `/broker/inquiries/team` because the route is protected by `<ProtectedRoute>` / `<AuthGuard>` and redirected to `/login`. Static CLI detection was used as the fallback signal.

## Overall Impression

The messaging experience itself is well built, with clear delivery receipts, typing indicators, and helpful real estate templates. However, because the team oversight page reuses the exact same 3-column chat layout as an agent's personal inbox, a broker cannot easily see which agent owns a thread, which threads are overdue, or safely step in without accidentally taking over the conversation. Fixing the broken right-panel toggle, surfacing the queue tabs and agent names, and adding a confirmation before taking over a thread will make this page feel purpose-built for a broker.

## What's Working

1. **Real-estate-ready message cards (`InquiryConversationPanel.jsx`):** Inline inquiry forms, property preview cards, `Sent`/`Seen` receipts, and live typing bubbles make conversations clear and useful.
2. **Reliable message sending (`BrokerInquiries.jsx`, `InquiryConversationPanel.jsx`):** Request-ID matching prevents duplicate bubbles when live updates arrive, and failed sends keep the typed draft so nothing is lost.
3. **Escalation-first sorting (`InquiryInboxSplitView.jsx`):** Threads where a broker has been invited into a 3-way chat automatically float to the top of the list.

## Priority Issues

1. **[P1] What:** Right-hand Quick Actions panel cannot be collapsed on desktop or opened on smaller/zoomed screens.
   - **Why it matters:** `InquiryInboxSplitView.jsx:785` hides the conversation header, which also hides the `onToggleInspector` button (`InquiryConversationPanel.jsx:757`). At 1920×957, the third column is stuck open; on narrower screens or 200% zoom, the drawer cannot be opened at all.
   - **Fix:** Move the panel toggle button into the session banner (or Pane 3's header with a reopen button in Pane 2) so it stays visible even when `hideHeader` is set.
   - **Suggested command:** `$impeccable layout`

2. **[P1] What:** Thread cards hide the assigned agent's name, and `Overdue SLA` / `Active` queue tabs are buried inside the `Filters` popover.
   - **Why it matters:** A broker visiting Team Inquiries needs to spot overdue threads and see which agent is responsible at a glance, without opening a dropdown menu and clicking into every conversation.
   - **Fix:** Show `queueTabs` (`All`, `Active`, `Overdue SLA`, `Inactive`) as visible tabs above the list, and show `Agent: <name>` on each thread row when `viewerRole === 'broker'`.
   - **Suggested command:** `$impeccable clarify`

3. **[P1] What:** Taking over a waiting team thread happens without a confirmation step.
   - **Why it matters:** Clicking `Take Over & Connect` (`InquiryConversationPanel.jsx:655`) or typing a reply while waiting (`line 361`) immediately switches the thread's state without warning the broker that they are taking over another agent's client.
   - **Fix:** Add a confirmation dialog naming the assigned agent before taking over a team thread, or offer a separate non-destructive "Nudge Agent" / "Join Chat" option.
   - **Suggested command:** `$impeccable harden`

4. **[P2] What:** Non-functional `⌘K` search bar in the top header and slight vertical page overflow at 1920×957.
   - **Why it matters:** `DashboardHeader.jsx:337-362` shows a `⌘K` search box that does not actually search or respond to `⌘K`, sitting right above the working `/` inbox search. Meanwhile, `h-[calc(100dvh-7rem)]` in `InquiryInboxSplitView.jsx:605` plus header and page padding adds up to ~973px on a 957px screen, causing an outer scrollbar.
   - **Fix:** Hide or wire up the header search bar, and adjust the split view container height (`h-[calc(100dvh-8.5rem)]` or flex-fill) so all 3 panes scroll cleanly inside the 957px viewport.
   - **Suggested command:** `$impeccable polish`

5. **[P2] What:** Competing solid primary button style on the `Quick Action` dropdown and undersized `32px` action buttons.
   - **Why it matters:** `AgentInquiryQuickActionPanel.jsx:274` uses `bg-primary text-white` on a dropdown trigger, competing with the main `Send` button (`DESIGN.md` 5.6 allows one solid primary CTA per view). `join-broker-btn` and `connect-session-btn` (`h-8`) are `32px` tall instead of the `40px–44px` standard.
   - **Fix:** Style the `Quick Action` dropdown as an outline control and increase `join-broker-btn` and `connect-session-btn` to `min-h-10` (`40px`) on desktop / `min-h-11` (`44px`) on mobile.
   - **Suggested command:** `$impeccable polish`

## Persona Red Flags

- **Alex (Impatient Power User):** Cannot move between threads with arrow keys or bulk-reassign overdue inquiries; pressing `⌘K` in the top header does nothing; has to open the `Filters` popover just to view `Overdue SLA`.
- **Sam (Accessibility-Dependent User):** At 200% zoom on 1920×957, the layout switches to mobile drawer mode where the `Quick Actions` button is missing; `h-8` banner buttons and `p-0.5` filter chip close icons are too small to tap comfortably; silent failures in `clientTimeline` and `getAgents()` give no screen-reader alert.
- **Riley (Deliberate Stress Tester):** Double scrollbar appears at 1920×957 (`100dvh + 1rem`); failed agent list fetch leaves the Consultant dropdown empty with no warning; typing a test message on a waiting thread silently changes the inquiry status.

## Minor Observations

- `DashboardLayout.jsx:179` sets `--sidebar-width: 18rem` (288px) instead of `DESIGN.md` Section 4.2 (`256px` / `16rem`).
- `StatusBadge.jsx:63` prints raw uppercase enum words (`NEW`, `ASSIGNED`, `REOPENED`) instead of plain title-cased labels (`New`, `In Progress`, `Reopened`).
- `BrokerInquiries.jsx` computes team KPI counts (`overdueCount`, `unassignedCount`, etc.), but none are displayed in split view.

## Questions to Consider

1. Is `/broker/inquiries/team` meant to be a chat inbox or a team supervision console?
2. When a broker opens an agent's waiting thread, should the main button be "Ping Agent" / "Reassign" rather than "Take Over & Connect"?
3. Why hide `All`, `Active`, and `Overdue SLA` tabs inside a `Filters` popover on a 1920px-wide screen?
4. Should the non-working `⌘K` search bar in `DashboardHeader` step aside on inbox pages that already have their own `/` search?
