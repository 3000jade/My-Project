# Listing Card Title Subtitle & Google Maps Street Autocomplete Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update `PropertyCard` (everywhere, including the broker Live Buyer Preview) so the bold heading shows the address/location and the subtitle below shows the Property Title, add editable Google Maps autocomplete suggestions with map-pin + PSGC auto-matching directly on `#street-address` in `ListingStepLocation`, and verify every button and function button against `DESIGN.md` Section 5.6 and live `/browser` interaction.

**Architecture:** Split the work into 5 independently testable tasks: (1) `PropertyCard` & `ListingPreviewCard` subtitle/address sync, (2) pure PSGC address-matching utility `matchPsgcLocation.js`, (3) Google Maps autocomplete dropdown + safe pin-drag `"Use pinned address"` assist in `ListingStepLocation.jsx` and `BrokerCreateListings.jsx`, (4) dedicated button & function-button audit/tests across Step 2 & `PropertyCard`, and (5) final integration, ESLint, Vite build, and live `/browser` function verification on `/broker/properties/create`.

**Tech Stack:** React 19 · Vite 8 · Tailwind CSS v4 · `shadcn/ui` (`InputGroup`, `Button`, `Alert`, `Badge`) · Vitest 5 · Testing Library · ESLint 10 (`design-guardrails/*`) · Google Maps Places/Geocode API (`mapsService`) · PSA PSGC (`phLocationService`)

**Spec:**
- Functional Requirements (`docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`): `FR-4.1` (Create & Edit Property Listings), `FR-4.2` (Listing Inventory Console)
- UI/UX Requirements (`docs/UI_UX_REQUIREMENTS_MATRIX.md`): `UX-0.5` (Button Protection Standards), `UX-0.7` (Accessibility & Touch Targets), `UX-4.1` (Listing Wizard Form Controls & Live Preview), `UX-4.2` (Location & Map Pin Selection)
- Approved Design Plan: `C:\Users\Win11x64\.gemini\antigravity\brain\2838c6c1-df83-46b9-8ed1-f92f2eae8e7e\listing_card_and_location_autocomplete_plan.md`

---

## Global Constraints

- Follow `DESIGN.md` strictly: Spruce Teal (`#0F766E`), Terracotta (`#F68E61`), Alabaster canvas (`#F8FAFC`), crisp white surfaces (`#FFFFFF`), `1px` borders (`#E2E8F0`), `8px` grid spacing, `Figtree Variable`, `tabular-nums`, and `shadcn/ui` primitives from `@/components/ui/`.
- **Button Protection Standards (`DESIGN.md` Section 5.6):**
  - Disable with a loading spinner/state during async actions to block double-clicks.
  - Require a confirmation dialog for destructive actions.
  - Keep at most one solid primary CTA per view or footer.
  - Set explicit `type="button"` on every non-submit button (including autocomplete suggestion rows and dismiss/apply chips).
  - Add `aria-label` on every icon-only button.
  - Meet `44px` (`min-h-11` / `h-11`) minimum touch targets with `gap-2` spacing.
- Zero slash-separated labels in JSX text/props (`design-guardrails/no-slash-labels`).
- All modified frontend files must pass `npx eslint` with `0` `design-guardrails/*` warnings, all Vitest suites must pass, and `npm run build` in `frontend/` must succeed.
- Run `graphify update .` after modifying code files.

---

## Review Focus

1. **Custom edits overwritten by autocomplete re-fetch:** Picking a Google Maps suggestion in `#street-address` and then editing the text (e.g., prepending `"Unit 4B, "`) must not re-open the dropdown immediately or overwrite the broker's custom text. *(Pinned to Task 3)*
2. **Pin drag overwriting custom street address:** Dragging the map pin in Card 2 triggers `mapsService.reverse(lat, lng)`; if `#street-address` already has text, it must never overwrite it automatically—instead it displays a `"Use pinned address"` + `"Dismiss"` helper banner. *(Pinned to Task 3 & Task 4)*
3. **Ambiguous or unmatched PSGC names:** Duplicate Philippine city names (`San Fernando` in Pampanga vs. La Union) and NCR cities (no province) must disambiguate cleanly using province/NCR tokens in the Google Maps string, and gracefully skip unmatched levels without breaking existing dropdown selections. *(Pinned to Task 2)*
4. **Legacy listings without `property.title`:** Public `PropertyCard` instances for older records with blank `title` must fall back to `displayLocation` so the subtitle never renders empty. *(Pinned to Task 1)*
5. **Unprotected or broken function buttons:** Every button introduced or touched in Step 2 (suggestion rows, `"Use pinned address"`, `"Dismiss"`, `"Find on Map"`, `"Next Step"`, `"Back"`, `"Save Draft"`) must have explicit `type="button"`, `44px` touch target, loading/disabled guard on async actions, and `aria-label` on icon-only buttons. *(Pinned to Task 4 & Task 5)*

---

## Failure Handling, Rollback & Failure Report

If any test, ESLint check, build, or live `/browser` check fails:
1. **Stop at the Current Task Gate:** Never start the next task while the current task's tests or lint checks fail.
2. **Root-Cause First (`systematic-debugging`):** Inspect the exact assertion failure, ESLint rule, or browser console/network trace before editing code. Never weaken assertions or disable lint rules.
3. **Safe Rollback:** Each task commits only after its verification gate passes. On an unresolvable blocker, revert uncommitted edits (`git checkout -- <files>`) to stay clean on the last passing commit and report using the template below.

```markdown
### Failure Report
- **Task & Step:** Task X, Step Y
- **Command Run:** `<exact command>`
- **Observed Error:** `<exact error output>`
- **Root Cause:** <plain-English explanation>
- **Rollback Status:** <reverted uncommitted changes / safe on last passing commit>
- **Options to Proceed:**
  1. <Recommended option>
  2. <Alternative option>
```

---

### Task 1: PropertyCard Subtitle = Property Title & ListingPreviewCard Address Sync

**Files:**
- Modify: `frontend/src/components/ui/cards/PropertyCard.jsx:89-128,342-358`
- Modify: `frontend/src/pages/portals/broker/components/property-form/ListingPreviewCard.jsx:40-70`
- Test: `frontend/tests/components/PropertyCard.subtitle.test.jsx`

**Interfaces:**
- Consumes: `formatPropertyAddressHeading` from `frontend/src/services/propertyService.js`, `formData` props in `ListingPreviewCard.jsx`.
- Produces: `PropertyCard` rendering `formatPropertyAddressHeading(property)` in `<h3>` and `property.title` (fallback `displayLocation`) in the subtitle line; `ListingPreviewCard` forwarding `address` and `barangay` into `previewProperty`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/components/PropertyCard.subtitle.test.jsx`:
```jsx
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PropertyCard from '@/components/ui/cards/PropertyCard';
import ListingPreviewCard from '@/pages/portals/broker/components/property-form/ListingPreviewCard';

vi.mock('@/hooks/useViewingList', () => ({
  default: () => ({ isInViewingList: () => false, toggleViewingList: vi.fn() }),
}));

describe('PropertyCard title subtitle & ListingPreviewCard sync', () => {
  it('renders address/location as the bold heading and property title as the subtitle', () => {
    render(
      <MemoryRouter>
        <PropertyCard
          property={{
            id: 'prop-1',
            title: 'Solana Modern 4BR Villa',
            address: '24 Acacia Avenue',
            city: 'Makati',
            state_or_province: 'Metro Manila',
            price: 18500000,
          }}
        />
      </MemoryRouter>
    );

    const heading = screen.getByRole('heading', { level: 3 });
    expect(heading.textContent).toContain('24 Acacia Avenue');
    expect(screen.getByText('Solana Modern 4BR Villa')).toBeInTheDocument();
  });

  it('falls back to displayLocation in subtitle when legacy listing has no title', () => {
    render(
      <MemoryRouter>
        <PropertyCard
          property={{
            id: 'prop-2',
            title: '',
            address: '10 Palm Drive',
            city: 'Taguig',
            state_or_province: 'Metro Manila',
            price: 12000000,
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Taguig, Metro Manila')).toBeInTheDocument();
  });

  it('syncs street address and property title live in ListingPreviewCard', () => {
    render(
      <MemoryRouter>
        <ListingPreviewCard
          formData={{
            title: 'The Grand Horizon Suite',
            address: '88 Ayala Avenue',
            city: 'Makati',
            province: 'Metro Manila',
            price: '25000000',
            property_type: 'Condominium',
          }}
          user={{ fullName: 'Marco Reyes' }}
          coverPhotoUrl=""
          currentStep={2}
          totalSteps={5}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 3 }).textContent).toContain('88 Ayala Avenue');
    expect(screen.getByText('The Grand Horizon Suite')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/components/PropertyCard.subtitle.test.jsx`
Expected: FAIL — `Solana Modern 4BR Villa` and `The Grand Horizon Suite` are not rendered in the subtitle, and `ListingPreviewCard` does not forward `address`.

- [ ] **Step 3: Implement minimal changes in `PropertyCard.jsx` and `ListingPreviewCard.jsx`**

In `frontend/src/components/ui/cards/PropertyCard.jsx`:
- Keep `propertyTitle = formatPropertyAddressHeading(property, 'Metro Manila, Philippines')` for `<h3>`.
- Add:
  ```js
  const propertyNameSubtitle =
    String(property.title || property.property_title || '').trim() || displayLocation;
  ```
- In the subtitle `<p>` (around line 353), render `{propertyNameSubtitle}` in place of `{displayLocation}`.

In `frontend/src/pages/portals/broker/components/property-form/ListingPreviewCard.jsx`:
- Add `address: formData.address || ''` and `barangay: formData.barangay || ''` to `previewProperty`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend; npx vitest run tests/components/PropertyCard.subtitle.test.jsx`
Expected: PASS (3/3 tests).

- [ ] **Step 5: Commit Task 1**

```powershell
git add frontend/src/components/ui/cards/PropertyCard.jsx frontend/src/pages/portals/broker/components/property-form/ListingPreviewCard.jsx frontend/tests/components/PropertyCard.subtitle.test.jsx
git commit -m "feat(listing-card): show property title in card subtitle and sync preview address"
```

---

### Task 2: Pure PSGC Location Matcher Utility (`matchPsgcLocation.js`)

**Files:**
- Create: `frontend/src/lib/matchPsgcLocation.js`
- Test: `frontend/tests/lib/matchPsgcLocation.test.js`

**Interfaces:**
- Consumes: `phLocationService` (`getRegions()`, `getProvinces(regionCode)`, `isProvinceApplicable(regionCode)`, `getCities({ regionCode, provinceCode })`, `getBarangays(cityCode)`).
- Produces: `export async function matchPsgcLocation(addressText, locationService = phLocationService)` returning `Promise<{ region, region_psgc_code, province, province_psgc_code, city, city_psgc_code, barangay, barangay_psgc_code } | null>`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/lib/matchPsgcLocation.test.js`:
```js
import { describe, it, expect } from 'vitest';
import { matchPsgcLocation } from '@/lib/matchPsgcLocation';
import phLocationService from '@/services/phLocationService';

describe('matchPsgcLocation', () => {
  it('matches an NCR address (Makati, Metro Manila) with empty province', async () => {
    const res = await matchPsgcLocation(
      '24 Acacia Avenue, San Lorenzo, Makati, Metro Manila, Philippines',
      phLocationService
    );
    expect(res).not.toBeNull();
    expect(res.region_psgc_code).toBe('13');
    expect(res.province_psgc_code).toBe('');
    expect(res.city.toLowerCase()).toContain('makati');
    expect(res.city_psgc_code).toBeTruthy();
  });

  it('matches a provincial city (Santa Rosa, Laguna)', async () => {
    const res = await matchPsgcLocation(
      'Nuvali Blvd, Santa Rosa, Laguna, Philippines',
      phLocationService
    );
    expect(res).not.toBeNull();
    expect(res.province.toLowerCase()).toContain('laguna');
    expect(res.city.toLowerCase()).toContain('santa rosa');
  });

  it('disambiguates duplicate city names using province (San Fernando, Pampanga vs La Union)', async () => {
    const pampanga = await matchPsgcLocation('MacArthur Hwy, San Fernando, Pampanga, Philippines', phLocationService);
    const laUnion = await matchPsgcLocation('Quezon Ave, San Fernando, La Union, Philippines', phLocationService);
    expect(pampanga?.province.toLowerCase()).toContain('pampanga');
    expect(laUnion?.province.toLowerCase()).toContain('la union');
    expect(pampanga?.city_psgc_code).not.toBe(laUnion?.city_psgc_code);
  });

  it('returns null gracefully when no Philippine city or region matches', async () => {
    const res = await matchPsgcLocation('Unknown Custom Lot 123', phLocationService);
    expect(res).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/lib/matchPsgcLocation.test.js`
Expected: FAIL — module `@/lib/matchPsgcLocation` not found.

- [ ] **Step 3: Implement `frontend/src/lib/matchPsgcLocation.js`**

Write a clean, deterministic matcher that:
- Normalizes case, accents (`normalize('NFD').replace(/[\u0300-\u036f]/g, '')`), punctuation, and `"City of "` / `"Municipality of "` / `"Brgy."` prefixes.
- Checks for explicit province matches across regions (and `"Metro Manila"` / `"NCR"` → region `'13'`).
- Searches candidate cities within the matched province/region first, or across all regions if no province was named, preferring exact segment matches.
- Lazily calls `await locationService.getBarangays(city.cityCode)` and matches any barangay name appearing in the address segments.
- Returns `{ region, region_psgc_code, province, province_psgc_code, city, city_psgc_code, barangay, barangay_psgc_code }` or `null`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend; npx vitest run tests/lib/matchPsgcLocation.test.js`
Expected: PASS (4/4 tests).

- [ ] **Step 5: Commit Task 2**

```powershell
git add frontend/src/lib/matchPsgcLocation.js frontend/tests/lib/matchPsgcLocation.test.js
git commit -m "feat(location): add PSGC auto-matcher for Google Maps formatted addresses"
```

---

### Task 3: Editable Google Maps Autocomplete on `#street-address` & Safe Pin-Drag Assist

**Files:**
- Modify: `frontend/src/pages/portals/broker/components/property-form/ListingStepLocation.jsx:80-255`
- Modify: `frontend/src/pages/portals/broker/BrokerCreateListings.jsx:220-235,670-758,1635-1665`
- Test: `frontend/tests/components/ListingStepLocation.autocomplete.test.jsx`

**Interfaces:**
- Consumes: `mapsService.autocomplete`, `mapsService.geocode`, `mapsService.reverse`, `matchPsgcLocation` (from Task 2).
- Produces: `ListingStepLocation` props `streetSuggestions`, `isStreetSearching`, `onStreetInputChange`, `onSelectStreetSuggestion`, `pinnedAddressSuggestion`, `onApplyPinnedAddress`, `onDismissPinnedAddress`; `BrokerCreateListings` handlers `handleStreetInputChange`, `handleSelectStreetSuggestion`, `handleApplyPinnedAddress`, and non-destructive `handlePinMoved`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/components/ListingStepLocation.autocomplete.test.jsx`:
```jsx
import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ListingStepLocation from '@/pages/portals/broker/components/property-form/ListingStepLocation';

function Harness({ streetSuggestions = [], pinnedAddressSuggestion = '', onSelectStreetSuggestion = vi.fn(), onApplyPinnedAddress = vi.fn(), onDismissPinnedAddress = vi.fn() }) {
  const [formData, setFormData] = useState({
    title: 'Sample Villa',
    address: '',
    property_type: 'House & Lot',
    mapPinPrivacy: 'Exact Location',
    nearbyPlacesItems: [],
  });
  return (
    <ListingStepLocation
      formData={formData}
      setFormData={setFormData}
      setIsDirty={vi.fn()}
      streetSuggestions={streetSuggestions}
      onStreetInputChange={(val) => setFormData((prev) => ({ ...prev, address: val }))}
      onSelectStreetSuggestion={(item) => {
        setFormData((prev) => ({ ...prev, address: item.description }));
        onSelectStreetSuggestion(item);
      }}
      pinnedAddressSuggestion={pinnedAddressSuggestion}
      onApplyPinnedAddress={onApplyPinnedAddress}
      onDismissPinnedAddress={onDismissPinnedAddress}
      renderMap={() => <div data-testid="mock-map" />}
    />
  );
}

describe('ListingStepLocation Google Maps Street Address autocomplete', () => {
  it('renders Google Maps suggestions under #street-address and allows customizing text after picking one', () => {
    const onSelect = vi.fn();
    render(
      <Harness
        streetSuggestions={[
          {
            placeId: 'p1',
            mainText: '24 Acacia Avenue',
            secondaryText: 'Ayala Alabang, Muntinlupa, Metro Manila',
            description: '24 Acacia Avenue, Ayala Alabang, Muntinlupa, Metro Manila',
          },
        ]}
        onSelectStreetSuggestion={onSelect}
      />
    );

    const suggestionBtn = screen.getByRole('button', { name: /24 Acacia Avenue/i });
    expect(suggestionBtn).toHaveAttribute('type', 'button');
    fireEvent.click(suggestionBtn);
    expect(onSelect).toHaveBeenCalledTimes(1);

    const input = screen.getByLabelText(/Street Address/i);
    expect(input).toHaveValue('24 Acacia Avenue, Ayala Alabang, Muntinlupa, Metro Manila');

    fireEvent.change(input, { target: { value: 'Unit 4B, 24 Acacia Avenue, Ayala Alabang' } });
    expect(input).toHaveValue('Unit 4B, 24 Acacia Avenue, Ayala Alabang');
  });

  it('shows "Use pinned address" and "Dismiss" buttons when map pin is dragged without overwriting existing text', () => {
    const onApply = vi.fn();
    const onDismiss = vi.fn();
    render(
      <Harness
        pinnedAddressSuggestion="88 Paseo de Roxas, Makati, Metro Manila"
        onApplyPinnedAddress={onApply}
        onDismissPinnedAddress={onDismiss}
      />
    );

    const applyBtn = screen.getByRole('button', { name: /Use pinned address/i });
    const dismissBtn = screen.getByRole('button', { name: /Dismiss pinned address/i });
    expect(applyBtn).toHaveAttribute('type', 'button');
    expect(dismissBtn).toHaveAttribute('type', 'button');

    fireEvent.click(applyBtn);
    expect(onApply).toHaveBeenCalledTimes(1);
    fireEvent.click(dismissBtn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/components/ListingStepLocation.autocomplete.test.jsx`
Expected: FAIL — suggestion dropdown and `"Use pinned address"` button do not exist yet.

- [ ] **Step 3: Implement autocomplete UI in `ListingStepLocation.jsx` and state/sync logic in `BrokerCreateListings.jsx`**

In `ListingStepLocation.jsx`:
- Add optional props `streetSuggestions = []`, `isStreetSearching = false`, `onStreetInputChange`, `onSelectStreetSuggestion`, `pinnedAddressSuggestion = ''`, `onApplyPinnedAddress`, `onDismissPinnedAddress`.
- Wire `#street-address` `onChange` to call `onStreetInputChange ? onStreetInputChange(e.target.value) : updateField({ address: e.target.value })`, and show a subtle `Loader2 animate-spin` indicator while `isStreetSearching` is true.
- Render the Google Maps suggestion list right below `#street-address` when `streetSuggestions.length > 0`, with each row as `<button type="button" className="w-full min-h-11 px-3 py-2 ...">`.
- Render a compact `Alert` / helper strip when `pinnedAddressSuggestion` is set, with `<Button type="button" size="sm" variant="outline" onClick={onApplyPinnedAddress}>Use pinned address</Button>` and `<Button type="button" size="sm" variant="ghost" aria-label="Dismiss pinned address" onClick={onDismissPinnedAddress}>...</Button>`.

In `BrokerCreateListings.jsx`:
- Add `streetSuggestions`, `isStreetSearching`, `pinnedAddressSuggestion`, and `skipNextStreetSearchRef`.
- Add debounced (300ms) `useEffect` calling `mapsService.autocomplete(address, 'ph')` when `currentStep === 2` and `!skipNextStreetSearchRef.current`.
- Implement `applyPsgcMatch(addressText)` using `matchPsgcLocation(addressText, phLocationService)` that populates matched `region`, `province`, `city`, `barangay` fields + `geoProvinces`, `geoCities`, `geoBarangays` without clearing unrelated fields.
- Implement `handleSelectStreetSuggestion(item)`: sets `skipNextStreetSearchRef.current = true`, fills `formData.address` (truncated to `160` chars), resolves coordinates (`item.latitude/longitude` or `mapsService.geocode`), updates `latitude`/`longitude`/`mapSearchQuery`, clears `streetSuggestions`, and runs `applyPsgcMatch`.
- Update `handlePinMoved(pos)`: when `mapsService.reverse(pos[0], pos[1])` returns `formattedAddress`, auto-fill `formData.address` + `applyPsgcMatch` if `formData.address` is empty; otherwise set `pinnedAddressSuggestion` so custom text is never overwritten.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend; npx vitest run tests/components/ListingStepLocation.autocomplete.test.jsx`
Expected: PASS (2/2 tests).

- [ ] **Step 5: Commit Task 3**

```powershell
git add frontend/src/pages/portals/broker/components/property-form/ListingStepLocation.jsx frontend/src/pages/portals/broker/BrokerCreateListings.jsx frontend/tests/components/ListingStepLocation.autocomplete.test.jsx
git commit -m "feat(location): add editable Google Maps autocomplete and PSGC auto-matching on street address"
```

---

### Task 4: Verify All Buttons & Function Buttons (`DESIGN.md` Section 5.6 Audit & Tests)

**Files:**
- Inspect & fix any violations in:
  - `frontend/src/pages/portals/broker/components/property-form/ListingStepLocation.jsx`
  - `frontend/src/components/ui/cards/PropertyCard.jsx`
- Test: `frontend/tests/components/ListingStepLocation.buttons.test.jsx`

**Interfaces:**
- Consumes: `ListingStepLocation` props (`onGeocode`, `isGeocoding`, `onSuggestNearbyPlaces`, `onSelectAddressSuggestion`, `onSelectStreetSuggestion`, `onApplyPinnedAddress`, `onDismissPinnedAddress`).
- Produces: Automated verification that every button and function button in Step 2 satisfies `DESIGN.md` Section 5.6 (`type="button"`, disabled + loading state during async calls, `aria-label` on icon-only buttons, `min-h-11` / `h-11` touch targets, working click handlers).

- [ ] **Step 1: Write the failing/guardrail button verification test**

Create `frontend/tests/components/ListingStepLocation.buttons.test.jsx`:
```jsx
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ListingStepLocation from '@/pages/portals/broker/components/property-form/ListingStepLocation';

describe('ListingStepLocation button protection & function buttons (DESIGN.md 5.6)', () => {
  const baseProps = {
    formData: {
      title: 'Test Home',
      address: '24 Acacia Avenue',
      property_type: 'House & Lot',
      latitude: '14.5547',
      longitude: '121.0244',
      mapPinPrivacy: 'Exact Location',
      nearbyPlacesItems: [
        { id: 'n1', category: 'school', name: 'De La Salle Zobel', distanceText: '1.2 km' },
      ],
    },
    setFormData: vi.fn(),
    setIsDirty: vi.fn(),
    mapSearchQuery: 'Ayala Alabang',
    setMapSearchQuery: vi.fn(),
    onGeocode: vi.fn(),
    isGeocoding: false,
    addressSuggestions: [
      { placeId: 'm1', mainText: 'Ayala Alabang', secondaryText: 'Muntinlupa' },
    ],
    onSelectAddressSuggestion: vi.fn(),
    streetSuggestions: [
      { placeId: 's1', mainText: '24 Acacia Avenue', secondaryText: 'Muntinlupa' },
    ],
    onSelectStreetSuggestion: vi.fn(),
    pinnedAddressSuggestion: '88 Acacia Avenue, Muntinlupa',
    onApplyPinnedAddress: vi.fn(),
    onDismissPinnedAddress: vi.fn(),
    onSuggestNearbyPlaces: vi.fn().mockResolvedValue(undefined),
    renderMap: () => <div data-testid="mock-map" />,
  };

  it('ensures every non-submit button has explicit type="button"', () => {
    render(<ListingStepLocation {...baseProps} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
    for (const btn of buttons) {
      expect(btn.getAttribute('type')).toBe('button');
    }
  });

  it('disables Find on Map button while isGeocoding is true to prevent double-clicks', () => {
    const onGeocode = vi.fn();
    render(<ListingStepLocation {...baseProps} onGeocode={onGeocode} isGeocoding={true} />);
    const findBtn = screen.getByRole('button', { name: /Searching/i });
    expect(findBtn).toBeDisabled();
    fireEvent.click(findBtn);
    expect(onGeocode).not.toHaveBeenCalled();
  });

  it('ensures every icon-only button has an accessible name (aria-label)', () => {
    render(<ListingStepLocation {...baseProps} />);
    const buttons = screen.getAllByRole('button');
    for (const btn of buttons) {
      const text = (btn.textContent || '').trim();
      if (!text) {
        expect(btn.getAttribute('aria-label')).toBeTruthy();
      }
    }
  });
});
```

- [ ] **Step 2: Run test to verify current state & fix any failing button guardrails**

Run: `cd frontend; npx vitest run tests/components/ListingStepLocation.buttons.test.jsx`
Expected: Identify any button missing `type="button"` or `aria-label`, fix in `ListingStepLocation.jsx`, and re-run until PASS (3/3 tests).

- [ ] **Step 3: Commit Task 4**

```powershell
git add frontend/src/pages/portals/broker/components/property-form/ListingStepLocation.jsx frontend/tests/components/ListingStepLocation.buttons.test.jsx
git commit -m "test(location): verify button protection standards and function buttons in ListingStepLocation"
```

---

### Task 5: Final Task — Integration, Lint, Build & Live Browser Function Verification (`/browser`)

**Files:**
- Verify: `frontend/src/components/ui/cards/PropertyCard.jsx`
- Verify: `frontend/src/pages/portals/broker/components/property-form/ListingPreviewCard.jsx`
- Verify: `frontend/src/pages/portals/broker/components/property-form/ListingStepLocation.jsx`
- Verify: `frontend/src/pages/portals/broker/BrokerCreateListings.jsx`
- Verify: `frontend/src/lib/matchPsgcLocation.js`
- Update if needed: `docs/UI_UX_REQUIREMENTS_MATRIX.md`

**Interfaces:**
- Consumes: All tests from Tasks 1–4, ESLint (`design-guardrails/*`), Vite production build, and live Chrome via the `browser` subagent.
- Produces: Passing automated tests, `0` lint warnings, clean build, live `/browser` verification evidence, and updated code graph (`graphify update .`).

- [ ] **Step 1: Run all new & related Vitest suites**

Run:
```powershell
cd frontend; npx vitest run tests/components/PropertyCard.subtitle.test.jsx tests/lib/matchPsgcLocation.test.js tests/components/ListingStepLocation.autocomplete.test.jsx tests/components/ListingStepLocation.buttons.test.jsx
```
Expected: All 4 test files PASS with 0 failures.

- [ ] **Step 2: Run ESLint (`design-guardrails/*`) and Vite production build**

Run:
```powershell
cd frontend; npx eslint src/components/ui/cards/PropertyCard.jsx src/pages/portals/broker/components/property-form/ListingPreviewCard.jsx src/pages/portals/broker/components/property-form/ListingStepLocation.jsx src/pages/portals/broker/BrokerCreateListings.jsx src/lib/matchPsgcLocation.js; if ($LASTEXITCODE -eq 0) { npm run build }
```
Expected: `0` ESLint errors/warnings and Vite build exits `0`.

- [ ] **Step 3: Run Live Browser Function Verification (`/browser` subagent)**

Invoke the `browser` subagent on `http://localhost:5173/broker/properties/create` (signed in as Broker or Super Admin):
1. **Step 1 (`Details & Price`) + Live Preview Card:**
   - Type a Property Title (e.g., `"Solana Modern 4BR Villa"`) and verify the sticky **Live Buyer Preview** card shows the address/location as the bold heading and `"Solana Modern 4BR Villa"` as the subtitle underneath.
   - Click **Next Step** button to move to Step 2 (*Location*).
2. **Step 2 (`Location`) — `#street-address` Google Maps Autocomplete & Customization:**
   - Type `"Ayala Alabang"` into `#street-address`.
   - Verify the Google Maps suggestions dropdown appears.
   - Click a suggestion and verify:
     - `#street-address` fills with the selected address,
     - the **Live Buyer Preview** card's bold heading updates to that address,
     - the map pin (`Pin Set` badge + Latitude/Longitude) updates,
     - matching **Region / City / Barangay** dropdowns auto-select,
     - editing `#street-address` afterward (e.g., adding `"Unit 4B, "`) works cleanly without being overwritten.
3. **Function Buttons Verification:**
   - Verify **Find on Map**, **Show on Map** toggle options, **AI Fill Nearby** / **Add Place**, **Back**, and **Save Draft** buttons respond properly without double-firing or throwing errors.
   - Verify **0** console errors and **0** failed (`4xx`/`5xx`) network requests in Chrome DevTools.

- [ ] **Step 4: Update `graphify` knowledge graph and `docs/UI_UX_REQUIREMENTS_MATRIX.md`**

Run:
```powershell
graphify update .
```
Confirm `UX-4.1` and `UX-4.2` in `docs/UI_UX_REQUIREMENTS_MATRIX.md` accurately reflect the verified behavior.
