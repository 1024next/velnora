---
name: native-storefront
description: Applies the Native iOS visual system to the Velnora React storefront in frontend/. Use when creating or changing mobile screens, layout, color, type, charts, navigation, or components, or when the user mentions Native, DESIGN.md, 移动端, 店面, 前端界面, or stringers.
---

# Native storefront

The phone UI lives in `frontend/` (React + TypeScript + Vite + React Router + Zustand + Tailwind CSS v4). Native styling belongs only to `frontend/` (the Vue admin console uses its own plain console CSS). Read [DESIGN.md](../../../DESIGN.md) and [docs/native-ref.jpg](../../../docs/native-ref.jpg) before changing the storefront. DESIGN.md wins if this file and the code disagree.

## Tokens & Tailwind

- `frontend/src/styles/tokens.css`: source of truth for colors, type, radius, spacing, glass, shadow.
- `frontend/src/styles/native.css`: shared Native controls (glass, row, figure, button, field, sheet).
- `frontend/src/styles/app.css`: imports Tailwind CSS v4 (`@import "tailwindcss"`), maps Native tokens into `@theme`, and defines phone chrome.

Add a color or a radius only by editing `frontend/src/styles/tokens.css`. Do not paste hex values into components or use arbitrary non-Native Tailwind colors/radii. Do not load a webfont.

## Hard rules

- Canvas is warm white. Every screen paints mist plus one warm glow at the top. Quiet for lists and forms, scenic for a screen led by one number, warm scenic for evening or a product.
- Content sits on glass: radius 24 / 26 / 28 only. No 12px or 16px cards, no grey grouped tables, no outlined cards, no photos.
- One figure per hero, weight 500, unit about 40% and in ink 2. Currency mark goes before the digits. Figures 36px and up use proportional digits. Row, stamp, and axis values use tabular digits.
- Amber `#B4791F` appears 2–4 times, only as a small mark: selected tab, one current row, the travelled chart stroke plus its now dot (count as one), a context-pill glyph. Never body text, never a figure, never a panel fill.
- Glow `#F2C97A` is light, area fill, and the single primary capsule. The label on it is ink, not white.
- Icons are bare 2px strokes. No colored icon tiles.
- Chrome floats: 44px glass circles, capsules, and a capsule tab bar with a well-colored selection pill. Do not dock a bar to the screen edge.
- A new screen is either a hero (one number, no large title) or a list (34px title). Build new pieces from panel, row, figure, and capsule.

## Keep the shop working

Do not drop or rename these flows: 今日, 选购, search, product, cart quantity, checkout, orders, address, studio sheet, notices. Catalog data comes from `GET /api/catalog` (with `frontend/src/lib/seed.ts` as offline fallback). Checkout posts to `POST /api/orders` and keeps the cart if the request fails.

## Map

- App & routes (`react-router-dom`): `frontend/src/app/App.tsx`, `frontend/src/app/router.tsx`
- Store (`zustand` + `persist`): `frontend/src/stores/useShopStore.ts`
- Pages: `frontend/src/pages/`
- Components: `frontend/src/components/` (`ui.tsx`, `Chart.tsx`, `Icon.tsx`)
- Utilities & types: `frontend/src/lib/`, `frontend/src/types/shop.ts`
- Styles: `frontend/src/styles/` (`tokens.css`, `native.css`, `app.css`)
