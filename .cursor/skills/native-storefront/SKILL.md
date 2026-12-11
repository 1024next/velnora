---
name: native-storefront
description: Builds and maintains the Velnora international React storefront in frontend/ with Native iOS glass aesthetics, PC responsive layout, and zh/en/vi + multi-currency i18n. Use when changing storefront pages, components, navigation, i18n, currency, styles, or responsive layout.
---

# Velnora Storefront (`frontend/`)

International independent storefront (SaaS-ready) built with React 19 + TypeScript + Vite + React Router v7 + Zustand + Tailwind CSS v4.

## Architecture & Module Map

- **Entry & routing**: `src/main.tsx`, `src/app/App.tsx`, `src/app/router.tsx`
- **State (`zustand` + `persist`)**: `src/stores/useShopStore.ts` (catalog, cart, orders, customer auth token, address, `locale`)
- **i18n & multi-currency (`src/lib/i18n/`)**:
  - `zh.ts`, `en.ts`, `vi.ts`: language dictionaries (`zh` CNY `¥`, `en` USD `$`, `vi` VND `₫`)
  - `formatters.ts`: `REGIONS`, `formatPriceByLocale`, `formatCountByLocale`, `localizeUnit`
  - `index.ts`: `useI18n()` hook (`t`, `L`, `formatPrice`, `count`, `unit`, `catLabel`, `statusLabel`, `productText`)
- **Shared UI**: `src/components/ui.tsx` (`Screen` with `PcNav`, `LangToggle` modal, `TabBar`, `Sheet`, `Row`, `Field`, `PrimaryDock`), `Icon.tsx`, `Chart.tsx`
- **Product subcomponents**: `src/components/product/ProductGallery.tsx`, `ProductLightbox.tsx`
- **Pages**: `src/pages/` (`HomePage`, `ShopPage`, `ProductPage`, `CartPage`, `CheckoutPage`, `OrdersPage`, `AccountPage`, `NotificationsPage`, `SupportPage`, `AuthPage`)
- **Styles**:
  - `src/styles/tokens.css`: source of truth for colors, typography, radius, glass, shadows
  - `src/styles/native.css`: shared Native iOS glass controls
  - `src/styles/app.css`: mobile-first page styles
  - `src/styles/responsive.css`: PC responsive breakpoints (`>= 768px`, `900px`, `1024px`) & Vietnamese (`html[lang="vi"]`) typography/overflow protection

## Design & Coding Rules

1. **International positioning**: Never hardcode a local city or single-studio identity (e.g., "杭州工作室") in user-facing chrome; derive region/language/currency from `locale` and `REGIONS`.
2. **All user-facing text must be trilingual (`zh` / `en` / `vi`)**: Use `t()`, `L(zh, en, vi)`, `formatPrice()`, `count()`, and `unit()` from `useI18n()`. Never hardcode `¥` or Chinese-only labels.
3. **PC + Mobile responsive**:
   - Mobile (`< 900px`): full-width fluid layout with floating bottom `TabBar`.
   - PC (`>= 900px`): `Screen` renders fixed `PcNav` (`60px` height); choose `pcWidth="wide" | "medium" | "narrow"` on `<Screen>` (`1280px` / `880px` / `760px`).
4. **Vietnamese layout safety**: Keep `white-space: nowrap` + `text-overflow: ellipsis` on compact pills/buttons, `flex-wrap: wrap` on badge rows, and `line-height >= 1.35` on headings so diacritics never clip.
5. **Keep components modular**: Extract reusable UI blocks (galleries, lightboxes, modals) into `src/components/<domain>/` instead of growing pages past ~400 lines.

## Commerce Rules

- Follow `.cursor/skills/velnora-business/SKILL.md` for order, inventory, cancellation, shipment, return, notification, and account recovery behavior.
- Do not add payment-provider calls until the project explicitly enters the payment phase. A placed order is not proof of payment.
- Only show cancellation while an order is pending; show persisted shipment details; permit one after-sales request only after order completion.
- Keep all new customer-facing copy trilingual and refresh order and notice state after successful actions.

## State, Requests, and Navigation

- `useShopStore` is the shared client state. Keep catalog pages, request flags, and request-version guards consistent; do not let an older response overwrite a newer sort, locale, or refresh result.
- The shop uses server pagination (`page`, `pageSize`, `hasMore`). Append pages without replacing existing items, de-duplicate by product ID, and show the load-more state at the list footer. Never trigger a page request while refresh or another page request is active.
- Featured home products use `GET /api/home/featured-products`; general catalog requests use `GET /api/products`. Keep these flows separate so homepage merchandising does not depend on catalog pagination or filtering.
- Product details open as an overlay route. Preserve the shop page and its scroll position underneath; restore it on back. Keep the image-to-gallery transition at 350 ms and avoid rendering duplicate image layers that produce trails or flashing controls.
- Do not preload every product detail. Use the existing product cache and fetch only when the selected product is not already available. Show the opening fallback only while a real detail request is pending.
- The persisted Zustand slice currently includes locale, cart, favorites, address data, orders, notices, user, and auth token. Treat it as a UI cache: authenticated data must refresh from the API, logout must clear private data, and never persist passwords or reset secrets. Do not add persistence for transient loading/navigation state.
- Use `api/client.ts` for HTTP behavior and domain files under `api/` for typed requests. Keep API errors actionable and avoid firing duplicate requests from effects and click handlers for the same state transition.

## Page and UX Workflow

- Home: shop profile, featured products, category entry points, search, and product cards.
- Shop: category/search/sort/filter state, paged catalog, footer loading, and product overlay navigation.
- Product: gallery/lightbox, stock-aware cart actions, favorite, and review eligibility/reviews.
- Cart and checkout: revalidate product/stock from server response; order creation is authenticated and does not represent payment.
- Account and orders: profile, saved addresses, favorites, notifications, order cancellation/receipt/after-sales actions, and support.
- For UI changes, keep keyboard focus, safe-area spacing, loading/empty/error states, and all three locale dictionaries aligned. Do not replace API-backed commerce data with mock-only state.
