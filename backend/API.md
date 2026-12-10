# Velnora HTTP API

API routes are registered by domain in `internal/httpapi/routes_*.go`. Handlers live in the matching domain file; shared request decoding, authentication helpers, middleware, and JSON responses live in `server.go` and `customer_context.go`.

The storefront and administrator UIs import the same resource contracts from `shared/api-contracts.ts`; endpoint calls live in per-domain API modules, with `api/index.ts` kept as the compatibility facade used by existing views.

## Conventions

- Base path: `/api`; request and response bodies use UTF-8 JSON.
- Success responses return the resource directly. Empty success responses use HTTP `204`.
- Errors use one shape: `{ "error": "..." }`.
- JSON request bodies are limited to 1 MiB, reject unknown fields, and must contain exactly one JSON value.
- Customer and administrator credentials use `Authorization: Bearer <token>`.
- Catalog language is selected with `Accept-Language` or `X-Locale`: `zh`, `en`, or `vi`.
- Paginated catalog requests accept `page` (default `1`), `pageSize` (default `24`, max `100`), `category`, `q`, and `sort` (`price-asc`, `price-desc`, `stock-desc`).
- Expected errors use standard HTTP statuses: `400` invalid input, `401` missing or invalid credentials, `403` forbidden action, `404` missing resource, `409` conflict, and `500` unexpected server error.

## Catalog and products

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `{ "ok": true }` |
| `GET` | `/api/catalog` | Public | Shop settings, week summary, and paginated `products` |
| `GET` | `/api/products` | Public | `{ items, total, page, pageSize, hasMore }` |
| `GET` | `/api/products/{id}` | Public | One localized product |

## Customer account and orders

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Customer token and user |
| `POST` | `/api/auth/login` | Public | Customer token and user |
| `POST` | `/api/auth/logout` | Customer token | `{ "ok": true }` |
| `GET` | `/api/auth/me` | Customer token | Current customer |
| `POST` | `/api/orders` | Customer token | Created order (`items`, `contact`) |
| `GET` | `/api/orders/{id}` | Owner only | One customer-owned order |
| `POST` | `/api/orders/{id}/confirm` | Owner only | Updated order |

## Reviews and support

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| `GET` | `/api/products/{id}/reviews` | Public | Review list |
| `GET` | `/api/products/{id}/review-eligibility` | Public; customer token gives personalized eligibility | `{ canReview, reason }` |
| `POST` | `/api/products/{id}/reviews` | Customer token; eligible order required | Created review (`rating`, `content`) |
| `GET` | `/api/support/messages?sessionId=...` | Guest session or customer token | Message list |
| `POST` | `/api/support/messages` | Guest session or customer token | Created message (`sessionId`, `content`) |

## Administrator

All `/api/admin/*` data and mutation routes require an administrator token. Login, registration, logout, and identity routes establish or inspect the token.

| Method | Path | Response |
| --- | --- | --- |
| `POST` | `/api/admin/login` | Administrator token and user |
| `POST` | `/api/admin/register` | Administrator token and user |
| `POST` | `/api/admin/logout` | `{ "ok": true }` |
| `GET` | `/api/admin/me` | Current administrator |
| `GET` | `/api/admin/catalog` | Full catalog and shop settings |
| `GET` | `/api/admin/products` | Product list |
| `POST` | `/api/admin/products` | Created product |
| `PUT` | `/api/admin/products/{id}` | Updated product |
| `DELETE` | `/api/admin/products/{id}` | `{ "ok": true }` |
| `GET` | `/api/admin/orders` | Order list |
| `PATCH` | `/api/admin/orders/{id}` | Updated order; body `{ "status": "pending|shipped|done" }` |
| `PUT` | `/api/admin/shop` | Updated shop settings |
| `GET` | `/api/admin/users` | Administrator list |
| `GET` | `/api/admin/reviews` | Review list |
| `DELETE` | `/api/admin/reviews/{id}` | Empty response (`204`) |
| `GET` | `/api/admin/support/threads` | Support thread list |
| `GET` | `/api/admin/support/messages/{sessionId}` | Thread messages |
| `POST` | `/api/admin/support/messages/{sessionId}` | Created reply (`content`) |
| `POST` | `/api/admin/upload` | Uploaded image URL (`multipart/form-data`, field `file`) |
