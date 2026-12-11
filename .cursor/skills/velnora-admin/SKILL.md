---
name: velnora-admin
description: Builds and maintains the Velnora Vue 3 + Element Plus PC admin console in admin/ against the Go API. Use when changing admin views, product editing, image upload, orders, reviews, support workbench, or admin i18n.
---

# Velnora Admin (`admin/`)

PC-first Vue 3 + TypeScript + Element Plus console in `admin/` (port `5174`, proxies `/api` and `/uploads` to Go `:8080`).

## Architecture & Module Map

- `src/App.vue`: fixed `100vh` sidebar + header shell, `<el-config-provider :locale="elLocale">` for Element Plus `zh`/`en` switching
- `src/i18n.ts`: `locale`, `toggleLocale()`, `t()`, `L(zh, en)`, `statusText()`, `catText()`
- `src/api/client.ts`: centralized API client (`Authorization: Bearer <token>` from `localStorage["velnora-admin-token"]`); domain requests live in `src/api/*.ts`, exported through `src/api/index.ts`
- `src/styles.css`: standalone console layout styles (does **not** import storefront Native CSS)
- `src/views/`:
  - `Login.vue`: admin login / register (`admin` / `123456` default)
  - `Dashboard.vue`: overview stats
  - `Products.vue` & `ProductEdit.vue`: paginated catalog, multi-image editing + local upload (`<el-upload>` → `POST /api/admin/upload`), multilingual fields (`nameEn`, `seriesEn`, `summaryEn`, `noteEn`)
  - `Orders.vue`: paginated lifecycle filters, shipment details, cancellation visibility, and return review
  - `Reviews.vue`: paginated review moderation (`GET/DELETE /api/admin/reviews`)
  - `Support.vue`: 2-column live-polled customer support workbench
  - `Customers.vue`, `Admins.vue`, `Settings.vue`: paginated management tables & store settings

## Conventions

- All tables must use pagination (`el-pagination`) and keep the outer shell fixed (`height: 100vh; overflow: hidden`) so only `<el-main>` scrolls.
- Every new label or status must support `zh` and `en` via `src/i18n.ts`.
- Keep product payload fields in `src/api/types.ts` and `src/api/products.ts` strictly matched to the backend HTTP contract and store model.
- Follow `.cursor/skills/velnora-business/SKILL.md`: enter carrier and tracking number before shipment, never impersonate buyer receipt confirmation, and review return requests through explicit approve/reject actions.
- Customer password reset is admin-assisted during development. Password changes revoke existing customer sessions; never expose password hashes or echo entered passwords.
- The documented `admin` / `123456` credentials are local development defaults only. Production credentials must come from deployment secrets and must never be checked into source control.

## Business Workflows

- Product edits must preserve the backend contract, server-side validation, category identifiers, stock, and localized fields. Keep featured merchandising separate from the regular paged catalog; use the dedicated homepage featured-products endpoint when managing or displaying that selection.
- Order operations follow `.cursor/skills/velnora-business/SKILL.md`. The order list must reflect persisted state after every mutation; show cancellation only for pending orders, receipt confirmation only for shipped orders, and return review only for requested after-sales cases.
- A return approval is a decision record, not a payment refund or inventory receipt. Do not add refund or restock buttons before those workflows and backend accounting rules exist.
- Customer activity is private. Scope customer actions by the selected customer ID and do not expose auth tokens, passwords, or password hashes. Admin password resets must be explicit and invalidate customer sessions.
- Support replies must stay in the selected customer thread. Refresh the thread after sending and show delivery errors instead of silently discarding a failed reply.
- Uploads must use the admin upload API and accepted image formats/size. Keep preview cleanup and avoid treating a browser-local object URL as a persisted image URL.
- Keep API calls in `src/api/` and reusable conversions/status labels in `src/domain/`; avoid embedding endpoint construction and business rules directly in table templates.
- For new fields/actions, update `src/api/types.ts`, the matching domain/API module, i18n labels, and the relevant view together. Confirm loading, empty, permission-denied, and server-error states are represented.
