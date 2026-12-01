# Module 02: Public Website & Property Discovery (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-02`
* **Purpose:** Present Human Shelter Realty to public visitors, enable property search and filtering, showcase full listing details with maps and financing tools, and capture buyer interest.
* **Primary Roles:** Visitor, Buyer (Client)
* **Frontend Screens:** [Home.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/public/Home.jsx), [PropertiesPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/public/PropertiesPage.jsx), [PropertyListingView.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/public/PropertyListingView.jsx), [AboutPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/public/AboutPage.jsx), [ContactPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/public/ContactPage.jsx), [GuidesPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/public/GuidesPage.jsx), [PrivacyPolicyPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/public/PrivacyPolicyPage.jsx), [TermsOfServicePage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/public/TermsOfServicePage.jsx)
* **Backend Routes:** [property.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/property.routes.ts), [valuation.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/valuation.routes.ts), [cms.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/cms.routes.ts)

---

## Role-Based Access Matrix

| Role | Browse Public Pages | Search & Filter Listings | Use Financing & Valuation Tools | Submit Contact Inquiry | Edit Public Page Content |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Visitor / Buyer** | Yes | Yes (Published only) | Yes | Yes | No |
| **Client** | Yes | Yes (Published only) | Yes | Yes | No |
| **Agent / Broker** | Yes | Yes | Yes | Yes | No |
| **Super Admin** | Yes | Yes | Yes | Yes | Yes (via Module 03) |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-02.1** | Homepage Brand Showcase | Visitor, Buyer | Visitors must see the homepage hero search bar, active announcement banners, featured architectural gallery, neighborhood spotlights, partners, awards, client stories, and FAQs. | Navigation to `/`. | Fully rendered homepage displaying only `PUBLISHED` CMS content and active listings. | Completeness, Appropriateness | Performance Efficiency (Time Behaviour), Portability (Adaptability) | Page loads cleanly on desktop and mobile; draft/archived banners never appear to visitors. |
| **FR-02.2** | Property Search & Filtering | Visitor, Buyer | Visitors must be able to search properties by keyword/location and filter by status, property type, price range, bedrooms, and amenities. | Search/filter controls on `/` or `/properties`. | Matching published property cards returned with accurate counts and map markers. | Completeness, Correctness | Performance Efficiency (Time Behaviour), Usability (Operability) | Applying a price or type filter returns only listings matching all active criteria. |
| **FR-02.3** | Property Listing Detail View | Visitor, Buyer | Visitors must be able to open any published listing to inspect full photo galleries, specs, location map, assigned agent card, and monthly amortization calculator. | Clicking a property card (`/properties/:id`). | Detailed property page with interactive gallery, map pin, and accurate loan calculations. | Completeness, Correctness | Usability (Learnability), Reliability (Fault Tolerance) | Missing optional fields degrade gracefully without breaking layout; calculator matches standard amortization math. |
| **FR-02.4** | Home Valuation Estimator | Visitor, Buyer | Visitors must be able to input property attributes to receive an estimated market valuation. | Valuation form submission. | Calculated price estimate range returned from `valuation.routes.ts`. | Appropriateness, Correctness | Usability (Error Protection), Performance Efficiency | Valid inputs return a consistent estimate; invalid numbers show clear validation errors. |
| **FR-02.5** | Company, Guides, Contact & Legal Pages | Visitor, Buyer | Visitors must be able to read About Us, Buyer Guides, Privacy Policy, Terms of Service, and submit a Contact inquiry. | Navigation to `/about`, `/guides`, `/contact`, `/privacy`, `/terms`. | Dynamic CMS-backed info renders accurately and contact form submits inquiries cleanly. | Completeness | Usability (Accessibility), Compatibility (Co-existence) | Legal pages prerender cleanly during build; contact form validates required fields before submit. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Performance Efficiency:** Secondary public routes are code-split via `React.lazy`, and legal pages are prerendered at build time.
* **Portability:** Responsive layouts adapt cleanly across desktop, tablet, and mobile viewports.
* **Security:** Public endpoints strictly filter out draft, archived, or unapproved listings and CMS items.
