# Human Shelter Realty — UI/UX Requirements Matrix

Click any section or module below to expand or collapse its UI/UX requirements table.

**Columns:** `UX ID` · `Category` · `Applies To` · `Requirement Description` · `How to Verify` · `Status`  
**Design System Reference:** [`DESIGN.md`](../DESIGN.md) · **Functional Reference:** [`FUNCTIONAL_REQUIREMENTS_MATRIX.md`](./FUNCTIONAL_REQUIREMENTS_MATRIX.md)

---

## Quick Overview

| # | Section / Module | Requirements | Status Summary |
| :---: | :--- | :---: | :--- |
| 0 | Global Platform UI/UX Standards (8 Categories) | 8 | 3 Verified (Browser E2E) · 1 Verified (Automated) · 4 Partial |
| 1 | Module 1: Content Management Module | 4 | 3 Verified (Automated) · 1 Partial |
| 2 | Module 2: Authentication, Sessions & Profiles | 4 | 3 Verified (Automated) · 1 Partial |
| 3 | Module 3: Public Website & Property Discovery | 4 | 3 Verified (Browser E2E) · 1 Verified (Automated) |
| 4 | Module 4: Property Listings & Approval Workflow | 5 | 5 Verified (Automated) |
| 5 | Module 5: Subdivision Inventory & Interactive Lot Maps | 4 | 1 Partial · 3 Not Implemented |
| 6 | Module 6: Agent Management, Invitations & Credentials | 4 | 4 Verified (Automated) |
| 7 | Module 7: Inquiries, Messaging & AI Live Chat | 4 | 4 Verified (Automated) |
| 8 | Module 8: Appointments & Viewing Calendar | 3 | 3 Verified (Automated) |
| 9 | Module 9: Sales Pipeline & Commissions | 3 | 3 Verified (Automated) |
| 10 | Module 10: Sales Admin Portal & Reservation Review | 3 | 3 Verified (Automated) |
| 11 | Module 11: Dashboards, Notifications & Audit Trail | 4 | 3 Verified (Automated) · 1 Partial |
| 12 | Module 12: User, Role & Session Management | 5 | 5 Verified (Automated) |
| 13 | Module 13: Central Data Management, Media Storage & Health | 3 | 3 Verified (Automated) |
| | **Total** | **58** | **5 Browser E2E · 42 Automated · 8 Partial · 3 Not Implemented** |

---

<details>
<summary><strong>Global Platform UI/UX Standards (8 Requirements)</strong></summary>

> Baseline visual, usability, and accessibility rules enforced across every public and portal screen.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-0.1` | Visual Design & Brand Consistency | All Pages | Use only approved `DESIGN.md` tokens: Spruce Teal (`#0F766E`), Terracotta (`#F68E61`), Alabaster canvas (`#F8FAFC`), crisp white surfaces (`#FFFFFF`), `1px` borders (`#E2E8F0`), `8px` grid spacing, and `shadcn/ui` components. | `npm run lint` (`design-guardrails/*`) | Partial (CSS tokens pass; 839 legacy lint warnings) |
| `UX-0.2` | Typography & Readability | All Pages | Use `Figtree Variable` consistently across headings, body copy, and controls; align prices and lot metrics with `tabular-nums`; set `text-wrap: balance` on headings and `html { font-size: 100%; }` to respect browser zoom. | DevTools computed styles + `impeccable detect --scope type` | Verified (Browser E2E) |
| `UX-0.3` | Layout & Responsiveness | All Pages | Every page adapts cleanly across Mobile (`375px`), Tablet (`768px`), and Desktop (`1440px+`) without unintended horizontal overflow or overlapping panels. | Responsive viewport check (`375px`, `768px`, `1440px`) | Verified (Browser E2E) |
| `UX-0.4` | Navigation & Information Hierarchy | All Portals & Public | Portal pages display titles inline inside `DashboardHeader` with no subtitle; public marketing pages show one `36px` hero heading and subtitle; each view or modal footer has at most one solid primary CTA button. | Visual inspection across public & portal routes | Partial (Pending full portal E2E) |
| `UX-0.5` | Interaction, Feedback & Error Prevention | All Interactive Controls | Async action buttons disable immediately with a loading spinner to block double-clicks; destructive actions require a confirmation `Dialog`/`AlertDialog`; non-submit buttons set `type="button"`. | Click/double-click test + `DESIGN.md` Section 5.6 audit | Partial (Verified in Admin & Sales Admin modals) |
| `UX-0.6` | UI State Coverage | All Data Views | Every data-driven view cleanly renders all 4 states: Loading (shimmer `Skeleton`), Empty (`EmptyState` with next action), Error (`Alert` with `Retry`), and Success (toast or inline confirmation). | Simulate loading, empty, and API error states | Partial (Sales Admin verified; Broker E2E failed) |
| `UX-0.7` | Accessibility & Inclusion (WCAG AA) | All Pages | Interactive controls meet `44px × 44px` minimum touch targets with `gap-2` spacing, visible keyboard focus rings (`focus-visible:ring-2`), `aria-label` on icon-only buttons, WCAG AA contrast, and `prefers-reduced-motion` fallbacks. | Keyboard `Tab`/`Esc` walkthrough + `npm run lint` | Verified (Browser E2E) |
| `UX-0.8` | UX Copy & Clarity | All Forms & UI | Use plain-English labels (no slash-separated labels like `"Price / Rent"`), helpful placeholders, and specific error messages that explain how to fix the issue. | `npm run lint` (`no-slash-labels`) + copy review | Verified (Automated) |

</details>

<details>
<summary><strong>Module 1: Content Management Module (4 Requirements)</strong></summary>

> Ensures Super Admins can safely edit, preview, reorder, and publish public website content without losing drafts or breaking live layouts.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-1.1` | Interaction, Feedback & Error Prevention | Admin CMS Editor | Clearly distinguish **Draft**, **Published**, and **Archived** states with semantic status badges and require confirmation before discarding drafts or deleting FAQs/guides. | Manual CMS edit, discard, and delete flow | Verified (Automated) |
| `UX-1.2` | Layout & Responsiveness | Pre-Publication Live Preview | Live preview cleanly switches between Desktop, Tablet, and Mobile frame widths without clipping controls or breaking the CMS workspace layout. | Toggle preview viewports in `/admin/cms` | Verified (Automated) |
| `UX-1.3` | Accessibility & Inclusion | FAQ Reordering & Image Uploads | Reordering FAQs supports both pointer and button/keyboard controls, and image uploaders show clear file-type/size limits before upload. | Keyboard navigation & oversized file upload test | Verified (Automated) |
| `UX-1.4` | UI State Coverage | Announcements & Guides Lists | Show loading skeletons while fetching CMS content, an empty state with a primary "Create" action when no items exist, and instant toast feedback on save/publish. | Inspect empty, loading, and publish states | Partial (FE test drift) |

</details>

<details>
<summary><strong>Module 2: Authentication, Sessions & Profiles (4 Requirements)</strong></summary>

> Delivers calm, trustworthy sign-in, OTP verification, session timeout warnings, and profile settings across all roles.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-2.1` | Interaction, Feedback & Error Prevention | Login, Sign-Up & Password Reset | Preserve entered email/form inputs when validation fails, show clear field-level error messages, and disable submit buttons with a spinner during authentication. | Trigger invalid login & check preserved input | Verified (Automated) |
| `UX-2.2` | Accessibility & Inclusion | 6-Digit OTP Verification | OTP input slots support auto-advance on typing, Backspace navigation, pasting a full 6-digit code, and clear resend cooldown feedback. | Keyboard + paste test on `OtpInput` | Verified (Automated) |
| `UX-2.3` | Interaction, Feedback & Error Prevention | 15-Minute Idle Timeout Modal | Warn users with a clear countdown modal before auto-logout so they can extend their session in one click without losing unsaved work. | Trigger `SessionTimeoutModal` & test Extend/Logout | Verified (Automated) |
| `UX-2.4` | Typography & Readability | Profile & Density Controls | Switching between Compact, Standard, and Comfortable dashboard density scales text smoothly without breaking table alignment or clipping buttons. | Toggle all 3 density modes across portal pages | Removed (Deprecated by Owner) |

</details>

<details>
<summary><strong>Module 3: Public Website & Property Discovery (4 Requirements)</strong></summary>

> Makes browsing, filtering, and comparing homes effortless and visually scannable on both mobile phones and desktop monitors.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-3.1` | Layout & Responsiveness | Property Search & Filter Bar | On mobile (`< 768px`), secondary filters collapse cleanly into a bottom/side `Drawer` or `Sheet` so property cards remain unobstructed. | Inspect `/properties` at `375px` and `1280px` | Verified (Browser E2E) |
| `UX-3.2` | Visual Design & Brand Consistency | Interactive Property Map | Keep map canvases isolated (`isolation: isolate; z-index: 0`) so pins and controls never overlap the sticky header, filter drawers, or pop-up modals. | Open filters & modals over `/properties` map view | Verified (Browser E2E) |
| `UX-3.3` | Typography & Readability | Property Cards & Detail Page | Format all PHP prices, lot sizes, and floor areas with `tabular-nums`, show clean fallback placeholders when photos are missing, and keep gallery navigation smooth. | Inspect cards & `/properties/:id` with/without images | Verified (Browser E2E) |
| `UX-3.4` | UX Copy & Clarity | Valuation & Loan Calculators | Auto-update monthly payment and valuation estimates live as inputs change, using plain-English labels and clearly noting that values are estimates. | Adjust inputs on calculators and verify live readout | Verified (Automated) |

</details>

<details>
<summary><strong>Module 4: Property Listings & Approval Workflow (5 Requirements)</strong></summary>

> Eliminates cognitive overload during multi-step listing creation and keeps inventory tables and approval reviews fast to scan.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-4.1` | UX Copy & Clarity | Multi-Step Listing Wizard | Dynamically hide irrelevant fields (e.g., hide Bedrooms/Bathrooms for Vacant Lots), show one context-aware price label (`Selling Price` vs `Monthly Rent`), and auto-calculate Price per sqm. | Switch Property Type & Transaction Type in wizard | Verified (Automated) |
| `UX-4.2` | Interaction, Feedback & Error Prevention | Wizard Counters & Publish Checklist | Show live character counters that turn Terracotta (`#F68E61`) at `>= 90%` limit, photo `N / 5` counters, and clickable Ready-to-Publish checklist rows that jump straight to incomplete steps. | Type near max length & click incomplete checklist item | Verified (Automated) |
| `UX-4.3` | Navigation & Information Hierarchy | Broker Inventory Console | Support smooth switching between Table, Grid, and Map views with `overflow-x-auto` table wrappers and `min-w-0` containers so wide tables never break the Bento Grid. | Switch views at `375px`, `1024px`, and `1440px` | Verified (Automated) |
| `UX-4.4` | Visual Design & Brand Consistency | Listing Edit Approval & Confidential Notes | Clearly badge agent-proposed edits as Pending Approval with before/after clarity, and visually mark Confidential Notes as Staff-Only so brokers never confuse them with public copy. | Inspect `ProposalReviewDrawer` & listing detail view | Verified (Automated) |
| `UX-4.5` | UI State Coverage | Client Saved Properties | Provide instant bookmark toggle feedback, an undo/toast notice when removing a favorite, and a helpful empty state linking back to `/properties`. | Save/unsave listings in `ClientSavedProperties` | Verified (Automated) |

</details>

<details>
<summary><strong>Module 5: Subdivision Inventory & Interactive Lot Maps (4 Requirements)</strong></summary>

> Supports precise touch- and mouse-friendly lot map editing with clear visual feedback for AI-detected shapes and publish safety checks.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-5.1` | Layout & Responsiveness | Subdivision Map Editor | Isolate the interactive map canvas at `z-index: 0`, apply `touch-none` on drawing surfaces so gestures don't hijack browser scrolling, and expose visible on-screen Undo/Redo buttons. | Test drawing/panning on touch & desktop viewports | Partial (Full Map verified) |
| `UX-5.2` | Interaction, Feedback & Error Prevention | Autosave, Undo/Redo & Pre-Publish Checks | Show calm live autosave status, highlight broken/duplicate/unverified AI lot shapes clearly before publishing, and require confirmation before rollback or bulk listing generation. | Trigger validation warnings & version rollback dialog | Not Implemented |
| `UX-5.3` | Visual Design & Brand Consistency | Public Interactive Lot Viewer | Use distinct, colorblind-safe status colors plus text labels (`Available`, `Reserved`, `Sold`) on clickable lot tooltips so availability never relies on color alone. | Inspect lot tooltips & status legend in public viewer | Not Implemented |
| `UX-5.4` | UI State Coverage | Empty Editor & Sample Preset | Offer a clear empty state with a safe one-tap Load Sample preset (with Reset confirmation) so brokers can preview map tools immediately without altering live records. | Open an empty subdivision editor and test Load Sample | Not Implemented |

</details>

<details>
<summary><strong>Module 6: Agent Management, Invitations & Credentials (4 Requirements)</strong></summary>

> Keeps agent onboarding, license review, and portfolio transfers clear, reassuring, and mistake-proof.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-6.1` | UX Copy & Clarity | Agent Invitations | Clearly display invitation status (`Pending`, `Accepted`, `Expired`), 72-hour expiry time, and email delivery feedback with a safe one-click Resend action. | Send & inspect invite row in `BrokerAgents` | Verified (Automated) |
| `UX-6.2` | Visual Design & Brand Consistency | PRC / DHSUD License Review | Present uploaded license documents in a clean slide-out drawer (`AgentCredentialDrawer`) with distinct Approve and Reject actions (requiring a rejection reason). | Open credential drawer & test approve/reject flow | Verified (Automated) |
| `UX-6.3` | Interaction, Feedback & Error Prevention | Portfolio & Team Transfers | Show a clear preview of exact item counts (active listings, open inquiries, upcoming viewings) before confirming a portfolio transfer, and display clear success/error feedback if rollback occurs. | Run transfer preview & confirm dialog | Verified (Automated) |
| `UX-6.4` | Accessibility & Inclusion | Agent Availability & Blackout Dates | Provide keyboard-accessible time/date pickers and clear visual badges for Online/Offline presence and blocked dates. | Keyboard test availability schedule settings | Verified (Automated) |

</details>

<details>
<summary><strong>Module 7: Inquiries, Messaging & AI Live Chat (4 Requirements)</strong></summary>

> Makes real-time conversations effortless to read while visually separating public buyer replies from staff-only internal notes.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-7.1` | Layout & Responsiveness | Inquiry Inbox Split View | Display a clean master-detail split view on desktop and collapse cleanly into a list-to-thread Back-button view on mobile (`< 768px`) without cramped panes. | Inspect inquiry inbox at `375px` and `1280px` | Verified (Automated) |
| `UX-7.2` | Visual Design & Brand Consistency | Public Replies vs. Private Internal Notes | Visually separate private staff notes (distinct tinted container + clear "Internal Note — Hidden from Buyer" label) from buyer-visible messages so staff never send private remarks by mistake. | Switch between Reply and Internal Note modes | Verified (Automated) |
| `UX-7.3` | Interaction, Feedback & Error Prevention | Typing Indicator & AI Summaries | Use calm pulse motion (`motion-safe:animate-pulse`, no bounce) for typing indicators, show a clear loading state while AI generates an inquiry summary, and label AI output clearly as automated. | Trigger typing bubble & AI summary modal | Verified (Automated) |
| `UX-7.4` | Accessibility & Inclusion | Public AI Chat Widget | Keep the floating chat widget keyboard-accessible, properly layered above maps (`z-40`), clearly labeled as an automated assistant, and offer a clear one-click live-agent handoff button. | Keyboard-open `ChatWidget` & test handoff flow | Verified (Automated) |

</details>

<details>
<summary><strong>Module 8: Appointments & Viewing Calendar (3 Requirements)</strong></summary>

> Prevents scheduling confusion across clients, agents, and brokers with clear slot availability and one-click status responses.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-8.1` | Interaction, Feedback & Error Prevention | Viewing Slot Picker | Disable already-booked or blackout time slots visually with clear labels so users cannot pick conflicting times, and prevent double-submission on booking. | Attempt booking over unavailable slots | Verified (Automated) |
| `UX-8.2` | Visual Design & Brand Consistency | Role-Scoped Calendar | Use consistent semantic status colors (`Scheduled`, `Confirmed`, `Completed`, `Cancelled`) and readable date/time formatting across Day/Week/Month/List views. | Inspect calendar views on desktop & mobile | Verified (Automated) |
| `UX-8.3` | UX Copy & Clarity | Public Approval Link | Show full viewing context (property, date, time, agent) on the public approval page with clear, unambiguous Approve / Reschedule / Decline actions and instant confirmation. | Open public appointment approval URL | Verified (Automated) |

</details>

<details>
<summary><strong>Module 9: Sales Pipeline & Commissions (3 Requirements)</strong></summary>

> Keeps financial numbers, stage progressions, and revenue charts accurate, aligned, and easy to audit at a glance.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-9.1` | Typography & Readability | Sales Registry & Commission Splits | Render all PHP deal amounts, commission percentages, and split totals with `tabular-nums` and right-aligned numeric columns for effortless scanning. | Inspect `BrokerSales` table & deal detail view | Verified (Automated) |
| `UX-9.2` | Interaction, Feedback & Error Prevention | Deal Stage Transitions | Require confirmation before marking a deal as **Closed** or **Cancelled**, and clearly preview auto-calculated broker/agent commission splits before saving. | Test deal creation & stage change confirmation | Verified (Automated) |
| `UX-9.3` | Visual Design & Brand Consistency | Revenue Analytics Charts | Use approved chart tokens (`#0F766E`, `#14B8A6`, `#F68E61`, `#64748B`), readable tooltips, and clean empty states when a filtered date range has zero deals. | Filter analytics to empty & populated date ranges | Verified (Automated) |

</details>

<details>
<summary><strong>Module 10: Sales Admin Portal & Reservation Review (3 Requirements)</strong></summary>

> Gives Sales Admins a calm, high-trust workspace to review reservations without visual clutter or accidental approvals.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-10.1` | Layout & Responsiveness | Sales Admin Bento Workspace | Follow the portal Bento Grid (`lg:col-span-8` primary review queue + `lg:col-span-4` summary rail) with crisp `1px` borders (no thick accent borders on rounded cards). | Inspect `/sales-admin/*` pages + `impeccable detect` | Verified (Automated) |
| `UX-10.2` | Interaction, Feedback & Error Prevention | Reservation Approve / Reject Actions | Clearly separate Approve (Primary Teal), Request Changes (Outline), and Reject (Destructive) buttons, requiring a written reason for changes or rejections. | Test all 3 review outcomes in `SalesAdminTransactions` | Verified (Automated) |
| `UX-10.3` | UI State Coverage | Sales Admin Reports & Alerts | Show clear filter summaries on generated reports, loading skeletons during data fetches, and unread badges on new reservation review alerts. | Filter reports & check notification indicators | Verified (Automated) |

</details>

<details>
<summary><strong>Module 11: Dashboards, Notifications & Audit Trail (4 Requirements)</strong></summary>

> Ensures home dashboards, notification centers, and audit logs remain scannable even with high data volume.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-11.1` | Visual Design & Brand Consistency | Portal KPI Strips (`KpiCard`) | Use `KpiCard` with status-colored icon boxes, status dots + plain text (no bubbly pill badges), `tabular-nums` metrics, and Teal progress bars. | Inspect KPI strips across Broker, Agent & Admin dashboards | Partial (AuthProvider drift in BrokerDashboard test) |
| `UX-11.2` | Interaction, Feedback & Error Prevention | Notification Center | Clearly distinguish unread vs. read notifications, update unread badge counts immediately on click, and provide a one-click "Mark all as read" action. | Test individual & bulk read actions | Verified (Automated) |
| `UX-11.3` | Layout & Responsiveness | Security Audit Console (`/admin/audit`) | Keep dense audit log tables horizontally scrollable inside `overflow-x-auto` containers with clear event-type badges, filter reset, and loading/empty states. | Test filters & export on `/admin/audit` at `375px` & `1440px` | Verified (Automated) |
| `UX-11.4` | UX Copy & Clarity | Audit Event Details | Present human-readable event labels, actor names, timestamps, and written reasons rather than raw database keys or unformatted JSON blobs. | Inspect expanded audit log rows | Verified (Automated) |

</details>

<details>
<summary><strong>Module 12: User, Role & Session Management (4 Requirements)</strong></summary>

> Protects high-stakes Super Admin actions with guided handoff modals, clear counts, and zero chance of accidental lockout.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-12.1` | Navigation & Information Hierarchy | Admin Users & Sessions Console | Provide clear Role Tabs (`Client`, `Agent`, `Broker`, `Sales Admin`, `Admin`), status filters, live KPI counts, and a clean tab switch between **Users & Roles** and **Active Sessions**. | Inspect `/admin/users` tabs & filters | Verified (Automated) |
| `UX-12.2` | Interaction, Feedback & Error Prevention | Guided Role-Change Modal | Load pre-flight unfinished-work counts with a shimmer `Skeleton`, require picking a handoff target when open items exist or a Supervising Broker when promoting to Agent, require a 5+ character reason, and clearly warn that active sessions will be signed out. | Test demotion with open work & promotion to Agent | Verified (Automated) |
| `UX-12.3` | Interaction, Feedback & Error Prevention | Suspend, Archive, Delete & Email Correction | Require a confirmation modal with written reason for Suspend/Delete, visibly disable self-modification controls to prevent Super Admin self-lockout, and clearly confirm welcome-email resend on inactive email edits. | Inspect own Admin row & test confirmation modals | Verified (Automated) |
| `UX-12.4` | UI State Coverage | Active Sessions & Live Updates | Show device/browser context and current-session protection badges in `AdminSessionManagementPanel`, require confirmation before system-wide sign-out, and reflect live WebSocket changes smoothly without jarring page jumps. | Test single/user/system-wide session revoke | Verified (Automated) |
| `UX-12.5` | Interaction, Feedback & Error Prevention | Branch Management & Move Branch Modal | Render all 4 states (`Skeleton`, `Empty`, `Alert` with `Retry`, and table) on `/admin/branches`, gate branch deletion behind `AlertDialog`, require target branch + 5+ character reason in `MoveBranchModal`, disable async buttons with spinners, and display branch name + office address clearly on client advisor cards. | Run `AdminBranchesPage`, `MoveBranchModal`, and `PropertyAgentCard` tests | Verified (Automated) |

</details>

<details>
<summary><strong>Module 13: Central Data Management, Media Storage & Health (3 Requirements)</strong></summary>

> Keeps administrative data maintenance and media uploads safe, predictable, and transparent.

| UX ID | Category | Applies To | Requirement Description | How to Verify | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `UX-13.1` | Interaction, Feedback & Error Prevention | Central Data Management | Gate any destructive dataset cleanup behind explicit confirmation dialogs showing the exact target item or affected count before execution. | Test delete confirmation in `AdminDataManagementPage` | Verified (Automated) |
| `UX-13.2` | UI State Coverage | Media Upload & Streaming | Show upload progress, enforce file-type and `10 MB` size limits upfront with plain-English error messages, and render clean placeholders (`NoImagePlaceholder`) if an image fails to load. | Upload invalid/oversized file & test broken image fallback | Verified (Automated) |
| `UX-13.3` | UX Copy & Clarity | System Health Status | Display clear, color-and-text status indicators (`Online` / `Degraded` / `Offline`) when showing health check results to administrators. | Inspect health indicator states | Verified (Automated) |

</details>
