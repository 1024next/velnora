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
