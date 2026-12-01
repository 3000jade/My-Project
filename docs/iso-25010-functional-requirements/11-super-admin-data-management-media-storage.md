# Module 11: Super Admin, Data Management & Media Storage (ISO/IEC 25010)

## Module Overview
* **Module ID:** `MOD-11`
* **Purpose:** Provide Super Admins with user/role governance, central data management tools, backend health monitoring, and secure Google Drive media upload and streaming across the platform.
* **Primary Roles:** Super Admin (plus internal System media proxy)
* **Frontend Screens:** [AdminUsersPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/super-admin/AdminUsersPage.jsx), [AdminDataManagementPage.jsx](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/frontend/src/pages/portals/super-admin/AdminDataManagementPage.jsx)
* **Backend Routes:** [admin.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/admin.routes.ts), [dataManagement.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/dataManagement.routes.ts), [drive.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/drive.routes.ts), [health.routes.ts](file:///c:/Users/Win11x64/Desktop/My%20code%20space/CP_kerby/backend/src/routes/health.routes.ts)

---

## Role-Based Access Matrix

| Role | Manage Users & Roles | Data Management & Exports | Upload Media (Authorized Scope) | Stream Public Media | Check Health Endpoint |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Visitor / Client** | No | No | Avatar only | Yes | Yes |
| **Agent / Broker** | No | No | Property / Credential docs | Yes | Yes |
| **Super Admin** | Yes | Yes | Yes | Yes | Yes |

---

## Functional Requirements (ISO/IEC 25010)

| FR ID | Function | Authorized Role(s) | Functional Requirement | Input / Trigger | Expected Output / Result | ISO 25010 Functional Suitability | ISO 25010 Supporting Quality | Verification Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-11.1** | User & Role Administration | Super Admin | Super Admins must be able to search users, inspect account details, change user roles, and activate or deactivate accounts. | Admin actions in `AdminUsersPage.jsx` (`admin.routes.ts`). | User role/status updated immediately and logged for accountability. | Completeness, Correctness | Security (Authenticity, Accountability, Integrity) | Non-admin requests to `/api/admin/*` return `403`; role updates persist cleanly. |
| **FR-11.2** | Central Data Management | Super Admin | Super Admins must be able to inspect core system datasets, manage records, and perform structured data maintenance tasks safely. | Table actions in `AdminDataManagementPage.jsx` (`dataManagement.routes.ts`). | Clean, validated dataset reads and controlled administrative updates. | Completeness, Appropriateness | Security (Integrity), Usability (Error Protection) | Destructive actions require explicit confirmation dialogs. |
| **FR-11.3** | Google Drive Media Upload & Streaming | Authorized Users (Upload), Public (Read approved media) | The system must validate file MIME types and size limits (`<= 10 MB`), upload approved media to Google Drive, and stream images cleanly via `/api/drive/media/:id`. | Multipart file upload or media GET request (`drive.routes.ts`). | Safe internal media URL returned and streamed with proper content-type headers. | Completeness, Correctness | Security (Integrity), Performance Efficiency (Resource Utilization), Compatibility | Oversized files or disallowed MIME types return `400`; Google Drive errors degrade gracefully (`googleDrive.service.test.ts`). |
| **FR-11.4** | System Health & Readiness Check | System / Monitoring / Super Admin | The backend must expose a lightweight health check endpoint reporting API and database readiness. | `GET /api/health`. | JSON health payload returned with `200` when healthy. | Appropriateness, Correctness | Reliability (Availability), Maintainability (Analysability) | Health endpoint responds quickly without requiring authentication. |

---

## ISO/IEC 25010 Quality Attributes Summary
* **Security:** Strict `requireRole(['admin'])` enforcement on user and data management routes; MIME/size validation on all file uploads.
* **Reliability:** Health checks and Google Drive error handling keep the platform observable and resilient.
* **Maintainability:** Clean controller/service separation across `admin`, `dataManagement`, `googleDrive`, and `health`.
