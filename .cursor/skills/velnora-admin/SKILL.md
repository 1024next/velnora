---
name: velnora-admin
description: Builds and maintains the Velnora Vue 3 + Element Plus PC admin console in admin/ against the Go API. Use when changing admin views, product editing, image upload, orders, reviews, support workbench, or admin i18n.
---

# Velnora Admin (`admin/`)

PC-first Vue 3 + TypeScript + Element Plus console in `admin/` (port `5174`, proxies `/api` and `/uploads` to Go `:8080`).

## Architecture & Module Map

- `src/App.vue`: fixed `100vh` sidebar + header shell, `<el-config-provider :locale="elLocale">` for Element Plus `zh`/`en` switching
- `src/i18n.ts`: `locale`, `toggleLocale()`, `t()`, `L(zh, en)`, `statusText()`, `catText()`
- `src/api.ts`: centralized API client (`Authorization: Bearer <token>` from `localStorage["velnora-admin-token"]`)
- `src/styles.css`: standalone console layout styles (does **not** import storefront Native CSS)
- `src/views/`:
  - `Login.vue`: admin login / register (`admin` / `123456` default)
  - `Dashboard.vue`: overview stats
  - `Products.vue` & `ProductEdit.vue`: paginated catalog, multi-image editing + local upload (`<el-upload>` → `POST /api/admin/upload`), multilingual fields (`nameEn`, `seriesEn`, `summaryEn`, `noteEn`)
  - `Orders.vue`: paginated orders, status filter, detail drawer (`pending` → `shipped` → `done`)
  - `Reviews.vue`: paginated review moderation (`GET/DELETE /api/admin/reviews`)
  - `Support.vue`: 2-column live-polled customer support workbench
  - `Customers.vue`, `Admins.vue`, `Settings.vue`: paginated management tables & store settings

## Conventions

- All tables must use pagination (`el-pagination`) and keep the outer shell fixed (`height: 100vh; overflow: hidden`) so only `<el-main>` scrolls.
- Every new label or status must support `zh` and `en` via `src/i18n.ts`.
- Keep product payload fields in `src/api.ts` strictly matched to `backend/internal/store/store.go`.
