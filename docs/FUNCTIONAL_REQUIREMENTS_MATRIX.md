# Human Shelter Realty — Functional Requirements Matrix

Click any module below to expand or collapse its requirements table.

**Columns:** `Req ID` · `Feature` · `User Role` · `Requirement Description`

---

## Quick Module Overview

| # | Module | Requirements |
| :---: | :--- | :---: |
| 1 | Content Management Module | 14 |
| 2 | Authentication, Sessions & Profiles | 7 |
| 3 | Public Website & Property Discovery | 6 |
| 4 | Property Listings & Approval Workflow | 6 |
| 5 | Subdivision Inventory & Interactive Lot Maps | 6 |
| 6 | Agent Management, Invitations & Credentials | 5 |
| 7 | Inquiries, Messaging & AI Live Chat | 5 |
| 8 | Appointments & Viewing Calendar | 4 |
| 9 | Sales Pipeline & Commissions | 4 |
| 10 | Sales Admin Portal & Reservation Review | 5 |
| 11 | Dashboards, Notifications & Audit Trail | 4 |
| 12 | User, Role & Session Management | 13 |
| 13 | Central Data Management, Media Storage & Health | 3 |
| | **Total** | **82** |

---

<details>
<summary><strong>Module 1: Content Management Module (14 Requirements)</strong></summary>

> Provides authorized administrators only with tools for maintaining and publishing public-facing website content without directly modifying the source code. Published information is accessible to public visitors.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-1.1` | Edit Homepage Content | Super Admin | Admins can edit homepage headings, banner images, and introductory company text without changing code. |
| `FR-1.2` | Pre-Publication Live Preview | Super Admin | Admins can preview homepage and page edits before publishing, including Desktop, Tablet, and Mobile screen views. |
| `FR-1.3` | Edit About Us & Company Info | Super Admin | Admins can update the About Us story, team members, partners, and company awards. |
| `FR-1.4` | Mission & Vision Management | Super Admin | Admins can create and edit dedicated Mission and Vision statements shown on the About Us page. |
| `FR-1.5` | Create & Edit Announcements | Super Admin | Admins can create and edit website announcements/banners, choose where they appear, and set optional start/end dates. |
| `FR-1.6` | Preview, Publish & Unpublish Announcements | Super Admin | Admins can preview announcements before going live and switch them between Published and Unpublished at any time. |
| `FR-1.7` | Add, Edit & Delete FAQs | Super Admin | Admins can add new frequently asked questions, edit existing answers, and remove outdated FAQs. |
| `FR-1.8` | Reorder FAQs | Super Admin | Admins can change the display order of FAQs so the most important questions appear first. |
| `FR-1.9` | Manage Emails, Phones & Offices | Super Admin | Admins can update official company email addresses, phone numbers, and office branch addresses. |
| `FR-1.10` | Manage Social Media Links | Super Admin | Admins can add, edit, or remove official company social media links shown on the website. |
| `FR-1.11` | Upload & Replace Website Images | Super Admin | Admins can upload and replace website images (with file type and size checks) without touching the source code. |
| `FR-1.12` | Manage Real Estate Guides | Super Admin | Admins can create, edit, and remove real estate guide articles for public visitors. |
| `FR-1.13` | Draft, Publish & Unpublish Control | Super Admin | Admins can save changes safely as Drafts, publish them to the live site, unpublish/archive them, or discard unfinished drafts. |
| `FR-1.14` | Public Visitor Read-Only Access | Public Visitor | Public visitors can view all published website content, announcements, FAQs, guides, and contact details, while drafts and unpublished items stay hidden. |

</details>

<details>
<summary><strong>Module 2: Authentication, Sessions & Profiles (7 Requirements)</strong></summary>

> Handles account sign-up, login, identity checks, role-based portal access, automatic session timeouts, and personal profile settings.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-2.1` | Email & Password Sign-Up / Login | All Users | Users can create an account or sign in using a valid email and password and are taken to their role's dashboard. |
| `FR-2.2` | Google Sign-In | Visitor, Client, Agent, Broker | Users can register or sign in quickly using their Google account. |
| `FR-2.3` | Email Verification (6-Digit Code) | Visitor, Client, Agent | New accounts must confirm their email address with a one-time 6-digit code before gaining full access. |
| `FR-2.4` | Password Recovery | All Users | Users who forget their password can request a reset link by email and choose a new password. |
| `FR-2.5` | Role-Based Access & Auto Logout | Client, Agent, Broker, Sales Admin, Super Admin | Each role can only open its own portal pages, and idle sessions automatically log out after 15 minutes. |
| `FR-2.6` | Profile & Photo Editing | Client, Agent, Broker, Super Admin | Signed-in users can view and update their name, phone number, profile photo, and notification preferences. |
| `FR-2.7` | Dashboard Text Size & Density | Broker, Super Admin | Brokers can switch between Compact, Standard, and Comfortable display sizes and keep that preference across devices. |

</details>

<details>
<summary><strong>Module 3: Public Website & Property Discovery (6 Requirements)</strong></summary>

> Lets public visitors explore Human Shelter Realty, search and filter listings, browse properties on an interactive map, and estimate home values or monthly payments.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-3.1` | Homepage Showcase | Public Visitor, Buyer | Visitors see the hero search bar, active announcements, featured homes, neighborhood spotlights, partners, awards, and FAQs. |
| `FR-3.2` | Property Search & Filters | Public Visitor, Buyer | Visitors can search homes by keyword or location and filter by status, property type, price range, bedrooms, and amenities. |
| `FR-3.3` | Interactive Property Map | Public Visitor, Buyer | Visitors can browse listings on an interactive map with pins, street/satellite toggle, zoom controls, and "search as I move the map." |
| `FR-3.4` | Property Detail Page | Public Visitor, Buyer | Visitors can open any published listing to view photos, specs, map pin, Street View, commute times, agent info, and a loan calculator. |
| `FR-3.5` | Home Valuation Estimator | Public Visitor, Buyer | Visitors can enter basic property details to get an estimated market price range. |
| `FR-3.6` | Company, Guides & Legal Pages | Public Visitor, Buyer | Visitors can read About Us, Buyer Guides, Privacy Policy, and Terms of Service, or send a general message on the Contact page. |

</details>

<details>
<summary><strong>Module 4: Property Listings & Approval Workflow (6 Requirements)</strong></summary>

> Manages the full life of a property listing — from step-by-step creation and broker approval to agent assignment, private notes protection, and buyer bookmarks.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-4.1` | Multi-Step Listing Wizard | Broker, Agent | Users can create new listings step by step (property type, location & map pin, specs, pricing, partnered banks, photos, and review). |
| `FR-4.2` | Listing Inventory Console | Broker | Brokers can search, filter, switch between Table/Grid/Map views, and update listing statuses (Available, Reserved, Sold, Archived). |
| `FR-4.3` | Agent Assignment & Confirmation | Broker, Agent | Brokers can assign verified agents to a listing, and the agent can accept or decline the assignment. |
| `FR-4.4` | Listing Edit Approval | Agent, Broker | Changes proposed by an agent are held for broker approval before going live on the public website. |
| `FR-4.5` | Confidential Notes Protection | Broker, Agent | Private remarks, seller contact details, and lockbox codes are strictly hidden from public visitors. |
| `FR-4.6` | Saved / Favorite Properties | Client | Signed-in buyers can bookmark properties they like and manage their saved list anytime. |

</details>

<details>
<summary><strong>Module 5: Subdivision Inventory & Interactive Lot Maps (6 Requirements)</strong></summary>

> Lets brokers turn subdivision site plans into clickable lot maps (with AI-assisted detection and safety checks) and publish them for buyers to browse lot by lot.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-5.1` | Subdivision & Lot Inventory | Broker | Brokers can create subdivision projects, upload site-plan images, and manage lot details (block, lot number, size, price, status). |
| `FR-5.2` | Interactive Lot Map Editor | Broker | Brokers can draw, move, split, square, and link lot shapes directly over a subdivision plan with undo/redo and autosave. |
| `FR-5.3` | AI-Assisted Lot Detection | Broker | Brokers can run an AI scan on a subdivision image to auto-detect lot boundaries and read block/lot numbers for human review. |
| `FR-5.4` | Pre-Publish Checks & Versioning | Broker | The system checks for broken shapes, duplicate lots, or unverified AI shapes before publishing, and saves version history for rollback. |
| `FR-5.5` | Public Interactive Lot Viewer | Public Visitor, Buyer | Visitors can pan, zoom, filter, and click lots on a published subdivision map to see size, price, availability, and send an inquiry. |
| `FR-5.6` | Bulk Listing Generation & Full Map | Broker, Agent | Brokers can turn mapped subdivision lots into marketplace listings in one click and explore all properties on a full-screen map. |

</details>

<details>
<summary><strong>Module 6: Agent Management, Invitations & Credentials (5 Requirements)</strong></summary>

> Handles onboarding agents through secure email invites, verifying PRC/DHSUD licenses, managing teams and permissions, and transferring portfolios safely.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-6.1` | Single-Use Agent Invitations | Broker, Invited Agent | Brokers can invite agents by email using secure one-time links (with email delivery tracking) that expire after 72 hours. |
| `FR-6.2` | Agent Roster & Permissions | Broker | Brokers can view, filter, and edit agent profiles, teams, branches, permissions, and account status (Active or Suspended). |
| `FR-6.3` | PRC / DHSUD License Verification | Agent, Broker | Agents can upload license documents, and brokers can verify or reject them (with automated email updates) before agents can handle listings. |
| `FR-6.4` | Availability & Online Status | Agent, Broker | The system tracks agent working hours, blackout dates, and online presence to guide lead routing and viewing schedules. |
| `FR-6.5` | Portfolio & Team Transfers | Broker | Brokers can safely transfer an agent's properties and active leads to another agent with automatic rollback if anything fails. |

</details>

<details>
<summary><strong>Module 7: Inquiries, Messaging & AI Live Chat (5 Requirements)</strong></summary>

> Captures buyer questions, connects buyers and agents in real time, summarizes long chats with AI, and supports public AI chat with live-agent handoff plus Email/WhatsApp follow-ups.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-7.1` | Inquiry Submission & Routing | Public Visitor, Client, Broker | Buyers can send inquiries on any property, and leads are automatically routed to the assigned or available agent. |
| `FR-7.2` | Live Messaging & Private Notes | Client, Agent, Broker | Buyers and staff can chat in real time inside an inquiry thread, while staff can leave private internal notes hidden from buyers. |
| `FR-7.3` | AI Inquiry Summaries | Agent, Broker | Staff can generate a quick AI summary of long buyer conversations to see preferences and next steps at a glance. |
| `FR-7.4` | Public AI Chat & Live Handoff | Public Visitor, Buyer, Agent | Visitors can ask property questions in the website chat widget and request a smooth handoff to a live online agent. |
| `FR-7.5` | Email & WhatsApp Follow-Ups | Agent, Broker | Authorized staff can send email or WhatsApp follow-up messages tied directly to a buyer's inquiry. |

</details>

<details>
<summary><strong>Module 8: Appointments & Viewing Calendar (4 Requirements)</strong></summary>

> Coordinates property viewing bookings, confirmations, rescheduling, cancellations, and role-specific calendars without double-booking.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-8.1` | Schedule Property Viewing | Client, Agent, Broker | Users can request a property viewing date and time based on the assigned agent's open slots, blocking double-bookings. |
| `FR-8.2` | Confirm, Reschedule & Cancel | Client, Agent, Broker | Participants can confirm, reschedule, mark completed, or cancel viewings, with automatic updates sent to both sides. |
| `FR-8.3` | Public Approval Link | Client, Agent | Recipients can approve or respond to a viewing request directly from a dedicated appointment approval link. |
| `FR-8.4` | Role-Scoped Viewing Calendar | Client, Agent, Broker | Each user sees a clean calendar of upcoming and past viewings scoped to their own bookings (or their whole team for brokers). |

</details>

<details>
<summary><strong>Module 9: Sales Pipeline & Commissions (4 Requirements)</strong></summary>

> Tracks property deals from reservation to closing, calculates broker and agent commission splits, and monitors sales targets.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-9.1` | Deal & Conveyance Logging | Broker | Brokers can record sales linked to a property, buyer, and agent, and move deals from Reservation to Financing to Closed or Cancelled. |
| `FR-9.2` | Commission Split Calculation | Broker, Agent | The system calculates total commission and broker/agent splits accurately based on deal price and commission rates. |
| `FR-9.3` | Sales Registry & Monitoring | Broker | Brokers can filter deals by stage, date, or agent, set sales targets, and export sales records. |
| `FR-9.4` | Advanced Revenue Analytics | Broker, Super Admin | Generate monthly revenue trends, average deal sizes, and agent sales leaderboards across the brokerage. |

</details>

<details>
<summary><strong>Module 10: Sales Admin Portal & Reservation Review (5 Requirements)</strong></summary>

> Gives Sales Admins a dedicated workspace to review reservations, monitor transaction performance, generate reports, and coordinate follow-ups.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-10.1` | Sales Admin Overview Dashboard | Sales Admin, Super Admin | Sales Admins see a live summary of pending reservations, active transactions, and recent deal activity. |
| `FR-10.2` | Transaction & Reservation Review | Sales Admin, Super Admin | Sales Admins can inspect transaction details and approve, request changes on, or reject property reservations. |
| `FR-10.3` | Sales Admin Analytics | Sales Admin, Super Admin | Sales Admins can view filtered transaction performance charts and conversion trends. |
| `FR-10.4` | Sales Admin Reports | Sales Admin, Super Admin | Sales Admins can generate and review structured sales and reservation reports by date range and status. |
| `FR-10.5` | Communication & Notifications | Sales Admin, Super Admin | Sales Admins receive alerts for new reservation reviews and can coordinate follow-ups with brokers and agents. |

</details>

<details>
<summary><strong>Module 11: Dashboards, Notifications & Audit Trail (4 Requirements)</strong></summary>

> Gives every role a tailored home dashboard, real-time in-app alerts, and a tamper-proof history log of important system actions.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-11.1` | Role-Based Dashboards | Client, Agent, Broker | Each signed-in role sees a tailored home dashboard showing key numbers (saved homes, listings, leads, viewings, or sales). |
| `FR-11.2` | In-App Notification Center | Client, Agent, Broker, Sales Admin, Super Admin | Users receive instant alerts for assignments, messages, approvals, and viewings, and can mark individual or all alerts as read. |
| `FR-11.3` | Immutable Security Audit Log | Broker, Super Admin | Important actions (logins, approvals, role changes, transfers) are automatically recorded in a tamper-proof log with sensitive data scrubbed. |
| `FR-11.4` | Filtered Audit Console & Export | Super Admin (Full Console), Broker (Listing Audit) | Super Admins can search and inspect audit logs by user, event type, or keyword and export compliance reports on `/admin/audit`, while brokers can inspect listing-level audit history. |

</details>

<details>
<summary><strong>Module 12: User, Role & Session Management (11 Requirements)</strong></summary>

> Gives Super Admins full control over platform user accounts, role transitions with data-safety safeguards, credential maintenance, and live session security.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-12.1` | User Overview Stats & Role Directory | Super Admin | Super Admins can view live user summary counts and search or filter accounts by keyword, role tab (`Client`, `Agent`, `Broker`, `Sales Admin`, `Admin`), and status (`Active`, `Suspended`, `Archived`). |
| `FR-12.2` | Create Client & Practitioner Accounts | Super Admin | Super Admins can create new Client accounts or provision Broker, Agent (with supervising broker, PRC license, branch, verification status, and listing permissions), and Sales Admin accounts with optional temporary passwords. |
| `FR-12.3` | Edit Sales Admin Credentials | Super Admin | Super Admins can update a Sales Admin's full name, email address, phone number, and password directly from User Management. |
| `FR-12.4` | Broker Workspace & Agent Credential Inspection | Super Admin | Super Admins can inspect a broker's workspace summary and open an agent's license and credential drawer directly inside User Management. |
| `FR-12.5` | Inactive Account Email Correction | Super Admin | Super Admins can change the email address of any individual account that has never signed in yet, with an option to resend the welcome email and a fresh temporary password. |
| `FR-12.6` | Reason-Gated Suspend, Archive & Permanent Delete | Super Admin | Super Admins can suspend/reactivate, archive/restore, or permanently delete accounts through a confirmation modal that requires a written audit reason, prevents self-lockout, and warns about unfinished active work (with a one-click Transfer Active Work First shortcut) when suspending or archiving an Agent or Broker. |
| `FR-12.7` | Safe Role Change with Pre-Flight Check & Built-In Handoff | Super Admin | Before changing an Agent's or Broker's role, the system checks for unfinished work (active listings, open inquiries, upcoming viewings, and supervised agents) and requires transferring those open items to a verified replacement while keeping all past closed records permanently intact. |
| `FR-12.8` | Safe Agent Promotion Setup | Super Admin | When promoting an account to an Agent, the system requires assigning a Supervising Broker during the role change and sets unverified accounts to Pending Verification until their PRC/DHSUD license is approved. |
| `FR-12.9` | Automatic Session Revocation & Role-Change Notifications | Super Admin, Affected Users | Every role change requires a written audit reason, automatically signs out all active sessions for that user so new permissions apply immediately, records the transition in the audit log, and notifies affected users and receiving staff. |
| `FR-12.10` | Active Session Administration & Real-Time Live Updates | Super Admin | Super Admins can inspect all active sessions across the platform, revoke an individual session, sign out all sessions for one user, or trigger an emergency system-wide sign-out, with real-time WebSocket updates on the User Management console. |
| `FR-12.11` | Standalone Active Work Full Handoff & Buyer Viewing Alerts | Super Admin, Affected Users | Super Admins can perform a full handoff of an Agent's or Broker's active listings, open inquiries, upcoming viewings, and supervised agents to another active Broker/Agent without changing their role, keeping closed history intact, logging the audit trail, and notifying affected staff and buyers whose upcoming viewing agent changed. |
| `FR-12.12` | Office Branch Management & Specific Street Addresses | Super Admin, Public Visitor | Super Admins can create, edit, activate/deactivate, and safely delete company office branches (blocking deletion while staff are assigned) with specific street addresses, phone numbers, emails, and office hours on `/admin/branches`, and display each advisor's branch name and address to clients. |
| `FR-12.13` | Broker & Agent Branch Assignment & Reassignment | Super Admin, Broker | Super Admins can assign or move Brokers and Agents between official branches via a reason-gated confirmation modal (with an option to move supervised agents along with their broker) and record every branch move in the audit log. |

</details>

<details>
<summary><strong>Module 13: Central Data Management, Media Storage & Health (3 Requirements)</strong></summary>

> Gives Super Admins safe maintenance tools for central system datasets, Google Drive image uploads, and server health monitoring.

| Req ID | Feature | User Role | Requirement Description |
| :--- | :--- | :--- | :--- |
| `FR-13.1` | Central Data Management | Super Admin | Super Admins can inspect core system datasets and safely perform administrative data maintenance with delete confirmations. |
| `FR-13.2` | Media Upload & Streaming | Authorized Users, Public Visitor | The system validates file types and sizes (up to 10 MB), stores approved images in Google Drive, and streams them cleanly on the website. |
| `FR-13.3` | System Health Check | System, Super Admin | The server provides a quick health endpoint so monitoring tools can confirm the app and database are online. |

</details>
