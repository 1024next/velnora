---
name: velnora-api
description: Implements the Velnora Go API in backend/ with MySQL, Redis, local image uploads, customer auth, reviews, support chat, and Docker Compose + AWS Caddy deployment. Use when changing backend endpoints, store logic, migrations, or deployment config.
---

# Velnora API (`backend/`)

Go `net/http` API (`velnora/backend`) backed by MySQL 8.4 and Redis 7, with automatic in-memory fallback when MySQL/Redis are unavailable.

## Run & Deploy

- **Local / Docker Compose**: `docker compose up -d --build` (runs `mysql`, `redis`, `backend` on `:8080`, `frontend` on `:5173`, `admin` on `:5174`; persists `mysql_data`, `redis_data`, `uploads_data`).
- **Nginx proxy**: Both `frontend/nginx.conf` and `admin/nginx.conf` proxy `/api/` and `/uploads/` to `http://backend:8080` with `client_max_body_size 12m;`.
- **Production HTTPS**: Caddy reverse-proxies domain traffic (`velnorashop.duckdns.org` → `:5173`, `admin.velnorashop.duckdns.org` → `:5174`).

## Module Map

- `cmd/server/main.go`: entrypoint, env loading (`PORT`, `MYSQL_DSN`, `REDIS_ADDR`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`)
- `internal/httpapi/`:
  - `server.go`: route registration & core handlers
  - `orders_auth.go`: authenticated customer order & receipt confirmation handlers
  - `upload.go`: admin image upload (`POST /api/admin/upload`, serves `/uploads/`)
- `internal/store/`:
  - `store.go`: catalog, products, orders, MySQL + Redis cache (`velnora:catalog`), transactions
  - `orders_auth.go`: user-scoped orders, `ConfirmReceipt`, `ReviewEligibility`, idempotent column migrations
  - `auth.go` / `customer_auth.go`: admin & customer bcrypt auth + Redis/memory sessions
  - `reviews.go`: purchase-and-receipt-gated product reviews
  - `support.go`: persisted customer support threads & messages
- `migrations/001_init.sql`: full schema (`shop_settings`, `products`, `orders`, `order_items`, `admin_users`, `customers`, `product_reviews`, `support_messages`)

## Key Business Rules

- `POST /api/orders` requires customer auth (`Authorization: Bearer <token>`), runs in a MySQL transaction with `SELECT ... FOR UPDATE`, ignores client prices, and invalidates `velnora:catalog`.
- `POST /api/orders/{id}/confirm` transitions `shipped` → `done`.
- `GET /api/products/{id}/review-eligibility` & `POST /api/products/{id}/reviews` enforce purchase + receipt before reviewing.
- `GET/POST /api/support/messages` & `/api/admin/support/*` persist customer support chat in MySQL.
- `POST /api/admin/upload` validates image type/size (≤ 10MB) and writes to `/app/uploads` (mounted as `uploads_data` volume in Docker).
- Keep Go JSON struct fields aligned with `admin/src/api.ts` and `frontend/src/types/shop.ts` (`DisallowUnknownFields` is enabled).
