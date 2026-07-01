
## 1. UI & motion refresh (every page, simple + attractive)

**Design tokens (`src/styles.css`)**
- Refined type scale: display font `Instrument Serif` for editorial H1s, body `Inter Tight`. Load via `<link>` in `__root.tsx`.
- Tighter tracking on eyebrows, larger line-height on body, capped measure (`max-w-[62ch]`).
- Add subtle semantic tokens: `--surface-1/2`, `--ring-focus`, `--shadow-soft`.
- New motion utilities: `animate-fade-in-up`, `animate-scale-in`, `hover-lift` (translateY + shadow), `story-link` underline.

**Global**
- Sticky header with backdrop-blur, scroll-shrink logo, animated cart/wish badges (scale-in on change).
- Route transitions: fade+slide on `<Outlet />` via a small wrapper.
- Buttons: unified pill system with hover lift + focus ring.

**PDP (`/p/$slug`) — fix the "odd text"**
- Rebuild header block: eyebrow → serif H1 (tight) → price row with strikethrough compare-at + discount badge → short lede.
- Replace raw `details/summary` accordions with animated shadcn `Accordion`.
- Sticky right rail on desktop with clean color swatches (ring on select), size grid with disabled/out-of-stock states.
- **Stock display** (fixes "which list stock"): show per-variant stock — "In stock", "Only N left" (≤5), "Out of stock" chip, and disable Add-to-bag if 0.
- **Suggestions rail (new)**: horizontal snap-scroll "You may also like" at page bottom (`snap-x`, edge-fade masks, arrow buttons on desktop, drag on mobile).

**PLP / Home / Collections / Cart / Checkout / Account / Admin**
- Card polish: aspect-[4/5], hover reveal of second image, quick-add.
- Filter rail: collapsible groups with smooth height animation.
- Cart & checkout: cleaner summary card, animated step indicator.
- Admin: refreshed table styles, empty states, dialog polish.

## 2. AI product description generation (auto on publish)

**Server** (`src/lib/ai/product-ai.functions.ts`)
- `generateProductDescriptionFn` (admin-only): takes `{name, category, audience, material, fit, color, price, extra}`, calls Lovable AI Gateway (`google/gemini-3-flash-preview`) with a merchandising system prompt, returns `{description, seoTitle, seoDescription, tags[]}`.
- `createProductFn` updated: if `description` empty OR always-regenerate flag, call generator server-side before insert. Store `seo_title`, `seo_description`, `tags` in new columns.

**Admin UI**
- New Product dialog: description field optional + "✨ Generate with AI" preview button; on submit, missing description auto-generated.
- LOVABLE_API_KEY confirmed present (from earlier phases).

## 3. Hybrid AI search

**Schema (migration)**
- `products.embedding vector(1536)` (pgvector, OpenAI `text-embedding-3-small` for cost).
- `products.search_text tsvector` generated col over name/description/tags for keyword fallback.
- HNSW index on embedding, GIN index on search_text.

**Server**
- `embedProductFn` (internal): called on create/update, embeds `name + description + tags + category` and stores vector.
- Backfill script `scripts/embed-products.ts` for existing rows.
- `aiSearchFn({q})`:
  1. AI query-parser call → structured `{keywords, filters: {audience?, category?, priceMax?, priceMin?, colors?, sizes?}}`.
  2. Embed keywords, run `ORDER BY embedding <=> query` with `WHERE` from filters + optional tsvector match.
  3. Return top 24 with similarity score.

**Client**
- `/search` route uses `aiSearchFn`, shows parsed filter chips ("under ₹3,000", "red", "women"), removable.
- Header search box: debounced live suggestions (top 5).

## 4. Product suggestions on PDP
- Replace static related grid with horizontal snap rail powered by existing `relatedProductsFn` (already returns 4) — bumped to 12, ordered by shared category + vector similarity.

## 5. Reviews / feedback

**Schema**
```
reviews (
  id, product_id, user_id, order_id (verified purchase),
  rating int 1-5, title, body,
  images text[],           -- Cloudinary URLs
  status enum('pending','approved','rejected') default 'pending',
  created_at, updated_at
)
```
GRANTs + RLS: users read approved reviews; owners read own; admin all.

**Server functions**
- `createReviewFn` (auth): verify user has a delivered order containing `product_id` → insert as `pending`.
- `listReviewsFn({productId})`: only `approved`.
- `listMyReviewsFn`, `adminListReviewsFn`, `adminModerateReviewFn(id, status)`.

**Client**
- PDP: reviews section with avg rating, distribution bars, review cards (avatar, stars, images gallery, date).
- "Write a review" button visible only if server confirms eligibility (`canReviewFn`); modal with star picker, text, Cloudinary image upload (reuse `uploadImageToCloudinary`).
- Account → new "My Reviews" page.
- Admin → new `/admin/reviews` moderation queue (approve/reject).

## 6. File / route touch list

**New**
- `src/lib/ai/product-ai.functions.ts`, `src/lib/ai/search.functions.ts`, `src/lib/ai/embeddings.server.ts`
- `src/lib/api/reviews-write.functions.ts`
- `src/components/store/SuggestionsRail.tsx`
- `src/components/store/ReviewsSection.tsx`, `ReviewForm.tsx`, `Stars.tsx`
- `src/components/motion/RouteFade.tsx`
- `src/routes/account.reviews.tsx`, `src/routes/admin.reviews.tsx`
- `scripts/embed-products.ts`
- Migration: pgvector, embedding + tsvector cols, reviews table + indexes/policies, product SEO cols

**Modified**
- `src/styles.css`, `src/routes/__root.tsx` (fonts, transitions)
- `src/routes/p.$slug.tsx` (typography, stock, suggestions, reviews)
- `src/routes/search.tsx`, `StoreHeader.tsx` (AI search + suggestions)
- `src/routes/admin.products.tsx` (AI description, generate button)
- `src/lib/api/admin-products.functions.ts` (auto-gen + embed on save)
- `src/lib/api/products.functions.ts` (return stock, expose seo fields)
- `src/db/schema.ts`

## Technical notes
- Embeddings + AI calls go through Lovable AI Gateway using `LOVABLE_API_KEY` (already provisioned), server-only.
- All new server functions server-authoritative: admin gate on write, ownership checks on reviews, no client-supplied moderation status.
- Existing security constraints preserved (CRLF guards, price recompute, esc() in emails). Review body/title also CRLF-sanitized for future email use.

## Rollout order
1. Migration (pgvector, reviews, seo cols) + backfill embeddings
2. AI description generation + admin UI
3. Hybrid AI search + `/search` UI
4. Reviews (schema → server → PDP → admin moderation)
5. UI/motion pass across all pages + PDP suggestions rail
