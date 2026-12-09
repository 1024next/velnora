---
name: velnora-admin
description: Builds the Velnora Vue admin console in admin/ against the Go API. Use when changing 管理后台, admin pages, product editing, order status, or the admin login.
---

# Velnora admin

PC-first Vue 3 + Element Plus console in `admin/`. Dev server port `5174` (Docker also serves it on `5174`). It proxies `/api` to the Go server on `:8080`.

Login/register (`POST /api/admin/login`, `POST /api/admin/register`) stores the session token in `localStorage` under `velnora-admin-token` and sends `Authorization: Bearer <token>`. Default admin account: `admin` / `123456`.

## Styling & Layout

- Uses **Element Plus** (`element-plus`, `@element-plus/icons-vue`, Chinese locale `zh-cn`) and standalone layout styles in `admin/src/styles.css`.
- Does **not** import the storefront's Native design system (`frontend/src/styles/`).
- Standard PC admin shell: fixed dark left sidebar (`el-aside` + `el-menu`), top header bar (`el-header`), wide content area (`el-main`) with `el-table`, `el-card`, `el-form`, and `el-drawer`.

## Screens

- `src/views/Login.vue`: centered card with login / register tabs.
- `src/views/Products.vue`: stat cards, search + category filter, `el-table` catalog list, delete popconfirm.
- `src/views/ProductEdit.vue`: two-column `el-form` for creating and editing products.
- `src/views/Orders.vue`: status filter, `el-table` order list, `el-drawer` detail with status switch.
- `src/api.ts`: single place that calls the API.

Keep field names aligned with `backend/internal/store/store.go`. A new product field must be accepted by the Go struct or `DisallowUnknownFields` will reject the save.
