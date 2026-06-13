# OPStore — Implementation Plan (Fashion Edition)

## Scope change
Catalog narrows to **fashion only**, organized by audience: **Women, Men, Kids**. Electronics, digital downloads, eBooks are removed from the plan. Mixed-catalog adapter shape is kept generic so categories can be expanded later, but seed data, navigation, filters, and copy are fashion-specific (size, color, fit, material, season).

## Locked design system (applies to every phase)
- **Typography**: Space Grotesk (400 / 500 / 600 / 700) loaded via `<link>` in `__root.tsx`.
- **Accent**: `#6c63ff` (used sparingly — CTA states, focus rings, active filters, links on hover, sale tags).
- **Base palette**: near-white canvas `#fafafa`, surface white, ink near-black `#0f0f10`, muted gray scale.
- **Corners**: dual radius system — **square/medium** (`rounded-md`, `rounded-lg`) for cards, inputs, images; **rounded pill** (`rounded-full`) for buttons, badges, filter chips, color swatches.
- **Vibe**: premium fashion — generous whitespace, thin hairlines, large editorial product photography, tight letter-spacing on display, restrained motion, no heavy shadows.
- All tokens defined in `src/styles.css` under `@theme` + `:root`. No hardcoded colors in components.

## Phase 0 — Foundation (1 turn)
- Write design tokens to `src/styles.css` (colors, font, radii, shadows, hairline border).
- Load Space Grotesk via `__root.tsx` `head().links`.
- Global primitives: `StoreHeader` (logo, Women/Men/Kids nav, search, account, wishlist, cart), `StoreFooter`, `MiniCart` sheet, `SearchBar`, `Breadcrumbs`, `Price`, `ProductCard`, `Toast` (sonner), `EmptyState`, `Skeleton`.
- Data adapter layer in `src/lib/api/`: typed interfaces + mock in-memory impl for `products`, `categories`, `cart`, `wishlist`, `orders`, `customers`, `auth`, `reviews`, `promotions`, `cms`, `shipping`, `tax`, `reports`, `uploads`.
- Seed `~40 fashion products` across Women / Men / Kids with size + color variants, materials, prices, ratings, 2–4 imagegen photos each. Banners + reviews seeded too.

## Phase 1 — Storefront customer routes (2–3 turns)
Routes under `src/routes/`:
- `/` — hero (seasonal campaign), audience tiles (Women/Men/Kids), featured edit, new arrivals, editorial spotlight, promo strip.
- `/c/$audience` (women / men / kids) and `/c/$audience/$category` (e.g. dresses, outerwear, denim, tops, shoes, accessories) — PLP with filter rail (size, color, price, material, fit), sort, pagination.
- `/p/$slug` — PDP: gallery + zoom, size selector + size guide modal, color swatches, stock state, fit notes, material/care accordion, reviews with photos, "Complete the look", "You may also like". Sticky add-to-cart on mobile.
- `/search` — results + same filter rail.
- `/cart`, `/checkout` (address → shipping → payment stub → review), `/checkout/success/$orderId`.
- `/account/*` under `_authenticated`: dashboard, orders, addresses, payment methods (tokenized stubs), wishlist, settings.
- `/auth/login`, `/register`, `/forgot`, `/reset`.
- `/pages/about | contact | privacy | refunds | terms | shipping` (CMS-driven).
- `/blog`, `/blog/$slug` (style journal).
Each public route ships unique `head()` SEO; PDP `og:image` from product hero.

## Phase 2 — Admin panel (2 turns)
Routes under `src/routes/admin/`, gated by staff role layout:
- `/admin` dashboard (sales, AOV, low-stock, recent orders).
- `/admin/products` CRUD with size×color variant matrix, images, SEO, tax class.
- `/admin/categories` (audience → category tree, drag reorder).
- `/admin/inventory` (stock, thresholds, backorder).
- `/admin/orders` + detail (status transitions, packing slip, partial fulfillment).
- `/admin/returns` (RMA, refund, restock).
- `/admin/customers` + `/admin/customers/$id`, `/admin/segments`.
- `/admin/support` inbox stub.
- `/admin/promotions` (codes, %/$ off, BOGO, free-ship threshold, schedule).
- `/admin/cms/{pages,banners,blog}` editors.
- `/admin/seo` per-entity overrides.
- `/admin/settings/{staff,roles,tax,shipping,store}`.
- `/admin/reports` (sales by product / category / region / time, export).

## Phase 3 — Roles & permissions (1 turn)
Roles: `owner`, `admin`, `manager`, `marketing`, `warehouse`, `support`. Stored in a separate `userRoles` source (never on the user record). `hasRole()` / `hasPermission()` on router context. Admin layout gates on staff membership; sub-layouts gate on permissions; per-component visibility for revenue figures, refund buttons, etc.

## Phase 4 — Cross-cutting polish (1 turn)
Cart + wishlist localStorage for guests with server-merge on login. zod + react-hook-form on every form. Error boundaries + `notFoundComponent` on every route. Optimistic UI on cart/wishlist. Mobile-first responsive, sticky PDP CTA, keyboard nav on mega menu, ARIA on dialogs. Image lazy-load, route preload on intent. `sitemap.xml` + `robots.txt`.

## Phase 5 — Backend wiring (later, when you're ready)
Swap each `src/lib/api/*` mock with your real implementation — no component changes needed. Payments + shipping-label generation remain explicit stubs until you pick providers.

## Build order proposed
1. **Now** — Phase 0 foundation (tokens, primitives, adapters, seed).
2. Phase 1 storefront — homepage → PLP → PDP → cart → checkout → account.
3. Phase 2 admin — dashboard → catalog → orders → marketing → settings.
4. Phase 3 role gating + Phase 4 polish.

Each phase is independently shippable. Approve and I'll start Phase 0.
