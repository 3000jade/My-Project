# Module 05: Subdivision Inventory & Interactive Lot Maps (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-05`
* **Purpose:** Allow brokers to digitize subdivision site plans into interactive vector lot maps (with AI-assisted lot detection and validation) and publish them for buyers to explore lot-by-lot availability.
* **Primary Roles:** Broker, Visitor, Buyer
* **Frontend Screens:** [BrokerSubdivisionInventory.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerSubdivisionInventory.jsx), [SubdivisionMapEditor.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/SubdivisionMapEditor.jsx), [BrokerFullViewMap.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/broker/BrokerFullViewMap.jsx), [PublicSubdivisionMap.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/public/PublicSubdivisionMap.jsx)
* **Backend Routes:** [subdivision.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/subdivision.routes.ts), [maps.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/maps.routes.ts)

---

## Role-Based Access Matrix

| Role | Create / Edit Subdivision Maps | Run AI Lot Detection | Publish Subdivision Map | View Published Public Lot Map | Use Map Geocoding / Pinning |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Visitor / Buyer / Client** | No | No | No | Yes | Read-only |
| **Agent** | Read-only | No | No | Yes | Yes |
| **Broker** | Yes | Yes | Yes | Yes | Yes |
| **Super Admin** | Yes | Yes | Yes | Yes | Yes |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-05.1** | Subdivision Inventory Management | Broker | Brokers must be able to create subdivisions, upload base site-plan images, and manage lot records (block, lot number, area, price, status). | Subdivision form and lot table in `BrokerSubdivisionInventory.jsx`. | Subdivision and child lot records persisted accurately in database. | Completeness, Correctness | Security (Integrity), Usability (Operability) | Duplicate lot identifiers within the same block are prevented; status changes save reliably. |
| **FR-05.2** | Interactive Vector Lot Map Editor | Broker | Brokers must be able to draw, move, resize, and link lot polygons over a subdivision plan using a vector canvas. | Drawing/editing gestures in `SubdivisionMapEditor.jsx`. | GeoJSON/polygon coordinates saved and mapped cleanly to lot inventory records. | Appropriateness, Correctness | Usability (Operability, Error Protection), Reliability | Invalid or self-intersecting polygons are caught by `subdivisionValidation.service.ts`. |
| **FR-05.3** | AI-Assisted Lot Detection | Broker | Brokers must be able to run AI detection on an uploaded site plan to suggest lot boundaries automatically. | Trigger AI scan on subdivision image. | Suggested lot polygons returned for broker review and refinement (`subdivisionAi.service.ts`). | Appropriateness | Performance Efficiency (Time Behaviour), Reliability (Fault Tolerance) | AI failures return graceful error messages without losing existing manual polygons. |
| **FR-05.4** | Publish & Public Interactive Lot Viewer | Broker (Publish), Visitor/Buyer (View) | Brokers must be able to publish validated subdivision maps so public visitors can pan, zoom, and click lots to inspect status, size, and price. | Broker clicks Publish; visitor opens `PublicSubdivisionMap.jsx`. | Published map renders color-coded lots; draft/unpublished subdivisions remain hidden from public. | Completeness, Correctness | Security (Confidentiality), Portability (Adaptability) | Unpublished maps return `404` publicly; published lots show accurate status and pricing. |
| **FR-05.5** | Geocoding & Full-Screen Property Map | Broker, Agent, Visitor | Users must be able to resolve addresses/coordinates (Google Maps / Nominatim) and browse clustered listings on a full-screen map. | Address search or map viewport pan in `BrokerFullViewMap.jsx` / `maps.routes.ts`. | Accurate lat/lng coordinates and clustered map pins returned. | Correctness, Appropriateness | Compatibility (Interoperability), Performance Efficiency | Fallback geocoding works cleanly; map handles large listing sets with clustering. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Reliability:** Validation rules (`subdivisionValidation.service.ts`) block broken geometry before publishing.
* **Performance Efficiency:** Marker clustering and lazy-loaded map bundles (`vendor-maps`) keep initial page load fast.
* **Compatibility:** Integrates Google Maps API, Leaflet/Geoman vector editing, and Nominatim geocoding.
