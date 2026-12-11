---
name: velnora-business
description: Velnora commerce domain rules for catalog, cart, inventory, orders, fulfilment, returns, customer accounts, reviews, support, and in-app notices. Load before changing a business workflow across frontend, admin, or API.
---

# Velnora Business Rules

Use this skill as the shared source of truth across `frontend/`, `admin/`, and `backend/`. Keep API contracts in `backend/API.md` and reflect customer-facing changes in Chinese, English, and Vietnamese.

## Product and inventory

- Product price and availability are authoritative on the server. Never trust client-submitted prices or stock.
- Creating an order reserves stock transactionally. Cancellation before shipment releases each reserved quantity once; cancellation after shipment is rejected.
- Do not silently permit negative stock. Cart quantities are a convenience only; revalidate stock at order creation.
- Product IDs, price, title, unit, and stock come from the backend at checkout. Client cart snapshots may contain stale labels or images; they must never determine the order total.
- Keep homepage featured products as a separate merchandising query from the catalog's page, sort, search, and category filters. A featured flag does not remove a product from the catalog.
- Inventory is reserved when the order is created in the development checkout flow. Do not describe that as paid or add payment-dependent transitions before the dedicated payment phase.

## Order lifecycle

```text
pending ── merchant shipment + carrier/tracking ──> shipped ── buyer receipt ──> done
   └── buyer cancellation before shipment ──> cancelled
done ── buyer after-sales request ──> return requested ── merchant review ──> approved | rejected
```

- Only the owner may cancel a `pending` order. The status update and inventory restoration must be atomic and retry-safe.
- Admins may ship only `pending` orders and must save both carrier and tracking number. Admins do not mark an order received on the buyer's behalf.
- Only the owner may confirm receipt of a `shipped` order. Repeating confirmation on `done` is idempotent.
- Only a `done` order can have one after-sales request. Require a reason and retain its status and reason for both parties.
- Approval/rejection records a support decision. It does not refund money, restock returned goods, or imply that a parcel has been physically returned. Those actions need an explicit later workflow.
- Avoid status changes that bypass inventory or after-sales rules. Return decisions are fields on the order, not a replacement for delivery status.
- All state transitions must be guarded against stale/repeated requests. Idempotent retries should return the already completed outcome where safe; conflicting transitions should return a clear conflict and leave inventory unchanged.
- A cancellation must restore each order line exactly once and invalidate catalog stock caches only after commit. Never restore stock for a shipped order.

## Accounts and recovery

- Customers can update their own profile and password while authenticated.
- During development, forgotten-password requests are handled by an administrator-assisted password reset in the customer console. Password changes revoke existing customer sessions.
- Do not claim a phone number has been verified. SMS/OTP recovery requires a real delivery provider and abuse controls; add it in a separate account-security phase.
- Never return password hashes, reset secrets, or credentials in API responses or logs.
- Customer-owned addresses, cart, favorites, notices, support messages, and orders must be scoped to the authenticated account. Admin customer inspection must not turn into customer impersonation.
- On logout or account switch, clear private in-memory state. Local persisted data is a convenience cache and must be reconciled with server state after authentication.
- Validate profile, address, phone, and reason fields on the server as well as in the UI; trim user input and cap lengths to match the database schema.

## Notices, reviews, and support

- Order and fulfilment changes must be visible in the customer's in-app notice feed and link to the relevant order.
- A product review requires an authenticated purchase and confirmed receipt. Cancelled or merely shipped orders do not qualify.
- Guest and signed-in support threads must remain scoped to their session/customer; admin replies use the existing support workbench.
- Notifications are persisted user data: mark-read operations should be user-scoped and safe to repeat. Link notices to the relevant order or product where possible.
- Review eligibility must be checked from the server-side order and receipt state. Prevent duplicate reviews according to the existing product/customer rule and moderate through the admin review flow.
- Support messages must retain thread ownership and chronological order; never allow a customer-supplied session identifier to read another customer's thread.

## Consistency and API contracts

- Treat MySQL as durable truth, Redis as cache/session infrastructure, and browser persistence as a recoverable cache. Handle cache misses and unavailable cache services without changing business outcomes.
- Multi-record changes such as order creation/cancellation, default-address changes, and return decisions must be atomic at the persistence boundary.
- Keep API response shapes and state names synchronized across the Go store models, HTTP contracts, storefront types, and admin API types. Update `backend/API.md` and the relevant skill when a workflow changes.
- Keep user-visible errors specific enough to guide the next action while avoiding exposure of internal SQL, credentials, or session data.

## Current development scope

- Payment provider integration is explicitly deferred until the final phase. Do not add payment states, claim payment was collected, or treat order placement as successful payment.
- Keep shipping data manual for now; carrier APIs and automatic parcel events can be integrated later without changing the lifecycle above.
- Keep workflows usable in local development with MySQL migrations and clear admin actions. Do not fake SMS, carrier tracking events, or refunds.
