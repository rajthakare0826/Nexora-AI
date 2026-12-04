# Security Summary

## Issues Resolved

- **Admin Console Authentication & Passcode Removal**: Replaced hardcoded client-side admin passcodes and `sessionStorage` bypass flags with server-verified authentication in `server/store.ts` and `server.ts`. Added `/api/admin/status`, `/api/admin/session`, `/api/admin/claim` (first-run salted scrypt setup requiring at least 8 characters when `ADMIN_PASSCODE` is unset), and `/api/admin/login`, alongside cryptographic RS256 verification of Firebase Admin ID tokens restricted to the verified admin email (`rajthakare0826@gmail.com`).
- **Protected Admin & Spreadsheet Endpoints**: Added `requireAdmin` middleware across all Microsoft Excel Online (`/api/microsoft/*`), Google Sheets (`/api/google/*`), contact ticket listing (`/api/contact/submissions`), and ticket status update (`/api/contact/update-status`) endpoints so unauthenticated callers receive HTTP `401`. Masked stored OAuth client secrets in API responses (`••••••••••••••••`) and prevented placeholder strings from overwriting real secrets.
- **OAuth CSRF & Cross-Window Origin Hardening**: Replaced predictable OAuth `state` parameters with one-time, 10-minute-expiring 24-byte cryptographic state tokens bound to the requesting origin (`createOAuthState` and `consumeOAuthState`). Replaced wildcard cross-window messaging in OAuth callbacks with exact origin targeting and enforced strict `event.origin === window.location.origin` validation in `src/components/AdminDashboard.tsx`.
- **HTML/XML Injection & Output Escaping**: Applied server-side HTML escaping (`escapeHtml`) to OAuth callback error output in `server.ts`, XML cell escaping (`escapeXml`) in spreadsheet exports inside `src/components/AdminDashboard.tsx`, and `rel="noopener noreferrer"` across external links.
- **Firestore Rules Alignment & Input Validation**: Synchronized `firestore.rules` and `firebase-blueprint.json` with contact ticket statuses (`"New"`, `"In Progress"`, `"Answered"`, `"Resolved"`, `"Closed"`), enforced bounded string/list/timestamp validation on `contacts`, `activities`, and user-owned subcollections, and validated public `/api/contact` submissions with trimmed field bounds.
- **Data Persistence & Storage Isolation**: Moved server-side OAuth tokens, admin passcode hashes, and contact submission fallbacks into `server/.data/` (ignored in `.gitignore` with `0700`/`0600` permissions) and eliminated fake/mock admin metrics, random user counts, and client-side simulation timers.

## Safeguards Verified

- **Authentication Enforcement**: Unauthenticated requests to `/api/microsoft/config`, `/api/google/config`, and `/api/contact/submissions` return HTTP `401`, while pre-setup login attempts return HTTP `409` with `needsFirstRunSetup: true`.
- **Passcode & Session Token Integrity**: Passcodes shorter than 8 characters are rejected with HTTP `400`, duplicate passcode claims are rejected with HTTP `400`, invalid passcodes return HTTP `401`, and valid logins issue HMAC-SHA256-signed 12-hour session tokens (`nxa.*`) checked with constant-time comparisons.
- **OAuth Callback & Contact Validation**: Google and Microsoft OAuth callbacks reject missing or invalid `state` parameters with HTTP `400`. Empty or malformed `/api/contact` payloads return HTTP `400` before any storage or spreadsheet write occurs.
- **Firestore Security Rules Validation**: Static security analysis via ESLint passes cleanly on `firestore.rules` with zero warnings or errors.

---

## PoC Verification

All checks below were executed directly against the updated codebase and live local server (`http://localhost:3000`):

1. **Build, Type Check & Firestore Rules Checks**
   - `compile_applet` (`vite build` + `esbuild server.ts`): **Passed** — production client and server bundles compiled cleanly.
   - `lint_applet` (`tsc --noEmit`): **Passed** — zero TypeScript errors across frontend and backend modules.
   - `npx eslint firestore.rules`: **Passed** — exited with code `0` and zero findings.

2. **Live HTTP, Admin Auth & OAuth CSRF Verification (`http://localhost:3000`)**
   - `GET /`, `GET /manifest.json`, `GET /images/favicon_light.jpg`, `GET /images/favicon_dark.jpg` -> HTTP `200`.
   - `GET /api/admin/status` -> HTTP `200` (`{"envConfigured":false,"hasClaimedPasscode":false,"needsFirstRunSetup":true}`).
   - Unauthenticated `GET /api/microsoft/config`, `GET /api/google/config`, `GET /api/contact/submissions` -> HTTP `401` (`Administrator authentication is required.`).
   - `POST /api/admin/claim` with short passcode (`"123"`) -> HTTP `400`; valid passcode (`>= 8` chars) -> HTTP `200` issuing `nxa.*` bearer token; duplicate claim -> HTTP `400`.
   - `POST /api/admin/login` with wrong passcode -> HTTP `401`; valid passcode -> HTTP `200`.
   - Authenticated `GET /api/microsoft/config` and `GET /api/google/config` -> HTTP `200` with masked `clientSecret`.
   - `GET /api/google/callback?code=x&state=invalid` and `GET /api/microsoft/callback?code=x&state=invalid` -> HTTP `400` (`Invalid or expired OAuth state parameter.`).
   - `POST /api/contact` with empty/invalid fields -> HTTP `400`; valid payload -> HTTP `200`, listed via authenticated `GET /api/contact/submissions`, and updated to `"Resolved"` via authenticated `PATCH /api/contact/update-status` -> HTTP `200`. Temporary verification files were restored cleanly afterward.
