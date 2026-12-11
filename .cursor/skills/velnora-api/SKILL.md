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
  - `server.go` + `routes_*.go`: middleware and route registration; keep handlers grouped by domain
  - `catalog.go`, `orders.go`, `account_data.go`, `auth.go`, `reviews.go`, `support.go`, `admin.go`: HTTP boundary and request/response validation
  - `orders_auth.go`: authenticated customer order & receipt confirmation handlers
  - `upload.go`: admin image upload (`POST /api/admin/upload`, serves `/uploads/`)
- `internal/store/`:
  - `store.go`: domain models, store connection, MySQL + Redis cache (`velnora:catalog:v2`), and transaction-backed order creation
  - `catalog.go`: catalog paging, product reads, dedicated featured-product query, shop data, and cache invalidation
  - `orders.go`, `orders_auth.go`, `order_workflow.go`: order creation, customer scope, receipt, cancellation/stock release, shipment, and after-sales transitions
  - `account_data.go`: addresses, cart, favorites, and in-app notices
  - `auth.go` / `customer_auth.go`: admin & customer bcrypt auth + Redis/memory sessions
  - `reviews.go`: purchase-and-receipt-gated product reviews
  - `support.go`: persisted customer support threads & messages
- `internal/store/migrations/`: embedded, numbered SQL schema/data migrations; `migrations.go` applies them and `schema_compat.go` handles legacy installations

## API and Persistence Conventions

- Keep one HTTP handler thin: decode bounded JSON, validate the request, call store logic, map domain errors to stable API errors, and return the contract documented in `API.md`.
- Keep customer and admin routes explicitly authenticated. Customer reads/mutations must be scoped by the bearer token's user ID; never accept a user ID from the request body as authority.
- Keep featured home products on `/api/home/featured-products`; `/api/products` remains the independently paged/searchable/sortable catalog. Avoid fetching the same page twice with different implicit defaults.
- Use context deadlines for database/Redis operations. Close rows before issuing more statements on the same transaction, check `rows.Err()`, and batch related reads/writes when that preserves transaction semantics.
- Order creation must use server prices, lock stock rows, persist order + lines + stock changes in one transaction, and invalidate the catalog cache after commit. Cancellation must restore stock and update status atomically and retry safely.
- Add schema changes as a new numbered migration under `internal/store/migrations/`; do not edit a migration already applied in a deployed database. Migrations should be idempotent or recorded in `schema_migrations`.
- Keep indexes aligned with actual access paths (user + created/status, order item foreign lookup, review product/status, support thread/time). Avoid adding indexes without checking write cost and query predicates.
- MySQL is the durable source of truth. In-memory fallback is for development availability, not a guarantee of persistence across restart. Redis is a cache/session aid; API behavior should remain coherent when it is unavailable.
- Keep response JSON fields synchronized with `frontend/src/types/` and `admin/src/api/types.ts`, and update `backend/API.md` when routes or semantics change.

## API Surface by Domain

- Catalog: `/api/shop`, `/api/home/featured-products`, `/api/products`, `/api/products/{id}`.
- Customer: `/api/auth/*`, `/api/addresses`, `/api/favorites`, `/api/cart`, `/api/notifications`.
- Orders: `/api/orders`, `/api/orders/{id}`, `/confirm`, `/cancel`, `/returns`.
- Reviews and support: `/api/products/{id}/reviews`, `/api/support/messages`, `/api/admin/reviews`, `/api/admin/support/*`.
- Administration: `/api/admin/products`, `/api/admin/orders`, `/api/admin/customers`, `/api/admin/upload`, and shop settings.

## Key Business Rules

- `POST /api/orders` requires customer auth (`Authorization: Bearer <token>`), runs in a MySQL transaction with `SELECT ... FOR UPDATE`, ignores client prices, and invalidates `velnora:catalog`.
- Follow `.cursor/skills/velnora-business/SKILL.md` for lifecycle and inventory invariants.
- Cancellation is owner-only, pending-only, idempotent, and restores stock in the same SQL transaction as the status change.
- Admin shipment requires carrier and tracking number. Only the customer can confirm receipt.
- Return requests are review records until a later payment/refund phase; approval alone never means money was returned.
- Persist workflow fields with idempotent schema migrations so existing databases remain usable.
- `GET /api/products/{id}/review-eligibility` & `POST /api/products/{id}/reviews` enforce purchase + receipt before reviewing.
- `GET/POST /api/support/messages` & `/api/admin/support/*` persist customer support chat in MySQL.
- `POST /api/admin/upload` validates image type/size (≤ 10MB) and writes to `/app/uploads` (mounted as `uploads_data` volume in Docker).
- Keep Go JSON struct fields aligned with `admin/src/api/types.ts` and `frontend/src/types/` (strict request decoding is enabled for relevant endpoints).

## Change Validation

- For backend changes, run `gofmt` on edited Go files, `git diff --check`, and `go build ./...` from `backend/` unless the user asks for a different validation scope.
- For contract changes, inspect both frontend and admin callers; update API docs, typed models, and localized UI together. Do not claim a payment, refund, SMS, or carrier integration exists until a real provider workflow is implemented.
