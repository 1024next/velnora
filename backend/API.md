# Velnora HTTP API

API routes are registered by domain in `internal/httpapi/routes_*.go`. Handlers live in the matching domain file; shared request decoding, authentication helpers, middleware, and JSON responses live in `server.go` and `customer_context.go`.

The storefront and administrator UIs maintain their own local API types. Endpoint calls live in per-domain API modules, with each app's `api/index.ts` kept as the compatibility facade used by existing views.

## Conventions

- Base path: `/api`; request and response bodies use UTF-8 JSON.
- Every JSON API response uses `{ "code": number, "data": any|null, "msg": string }`.
- Successful responses use `code: 1`, put the resource in `data`, and return an empty `msg`. Errors keep the appropriate HTTP status, use a stable custom negative numeric code, set `data: null`, and put the localized message in `msg`.
- Error code groups: `-1000` invalid request, `-1001` missing token, `-1002` invalid token, `-1003` invalid credentials, `-1100` other authentication errors, `-2000` forbidden, `-3000` not found, `-4000` conflict, `-5000` oversized upload, `-5001` unsupported media, `-5002` rate limited, `-9000` server error, and `-9999` other HTTP errors.
- Empty successful responses use HTTP `200` with `data: null`. CORS preflight remains HTTP `204`; static files, `robots.txt`, and `sitemap.xml` are not JSON API responses.
- JSON request bodies are limited to 1 MiB, reject unknown fields, and must contain exactly one JSON value.
- Customer and administrator credentials use `Authorization: Bearer <token>`.
- Catalog language is selected with `Accept-Language` or `X-Locale`: `zh`, `en`, or `vi`.
- Paginated catalog requests accept `page` (default `1`), `pageSize` (default `24`, max `100`), `category`, `q`, and `sort` (`price-asc`, `price-desc`, `stock-desc`). `excludeFeatured=1` omits home featured products from the general home feed page; category browsing keeps them available.
- Expected errors use standard HTTP statuses: `400` invalid input, `401` missing or invalid credentials, `403` forbidden action, `404` missing resource, `409` conflict, and `500` unexpected server error.

## Catalog and products

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `data: { "ok": true }` |
| `GET` | `/api/catalog` | Public | Legacy alias; response is wrapped in the standard envelope |
| `GET` | `/api/products` | Public | `data: { items, total, page, pageSize, hasMore }` |
| `GET` | `/api/home/featured-products` | Public | Localized list of up to five products marked as featured |
| `GET` | `/api/products/{id}` | Public | `data` contains one localized product |

## Customer account and orders

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Customer token and user |
| `POST` | `/api/auth/login` | Public | Customer token and user |
| `POST` | `/api/auth/logout` | Customer token | `{ "ok": true }` |
| `GET` | `/api/auth/me` | Customer token | Current customer |
| `GET` | `/api/notifications` | Customer token | Current customer's inbox, including order and administrator messages |
| `POST` | `/api/notifications/read` | Customer token | Marks one notice or all notices read; body `{ "id": "...", "all": false }` |
| `GET` | `/api/campaigns/welcome` | Public; optional customer token | Welcome campaign and whether the current customer already claimed it |
| `POST` | `/api/campaigns/welcome/claim` | Customer token | Claims the one-time ¥199−¥20 welcome coupon |
| `POST` | `/api/campaigns/{activityId}/claim` | Customer token | Claims the five-digit-or-longer numeric activity ID carried through registration |
| `GET` | `/api/coupons` | Customer token | Current customer's available coupons |
| `POST` | `/api/orders` | Customer token | Created order (`items`, `contact`, optional `couponId`); validates the threshold and records the discount in the same transaction |
| `GET` | `/api/orders` | Customer token | Current customer's orders |
| `GET` | `/api/orders/{id}` | Owner only | One customer-owned order |
| `POST` | `/api/orders/{id}/confirm` | Owner only | Updated order |
| `POST` | `/api/orders/{id}/cancel` | Owner only | Cancels a pending order and restores reserved stock once; body `{ "reason": "..." }` |
| `POST` | `/api/orders/{id}/returns` | Owner only | Requests after-sales review for a completed order; body `{ "reason": "..." }` |

## Reviews and support

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| `GET` | `/api/products/{id}/reviews` | Public | Review list |
| `GET` | `/api/products/{id}/review-eligibility` | Public; customer token gives personalized eligibility | `{ canReview, reason }` |
| `POST` | `/api/products/{id}/reviews` | Customer token; eligible order required | Created review (`rating`, `content`) |
| `GET` | `/api/support/messages?sessionId=...` | Guest session or customer token | Message list |
| `POST` | `/api/support/messages` | Guest session or customer token | Created message (`sessionId`, `content`) |

## Administrator

All `/api/admin/*` data and mutation routes require an administrator token and role authorization. The first account is the super admin; subsequent accounts can be assigned `admin`, `operator`, or `support`. Role creation and updates are super-admin-only. Registration is open only for the first account and requires a super-admin session thereafter.

## Order workflow rules

- Lifecycle is `pending` → `shipped` → `done`, with owner cancellation `pending` → `cancelled`.
- Cancellation is allowed only before shipment. Stock release and status change happen in one transaction; retrying an already completed cancellation never restores stock twice.
- The welcome coupon is one per customer, gives ¥20 off orders of ¥199 or more, and is validated and redeemed atomically with order creation. Cancelling a pending order restores the coupon if it has not expired.
- Admin shipment requires a carrier and tracking number. Only the customer can confirm receipt.
- A customer can file one after-sales request after receipt. Admin approval or rejection is a workflow decision only; this development phase does not issue money refunds.
- The customer's in-app notification feed reflects order, shipment, cancellation, and after-sales state.

| Method | Path | Response |
| --- | --- | --- |
| `POST` | `/api/admin/login` | Administrator token and user |
| `POST` | `/api/admin/register` | Super-admin token required; provisions an account with `admin`, `operator`, or `support` role (never exposes a public sign-up flow) |
| `POST` | `/api/admin/logout` | `{ "ok": true }` |
| `GET` | `/api/admin/me` | Current administrator |
| `POST` | `/api/admin/notifications` | Sends a trilingual in-app notice to all customers or selected customer IDs; returns campaign details and actual recipient count |
| `GET` | `/api/admin/notifications` | Lists the latest 100 sent in-app notification campaigns, including operator and actual recipient count |
| `GET` | `/api/admin/notifications/{id}/recipients` | Lists the customers who received a sent campaign |
| `GET` | `/api/admin/inventory/movements?productId=&limit=` | Lists inventory changes with before/after counts, reason, actor, timestamp, and order reference |
| `GET` | `/api/admin/reports/operations?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` | Returns order status, product sales, inventory changes and after-sales summaries for up to 366 days |
| `GET` | `/api/admin/audit-logs?limit=` | Lists recent sensitive administrator actions; restricted to admin roles |
| `PUT` | `/api/admin/admins/{id}/role` | Updates an administrator role (`admin`, `operator`, `support`); super admin only |
| `PATCH` | `/api/admin/reviews/{id}` | Hides or restores a review with a required moderation reason; body `{ "status": "hidden|visible", "reason": "..." }` |
| `GET` | `/api/admin/catalog` | Full catalog and shop settings |
| `GET` | `/api/admin/campaigns/welcome` | Admin or super-admin; current newcomer coupon campaign settings |
| `PUT` | `/api/admin/campaigns/welcome` | Admin or super-admin; saves localized popup copy, spend threshold, discount, schedule and enabled state |
| `GET` | `/api/admin/products` | Product list |
| `POST` | `/api/admin/products` | Created product |
| `PUT` | `/api/admin/products/{id}` | Updated product |
| `DELETE` | `/api/admin/products/{id}` | `{ "ok": true }` |
| `GET` | `/api/admin/orders` | Order list |
| `PATCH` | `/api/admin/orders/{id}` | Records shipment; body `{ "status": "shipped", "carrier": "...", "trackingNumber": "..." }` |
| `POST` | `/api/admin/orders/{id}/return-review` | Updated order; body `{ "decision": "approved|rejected" }` |
| `PUT` | `/api/admin/shop` | Updated shop settings |
| `GET` | `/api/admin/users` | Administrator list |
| `GET` | `/api/admin/reviews` | Review list |
| `DELETE` | `/api/admin/reviews/{id}` | `200` with `data: null` |
| `GET` | `/api/admin/support/threads` | Support thread list |
| `GET` | `/api/admin/support/messages/{sessionId}` | Thread messages |
| `POST` | `/api/admin/support/messages/{sessionId}` | Created reply (`content`) |
| `POST` | `/api/admin/upload` | Uploaded image URL (`multipart/form-data`, field `file`) |
