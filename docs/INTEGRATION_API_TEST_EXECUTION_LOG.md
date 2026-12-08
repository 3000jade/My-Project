# Human Shelter Realty — Integration and API Test Execution Log

Click any module below to expand or collapse its API & integration test cases.

**Columns:** `Test ID` · `Linked Req.` · `Endpoint / Integration Boundary` · `Request / Test Input` · `Expected Result (Status & State)` · `Actual Result` · `Status`

---

## Quick Test Overview

| # | Module | Linked Reqs | Total Tests | Status Summary |
| :---: | :--- | :---: | :---: | :--- |
| 1 | Content Management Module | `FR-1.1` – `FR-1.14` | 14 |  |
| 2 | Authentication, Sessions & Profiles | `FR-2.1` – `FR-2.7` | 7 |  |
| 3 | Public Website & Property Discovery | `FR-3.1` – `FR-3.6` | 6 |  |
| 4 | Property Listings & Approval Workflow | `FR-4.1` – `FR-4.6` | 6 |  |
| 5 | Subdivision Inventory & Interactive Lot Maps | `FR-5.1` – `FR-5.6` | 6 |  |
| 6 | Agent Management, Invitations & Credentials | `FR-6.1` – `FR-6.5` | 5 |  |
| 7 | Inquiries, Messaging & AI Live Chat | `FR-7.1` – `FR-7.5` | 5 |  |
| 8 | Appointments & Viewing Calendar | `FR-8.1` – `FR-8.4` | 4 |  |
| 9 | Sales Pipeline & Commissions | `FR-9.1` – `FR-9.4` | 4 |  |
| 10 | Sales Admin Portal & Reservation Review | `FR-10.1` – `FR-10.5` | 5 |  |
| 11 | Dashboards, Notifications & Audit Trail | `FR-11.1` – `FR-11.4` | 4 |  |
| 12 | Super Admin, Data Management & Media Storage | `FR-12.1` – `FR-12.4` | 4 |  |
| | **Total** | **70 Reqs** | **70** |  |

---

<details>
<summary><strong>Module 1: Content Management Module (14 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-1.1` | `FR-1.1` | `PATCH /api/cms/admin/contents/:id` | Super Admin token + updated homepage title, summary, and banner `media_url` | `200 OK`; homepage content record updated in DB without modifying source code |  |  |
| `IT-1.2` | `FR-1.2` | `GET /api/cms/admin/preview/:type` | Super Admin token + `?type=banner` (or `page`) with staged draft | `200 OK`; returns draft overlay preview with `Cache-Control: no-store` while public data stays unchanged |  |  |
| `IT-1.3` | `FR-1.3` | `POST /api/cms/admin/contents` & `PATCH /api/cms/admin/contents/:id` | Super Admin token + `content_type: "page"` (`slug: "about-us"`), `staff`, `partner`, or `award` payload | `201 Created` / `200 OK`; About Us story, team, partner, or award record saved in DB |  |  |
| `IT-1.4` | `FR-1.4` | `PATCH /api/cms/admin/contents/:id` (`about-us`) | Super Admin token + Mission and Vision text fields on About Us record | `200 OK`; Mission and Vision fields saved and returned on public About Us fetch |  |  |
| `IT-1.5` | `FR-1.5` | `POST /api/cms/admin/contents` (`banner`) | Super Admin token + banner title, `placement`, `target_pages`, and valid `starts_at` / `ends_at` dates | `201 Created`; announcement saved; inverted dates (`ends_at <= starts_at`) rejected with `400 Bad Request` |  |  |
| `IT-1.6` | `FR-1.6` | `POST /api/cms/admin/contents/:id/publish` & `PATCH /api/cms/admin/contents/:id` | Super Admin token + publish announcement, then switch status to `DRAFT` or `ARCHIVED` | `200 OK`; announcement becomes visible publicly when `PUBLISHED` and hidden immediately when unpublished |  |  |
| `IT-1.7` | `FR-1.7` | `POST` / `PATCH` / `DELETE /api/cms/admin/contents` (`faq`) | Super Admin token + create FAQ, edit answer, then delete FAQ by ID | `201 Created`, `200 OK`, `200 OK`; FAQ lifecycle persists cleanly in DB |  |  |
| `IT-1.8` | `FR-1.8` | `PATCH /api/cms/admin/contents/:id` (`sort_order`) | Super Admin token + updated `sort_order` values on two FAQ records | `200 OK`; `GET /api/cms/public/faq` returns FAQs in the new saved order |  |  |
| `IT-1.9` | `FR-1.9` | `PATCH /api/cms/admin/contents/:id` (`contact-us` / `office`) | Super Admin token + updated official email, phone number, and office address | `200 OK`; updated contact details persisted and reflected on public contact fetch |  |  |
| `IT-1.10` | `FR-1.10` | `PATCH /api/cms/admin/contents/:id` (`contact-us`) | Super Admin token + social media URLs (Facebook, Instagram, LinkedIn, etc.) | `200 OK`; valid social URLs saved and returned publicly; invalid URLs rejected with `400 Bad Request` |  |  |
| `IT-1.11` | `FR-1.11` | `POST /api/cms/admin/upload` (Google Drive Boundary) | Super Admin token + valid JPG/PNG/WebP (`<= 10 MB`), plus an oversized (`> 10 MB`) file test | Valid image returns `200`/`201` with `/api/drive/media/:id` URL; oversized file returns `400 Bad Request` |  |  |
| `IT-1.12` | `FR-1.12` | `POST` / `PATCH` / `DELETE /api/cms/admin/contents` (`article`) | Super Admin token + real estate guide title, unique `slug`, and body content | `201 Created` / `200 OK`; guide article saved and retrievable via `GET /api/cms/public/article/:slug` |  |  |
| `IT-1.13` | `FR-1.13` | `POST /api/cms/admin/contents/:id/publish` & `/discard` | Super Admin token + save staged draft, test `/discard`, then re-edit and call `/publish` | `200 OK`; `/discard` clears `payload.draft` without touching live content; `/publish` promotes draft to live |  |  |
| `IT-1.14` | `FR-1.14` | `GET /api/cms/public/:type` & `GET /api/cms/admin/contents` | Public (no auth token) reads `/public/banner`; Client/Agent token calls `/admin/contents` | Public read returns `200 OK` with `PUBLISHED` items only; non-admin `/admin/*` call returns `401`/`403` |  |  |

</details>

<details>
<summary><strong>Module 2: Authentication, Sessions & Profiles (7 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-2.1` | `FR-2.1` | `POST /api/auth/register` & `POST /api/auth/login` (Supabase Auth) | Valid email + strong password; second test with wrong password | Valid login returns `200 OK` with session token & role; invalid password returns `401 Unauthorized` |  |  |
| `IT-2.2` | `FR-2.2` | `POST /api/auth/google` (Google Identity Boundary) | Valid Google ID credential token; second test with tampered/expired token | Valid token returns `200 OK` and links/creates profile; invalid token returns `401 Unauthorized` |  |  |
| `IT-2.3` | `FR-2.3` | `POST /api/auth/verify-otp` (OTP / Email Boundary) | Valid 6-digit OTP code; second test with expired or already-used OTP | Valid OTP returns `200 OK` and marks email verified; expired/reused OTP returns `400`/`401` |  |  |
| `IT-2.4` | `FR-2.4` | `POST /api/auth/forgot-password` & `POST /api/auth/reset-password` | Registered email for reset request, then valid reset token + new password | `200 OK`; password updated in Auth provider and old reset token invalidated |  |  |
| `IT-2.5` | `FR-2.5` | `GET /api/admin/users` & Session Guard Middleware | Client token calling admin route; expired/idle (>15 min) session token calling protected route | Unauthorized role returns `403 Forbidden`; expired session returns `401 Unauthorized` |  |  |
| `IT-2.6` | `FR-2.6` | `GET /api/profile` & `PUT /api/profile` | Signed-in user token + updated full name, phone, notification flags (and attempt to pass `role: "admin"`) | `200 OK`; allowed profile fields saved in `profiles` table; role escalation ignored or rejected |  |  |
| `IT-2.7` | `FR-2.7` | `PUT /api/profile` (`ui_preferences`) | Broker token + `{ ui_preferences: { density: "comfortable" } }` | `200 OK`; preference persisted in `profiles.ui_preferences` and returned on next `GET /api/profile` |  |  |

</details>

<details>
<summary><strong>Module 3: Public Website & Property Discovery (6 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-3.1` | `FR-3.1` | `GET /api/cms/public/banner` & `GET /api/properties` | Anonymous visitor request for homepage banners and featured published listings | `200 OK`; only `PUBLISHED` banners and active public listings returned (zero drafts) |  |  |
| `IT-3.2` | `FR-3.2` | `GET /api/properties` & `GET /api/properties/count` | Query params: `?city=Makati&minPrice=5000000&maxPrice=15000000&bedrooms=2` | `200 OK`; returned listings and count match every active filter criterion |  |  |
| `IT-3.3` | `FR-3.3` | `GET /api/properties` (Bounds) & `GET /api/maps/places/autocomplete` | Map viewport bounds (`north`, `south`, `east`, `west`) + autocomplete `?input=BGC` | `200 OK`; only listings inside bounds returned; autocomplete returns Philippine place suggestions |  |  |
| `IT-3.4` | `FR-3.4` | `GET /api/properties/:id`, `GET /api/maps/commute`, `GET /api/maps/streetview/metadata` | Valid published property ID + property lat/lng coordinates | `200 OK`; listing details, commute times, and Street View availability returned without private remarks |  |  |
| `IT-3.5` | `FR-3.5` | `POST /api/valuations/estimate` | Valid property type, city, floor/lot area, and bedrooms; second test with negative numbers | Valid payload returns `200 OK` with estimated price range; invalid values return `400 Bad Request` |  |  |
| `IT-3.6` | `FR-3.6` | `GET /api/cms/public/page/:slug` & `POST /api/inquiries` | Fetch `about-us` / `contact-us` pages + submit general contact inquiry form | `200 OK` for public pages; `201 Created` for valid contact inquiry |  |  |

</details>

<details>
<summary><strong>Module 4: Property Listings & Approval Workflow (6 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-4.1` | `FR-4.1` | `POST /api/properties` | Broker token + valid multi-step listing payload (type, PSGC location, price, specs, media) | `201 Created`; property persisted in DB with canonical attributes; invalid price returns `400 Bad Request` |  |  |
| `IT-4.2` | `FR-4.2` | `GET /api/properties` & `PATCH /api/properties/:id/status` | Broker token + status transition (`available` → `pending` / `sold`) | `200 OK`; status updated in DB and reflected on public catalog visibility |  |  |
| `IT-4.3` | `FR-4.3` | `PATCH /api/properties/:id/assign` & Agent Confirm Endpoint | Broker assigns verified agent; agent accepts assignment; test assigning unverified agent | Verified assignment succeeds (`200 OK`) and logs acceptance; unverified agent rejected (`400`/`403`) |  |  |
| `IT-4.4` | `FR-4.4` | `PUT /api/properties/:id` & Broker Approval Endpoint | Agent submits edit on assigned property; broker approves or rejects edit | Agent edit held as pending approval (live listing unchanged); broker approval applies update (`200 OK`) |  |  |
| `IT-4.5` | `FR-4.5` | `GET /api/properties/:id` (Public vs. Broker/Agent RLS) | Fetch same listing as anonymous visitor vs. authenticated broker | Public response returns `200 OK` with lockbox codes, seller contact, and private remarks stripped/null |  |  |
| `IT-4.6` | `FR-4.6` | Saved Properties Endpoints (`POST` / `GET` / `DELETE`) | Client token bookmarks a property, lists saved homes, then removes bookmark | `200`/`201`; saved list stays scoped strictly to the signed-in client account |  |  |

</details>

<details>
<summary><strong>Module 5: Subdivision Inventory & Interactive Lot Maps (6 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-5.1` | `FR-5.1` | `POST /api/subdivisions` & `PUT /api/subdivisions/:id/lots` | Broker token + subdivision metadata, site-plan image, and Block/Lot records (plus duplicate Block+Lot test) | Valid records return `201`/`200`; duplicate Block+Lot in same subdivision rejected (`409`/`400`) |  |  |
| `IT-5.2` | `FR-5.2` | `PUT /api/subdivisions/:id/lots` (Vector Geometry) | Broker token + polygon coordinates linked to lot records (draft autosave) | `200 OK`; vector polygons persisted in draft state without altering live published snapshot |  |  |
| `IT-5.3` | `FR-5.3` | `POST /api/subdivisions/:id/ai-detect` (Groq Vision AI Boundary) | Broker token + subdivision plan image crop / auto-layout request | `200 OK`; returns candidate polygons flagged `is_verified: false`; AI outage degrades gracefully without data loss |  |  |
| `IT-5.4` | `FR-5.4` | `POST /api/subdivisions/:id/publish` & `/rollback` | Broker tries to publish with unverified AI lot or self-intersecting polygon; then fixes and publishes + rolls back | Invalid publish blocked with `422 Unprocessable Entity`; valid publish creates immutable version snapshot (`200 OK`) |  |  |
| `IT-5.5` | `FR-5.5` | `GET /api/subdivisions/:id/public-map` | Anonymous visitor requests published subdivision map vs. unpublished draft subdivision | Published map returns `200 OK` with verified lot snapshot; unpublished draft returns `404 Not Found` |  |  |
| `IT-5.6` | `FR-5.6` | `POST /api/subdivisions/:id/bulk-listings` & `GET /api/maps/geocode` | Broker selects verified lots for 1-click listing generation + geocodes subdivision address | `201`/`200`; marketplace listings created linked to lot records; geocode returns accurate `lat`/`lng` |  |  |

</details>

<details>
<summary><strong>Module 6: Agent Management, Invitations & Credentials (5 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-6.1` | `FR-6.1` | `POST /api/invitations` & `GET /api/invitations/validate/:token` (Gmail Boundary) | Broker creates invite email; two concurrent requests attempt to claim the same token | Invite returns `201 Created` with `delivery_status`; only 1 claim succeeds and replay returns `400`/`409` |  |  |
| `IT-6.2` | `FR-6.2` | `GET /api/agents` & `PUT /api/agents/:id` | Broker updates agent team/permissions; agent tries to self-escalate `can_create_listings` | Broker update returns `200 OK`; agent self-escalation blocked (`403 Forbidden` or stripped) |  |  |
| `IT-6.3` | `FR-6.3` | `POST /api/agent-credentials/upload` & Broker Verify Endpoint | Agent uploads PRC/DHSUD document; broker marks `VERIFIED` or `REJECTED` with remarks | Document stored (`201 Created`); status updated (`200 OK`), eligibility synced, and email notification sent |  |  |
| `IT-6.4` | `FR-6.4` | `PUT /api/agents/:id/availability` & `POST /api/agents/me/presence` | Agent updates working hours/blackout dates and sends presence heartbeat | `200 OK`; availability schedule and online status persisted for routing and booking checks |  |  |
| `IT-6.5` | `FR-6.5` | `POST /api/agents/:id/transfer` (Multi-Table Rollback) | Broker transfers properties & leads from Agent A to Agent B (including simulated mid-transfer DB error) | Normal transfer returns `200 OK` + audit log; simulated failure triggers compensating rollback with zero partial state |  |  |

</details>

<details>
<summary><strong>Module 7: Inquiries, Messaging & AI Live Chat (5 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-7.1` | `FR-7.1` | `POST /api/inquiries` | Public visitor or Client submits property inquiry with contact details and message | `201 Created`; inquiry persisted, linked to property, routed to assigned agent, and notification triggered |  |  |
| `IT-7.2` | `FR-7.2` | `POST /api/inquiries/:id/messages` & SSE Stream | Client and Agent post live messages; Agent adds internal note; Client fetches thread | `201`/`200`; live message streams via SSE; Client response strictly excludes private internal notes |  |  |
| `IT-7.3` | `FR-7.3` | `POST /api/inquiries/:id/summary` (AI Summary Boundary) | Agent/Broker token requests summary for an active inquiry thread | `200 OK`; structured client preference summary returned and saved (graceful fallback if AI unavailable) |  |  |
| `IT-7.4` | `FR-7.4` | `POST /api/chat` (AI Guardrails & Live Handoff) | Visitor sends property question, prompt-injection test, and "Talk to Agent" handoff request | Property query answered (`200 OK`); off-topic/injection blocked; handoff routes to online agent |  |  |
| `IT-7.5` | `FR-7.5` | `POST /api/mail/*` & `POST /api/whatsapp/send` (Gmail / WhatsApp Boundary) | Agent/Broker sends follow-up email or WhatsApp alert tied to inquiry; test invalid recipient | Valid send returns `200 OK` and logs event; invalid recipient rejected with `400 Bad Request` |  |  |

</details>

<details>
<summary><strong>Module 8: Appointments & Viewing Calendar (4 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-8.1` | `FR-8.1` | `POST /api/appointments` | Client books open viewing slot; second test attempts past date or overlapping agent slot | Open slot returns `201 Created`; past date or double-booked slot rejected (`400`/`409`) |  |  |
| `IT-8.2` | `FR-8.2` | `PATCH /api/appointments/:id` | Assigned Agent confirms/reschedules/cancels; unrelated user tries to alter same booking | Participant update returns `200 OK` + notification; unrelated user receives `403 Forbidden` |  |  |
| `IT-8.3` | `FR-8.3` | `GET /api/appointments/approve/:token` & `POST` Approval | Valid approval token opened and confirmed; second test with expired/invalid token | Valid token returns `200 OK` and updates appointment status; invalid token returns `400`/`404` |  |  |
| `IT-8.4` | `FR-8.4` | `GET /api/appointments` & `GET /api/appointments/agent-schedule/:agentId` | Client, Agent, and Broker each fetch their appointment feed | `200 OK`; Client sees own only, Agent sees assigned only, Broker sees full team schedule |  |  |

</details>

<details>
<summary><strong>Module 9: Sales Pipeline & Commissions (4 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-9.1` | `FR-9.1` | `POST /api/sales` & `PUT /api/sales/:id` | Broker creates deal linked to property, buyer, and agent, then advances stage (`Reservation` → `Closed`) | `201 Created` / `200 OK`; deal stage timestamps saved; negative price rejected with `400 Bad Request` |  |  |
| `IT-9.2` | `FR-9.2` | `POST /api/sales` (Commission Engine) | Deal price + gross commission rate + broker/agent split percentages (plus test where split > 100%) | Exact commission amounts stored (`201 Created`); split exceeding 100% rejected with `400 Bad Request` |  |  |
| `IT-9.3` | `FR-9.3` | `GET /api/sales`, `GET /api/sales/monitoring`, `PUT /api/sales/targets` | Broker filters sales by stage/date/agent and saves monthly sales target | `200 OK`; filtered deals, totals, and updated target values returned accurately |  |  |
| `IT-9.4` | `FR-9.4` | `GET /api/sales/pipeline-metrics` | Broker/Admin requests monthly revenue trends, average deal size, and agent leaderboard | `200 OK`; aggregated metrics match sum of closed deals in DB |  |  |

</details>

<details>
<summary><strong>Module 10: Sales Admin Portal & Reservation Review (5 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-10.1` | `FR-10.1` | `GET /api/sales-admin/overview` | Sales Admin token vs. Client/Agent token | Sales Admin receives `200 OK` with live reservation/transaction KPIs; non-authorized role gets `403 Forbidden` |  |  |
| `IT-10.2` | `FR-10.2` | `GET /api/sales-admin/transactions/:id` & `PATCH /api/sales-admin/transactions/:id/review` | Sales Admin inspects transaction and submits review decision (`approve` / `request_changes` / `reject`) | `200 OK`; reservation status updated in DB and review remarks recorded |  |  |
| `IT-10.3` | `FR-10.3` | `GET /api/sales-admin/analytics` | Sales Admin token + date range / status query params | `200 OK`; returns validated transaction performance and conversion metrics |  |  |
| `IT-10.4` | `FR-10.4` | `GET /api/sales-admin/reports` | Sales Admin token + report filter query params | `200 OK`; returns structured sales and reservation report dataset |  |  |
| `IT-10.5` | `FR-10.5` | `GET /api/notifications` & `POST /api/inquiries/:id/messages/read` | Sales Admin receives reservation review notification and marks messages/alerts read | `200 OK`; unread count decrements and read state persists |  |  |

</details>

<details>
<summary><strong>Module 11: Dashboards, Notifications & Audit Trail (4 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-11.1` | `FR-11.1` | `GET /api/dashboard/*` | Client, Agent, and Broker tokens each request their portal dashboard summary | `200 OK`; each role receives accurate, role-scoped KPIs matching underlying DB rows |  |  |
| `IT-11.2` | `FR-11.2` | `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/mark-all-read` | Signed-in user fetches unread count, marks one read, then marks all read | `200 OK`; notifications scoped strictly to `req.user.id` and unread badge updates to `0` |  |  |
| `IT-11.3` | `FR-11.3` | `PATCH /api/audit-events/:id` & `DELETE /api/audit-events/:id` (Immutability Guard) | Admin/Broker attempts to edit or delete an existing audit log entry | `403 Forbidden`; audit record remains completely unchanged and sensitive fields stay scrubbed |  |  |
| `IT-11.4` | `FR-11.4` | `GET /api/audit-events` & `GET /api/audit-events/export` | Broker/Admin filters audit logs by actor/event type and exports compliance package | `200 OK`; filtered logs returned; export succeeds and appends a self-auditing `audit.exported` entry |  |  |

</details>

<details>
<summary><strong>Module 12: Super Admin, Data Management & Media Storage (4 Tests)</strong></summary>

| Test ID | Linked Req. | Endpoint / Integration Boundary | Request / Test Input | Expected Result (Status & State) | Actual Result | Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| `IT-12.1` | `FR-12.1` | `GET /api/admin/users`, `PATCH /api/admin/users/:id/role`, `PATCH /api/admin/users/:id/status` | Super Admin updates user role and account status; non-admin attempts same call | Super Admin succeeds (`200 OK`) and logs audit event; non-admin blocked with `403 Forbidden` |  |  |
| `IT-12.2` | `FR-12.2` | `GET` / `PATCH` / `DELETE /api/data-management/*` | Super Admin queries system dataset and performs controlled maintenance action | `200 OK`; validated dataset returned/updated; non-admin blocked with `403 Forbidden` |  |  |
| `IT-12.3` | `FR-12.3` | `POST /api/drive/upload` & `GET /api/drive/media/:id` (Google Drive Boundary) | Upload valid image (`<= 10 MB`), upload disallowed MIME/oversized file, and stream uploaded media ID | Valid upload returns `200`/`201`; bad file returns `400 Bad Request`; media streams cleanly with proper `Content-Type` |  |  |
| `IT-12.4` | `FR-12.4` | `GET /api/health` | Unauthenticated health check request | `200 OK`; returns JSON payload confirming API and database readiness |  |  |

</details>
