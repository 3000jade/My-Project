# Agent Inquiries: Remove Mock Property Fallbacks, Unified Inquiry Details Card & Disabled Empty Buttons Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate mock property data leaking into general/unlinked inquiries on `/agent/inquiries`, unify the property preview inside the **Inquiry Details** card, and ensure **Property Summary** and **View Full Listing** are disabled whenever no real property is selected.

**Root Cause Found:**
1. `frontend/src/services/inquiryService.js` defaulted missing `property_id` to `'1'` and missing `property_title` to `'Premier Estate Portfolio Asset'`.
2. `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx` initialized `catalog` with `mockProperties`, causing fake `property_id: '1'` to match mock property `#1` even when the client never picked a property.
3. `QuickActionListingTab.jsx` rendered as a separate card below **Inquiry Details** and still showed placeholder badges/location when `hasProperty` was `false`.

**Architecture:** Frontend-only cleanup across `inquiryService.js`, `AgentInquiryQuickActionPanel.jsx`, and `QuickActionListingTab.jsx`.

**Tech Stack:** React 19, Tailwind CSS v4, `shadcn/ui`, ESLint (`design-guardrails/*`).

---

### Task 1: Stop Faking `property_id: '1'` in `inquiryService.js`

**Files:**
- Modify: `frontend/src/services/inquiryService.js`

- [ ] **Step 1: Update `normalizeInquiry` property fields**
  - Change `property_id: String(raw.property_id || raw.propertyId || '1')` to `property_id: raw.property_id || raw.propertyId ? String(raw.property_id || raw.propertyId) : null`.
  - Change `property_title: raw.property_title || raw.propertyTitle || 'Premier Estate Portfolio Asset'` to `property_title: raw.property_title || raw.propertyTitle || ''`.

---

### Task 2: Remove `mockProperties` Preload & Unify Inquiry Details Card (`AgentInquiryQuickActionPanel.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/AgentInquiryQuickActionPanel.jsx`

- [ ] **Step 1: Initialize `catalog` as `[]` instead of `mockProperties` (remove `mockProperties` import)**
  - Only populate `catalog` from real `propertyService.getProperties()` responses.
- [ ] **Step 2: Tighten `hasSelectedProperty` detection**
  - Match only when `inquiry.property_id` is truthy (or `inquiry.property_title` matches a real catalog property) AND `property_title` is not a generic placeholder (`'property inquiry'`, `'general inquiry'`, `'premier estate portfolio'`, `'premier estate portfolio asset'`).
- [ ] **Step 3: Merge `<QuickActionListingTab embedded ... />` inside the single `Inquiry Details` card**
  - Render Budget, Financing, Target Timeline, a clean divider, and `<QuickActionListingTab embedded ... />` all inside one cohesive `Inquiry Details` card.

---

### Task 3: Support `embedded` Mode & Clean Empty State (`QuickActionListingTab.jsx`)

**Files:**
- Modify: `frontend/src/components/inquiries/QuickActionListingTab.jsx`

- [ ] **Step 1: Add `embedded = false` prop**
  - When `embedded` is true, render cleanly inside the parent **Inquiry Details** card without double outer borders.
- [ ] **Step 2: Cleanly render the `No property selected` state**
  - Hide fake `Residential` / `Available` badges, fake `Metro Manila` location, and specs when `!hasProperty`.
  - Disable both **Property Summary** and **View Full Listing** buttons (`disabled`) whenever `!hasProperty`.

---

### Task 4: Verification & Knowledge Graph Update

- [ ] **Step 1: Run ESLint on all 3 modified files**
- [ ] **Step 2: Run production frontend build (`npm run build` in `frontend/`)**
- [ ] **Step 3: Update graphify knowledge graph (`graphify update .`)**
