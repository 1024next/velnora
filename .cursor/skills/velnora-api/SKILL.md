---
name: velnora-api
description: Implements the Velnora Go API in backend/ with MySQL and Redis, plus Docker Compose orchestration. Use when adding endpoints, orders, products, stock, MySQL schema, Redis cache, Docker setup, or when the user mentions the backend, Go, API, MySQL, Redis, Docker, 接口, 商品数据, or 订单.
---

# Velnora API

Go module `velnora/backend` using MySQL (`go-sql-driver/mysql`) and Redis (`redis/go-redis/v9`).

## Run

With Docker Compose (starts MySQL 8.4, Redis 7, backend, frontend, admin):

```bash
docker compose up -d --build
```

Or run the Go API locally against MySQL + Redis:

```bash
cd backend
go run ./cmd/server
```

Environment variables:
- `PORT`: default `8080`
- `ADMIN_USERNAME`: default `admin` (initial seeded admin)
- `ADMIN_PASSWORD`: default `123456` (hashed with bcrypt in `admin_users`)
- `MYSQL_DSN`: default `velnora:velnora@tcp(127.0.0.1:3306)/velnora?parseTime=true&charset=utf8mb4`
- `REDIS_ADDR`: default `127.0.0.1:6379`
- `REDIS_PASSWORD`: default empty
- `REDIS_DB`: default `0`

## Auth

- `POST /api/admin/login` and `POST /api/admin/register` issue a session token stored in Redis (`velnora:admin:session:<token>`, 7d TTL, with in-memory fallback).
- Pass `Authorization: Bearer <token>` on protected `/api/admin/*` routes.
- `GET /api/admin/me` returns the current admin; `POST /api/admin/logout` revokes the token.

## Storage & cache rules

- Schema lives in `backend/migrations/001_init.sql` and is also ensured idempotently on startup (`shop_settings`, `products`, `orders`, `order_items`). Initial seed data is inserted only when tables are empty.
- `GET /api/catalog` is cached in Redis under `velnora:catalog` (5 min TTL). Any product write/delete or order creation invalidates the key. If Redis is down, queries fall back to MySQL.
- Order creation runs inside a MySQL transaction with `SELECT ... FOR UPDATE` on `products` to prevent overselling. Ignore client-supplied prices.
- Status is only `pending`, `shipped`, or `done`.
- Categories are `incense` 线香, `vessel` 器物, `textile` 织物, `candle` 烛火. The server sets `categoryLabel`.
- Product ids are lowercase letters, digits, and hyphens. An empty id on create is generated.
- Only one product has `featured = 1`. Saving a featured product clears the others inside the transaction.
- Error bodies are `{"error":"..."}` in Chinese.

## Routes

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/health` | no |
| GET | `/api/catalog` | no |
| GET | `/api/products` | no |
| GET | `/api/products/{id}` | no |
| POST | `/api/orders` | no |
| GET | `/api/orders/{id}` | no |
| GET | `/api/admin/orders` | yes |
| PATCH | `/api/admin/orders/{id}` | yes |
| POST | `/api/admin/products` | yes |
| PUT | `/api/admin/products/{id}` | yes |
| DELETE | `/api/admin/products/{id}` | yes |

`POST /api/orders` body: `{ "items": [{ "productId", "qty" }], "contact": { "name", "phone", "address", "note" } }`.
