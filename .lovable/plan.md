## Goals

1. Harden every user input (client + server) against injection, ReDoS, LPDoS, replay, clipboard, SSTI, secret leaks.
2. Pincode-driven auto-fill of city/state/country on checkout (locked fields).
3. AI-powered "You may also like" rail on product pages (10–12 items) using the existing Gemini architecture.

---

## 1. Input Validation Layer

**New file `src/lib/security/validation.ts`** — shared Zod schemas used on both client and server:

- `phoneIndiaSchema`: exactly 10 digits, starts with 6–9, no spaces/symbols.
- `passwordSchema`: 8–72 chars, must include upper, lower, digit, symbol; rejects control chars and null bytes.
- `emailSchema`: RFC-lite regex with anchored quantifiers (no catastrophic backtracking), max 254 chars.
- `pincodeSchema`: exactly 6 digits, first digit 1–9.
- `safeTextSchema(max)`: trims, strips control chars, rejects `<script`, null bytes, CRLF; max length enforced.
- `nameSchema`, `addressLineSchema`, `citySchema`, `stateSchema` — all bounded length.
- `otpSchema`: exactly 6 digits.

All regexes are linear-time (no nested quantifiers) to prevent **ReDoS**. All inputs have hard `.max()` caps to prevent **LPDoS** (large-payload DoS).

**Client-side wiring** — apply `inputMode`, `maxLength`, `pattern`, and `onChange` filters to:
- `src/routes/auth.tsx` (email, password, OTP, name, phone)
- `src/routes/checkout.tsx` (all address fields — reuse a new `<FormField>` primitive)
- `src/routes/account.addresses.tsx`
- Admin product forms

Phone input strips non-digits and hard-caps at 10 chars via `onChange`. Password field blocks paste of >72 chars (mitigates clipboard-dump attacks) and offers a "show" toggle. OTP field digits-only, 6 max.

**Server-side wiring** — every `createServerFn` `.inputValidator()` in:
- `src/lib/auth/auth.functions.ts`
- `src/lib/auth/otp.functions.ts`
- `src/lib/api/addresses.functions.ts`
- `src/lib/api/orders.functions.ts`
- `src/lib/api/reviews.functions.ts`
- `src/lib/api/admin-products.functions.ts`
- `src/lib/ai/search.functions.ts`

is re-audited to call the shared schemas above. Server rejects mismatched input with a generic message (no schema echo → prevents info leak).

## 2. Injection Defenses

- **SQL/NoSQL injection**: already using Drizzle parameterized queries. Audit remaining `dsql` template usages in `src/lib/ai/search.functions.ts` and `products.functions.ts`; the two `ILIKE` builders that interpolate keywords already escape `\`, `%`, `_` — extend to also strip null bytes and cap keyword length at 40 chars each, max 6 keywords.
- **SSTI**: email templates in `src/lib/email/mailer.server.ts` — audit `esc()` covers `<`, `>`, `&`, `"`, `'`, backtick, `{{`, `${` sequences so no user string can be interpreted as a template expression. Reject values containing `${`, `<%`, `{{` before render.
- **Secret leak**: add a `redactError()` helper used by every server-fn `catch` block to strip `DATABASE_URL`, `JWT_SECRET`, `EMAIL_PASS`, `GEMINI_API_KEY`, `CLOUDINARY_*` substrings from error messages before returning to the client. Also add `X-Powered-By: none` and remove any accidental `console.log(process.env…)` calls.

## 3. Replay-Attack Protection

- OTPs already single-use — add a `used_at` timestamp column check and a per-email rate limit (max 5 OTP requests / 15 min, max 5 verify attempts / OTP) tracked in an in-memory LRU keyed by email hash (Worker-safe; resets per instance, fine for abuse control).
- Login: add a short-lived nonce cookie (`opstore_csrf`) and require the same value in a request header for POST server functions that mutate state (checkout, address save, review submit, admin mutations). TanStack server-fn middleware attaches header automatically.
- JWT already has `exp` (30d). Add `iat` check rejecting tokens issued before user's `password_changed_at` (new nullable column on `users`, lazily added in `schema-extra.server.ts`).

## 4. Clipboard-Attack Mitigation

- Password field: `autoComplete="new-password"` on signup, `"current-password"` on login; `spellCheck={false}`.
- Payment-adjacent fields (currently none — COD/UPI/card labels are informational): document that no card PAN is captured in-app.
- Add a subtle warning banner on the password field: "Paste detected — verify the value" when a paste event fires and the pasted length differs from expected password bounds.

## 5. Pincode Auto-Fill (Checkout + Address Book)

- Use the free **India Post PIN Code API** (`https://api.postalpincode.in/pincode/{pin}`) — no key required.
- New client hook `src/lib/hooks/use-pincode-lookup.ts` (debounced 400 ms, cached per session).
- On 6-digit entry in the Pincode field:
  1. Fetch → parse → auto-populate `city` (District), `state`, `country = "India"`.
  2. City/State/Country inputs become `readOnly` with a muted style + lock icon; a small "Change PIN" link resets them.
  3. If lookup fails, show inline error "PIN not recognised" and keep fields locked-empty until a valid PIN is entered.
- Applied to `src/routes/checkout.tsx` and `src/routes/account.addresses.tsx`.

## 6. AI Suggestions Rail on Product Pages

- New server fn `aiSuggestFn` in `src/lib/ai/suggest.functions.ts`:
  1. Load the current product (id, name, category, audience, tags, price, description).
  2. Ask Gemini (via existing `chatCompletion` in `gateway.server.ts`) to return JSON: `{ keywords: string[], categories: string[], priceBand: [min,max], audience }` describing "what a shopper who viewed this would also like".
  3. Run a Drizzle query using those hints (same filter builder as `aiSearchFn`) excluding the current product, ordering by category match + price proximity, limit 12.
  4. Cache result per-product-id in memory for 10 min to save Gemini calls.
- Existing `SuggestionsRail` component already exists — replace its data source on `src/routes/p.$slug.tsx` from `relatedProductsFn` to `aiSuggestFn`, keep visual identical, ensure 10–12 items.
- If Gemini fails, fall back to `relatedProductsFn`.

## 7. Verification

- Manual: sign-up flow, OTP, login, place order with COD, submit review with image.
- Automated smoke via Playwright headless: submit malicious payloads (`' OR 1=1--`, `<script>`, `{{7*7}}`, 100 KB string) and confirm 400 responses; enter pincode `110001` and verify "New Delhi / Delhi" autofills and locks; open a PDP and confirm 10–12 cards render.

---

## Technical Notes

- No new package dependencies required (India Post API is fetch-only).
- Zod is already installed and used in server fns.
- Rate limiting uses a simple `Map` keyed by SHA-256(email) → sliding window; Worker-instance-scoped is acceptable for a per-user abuse cap alongside DB-side single-use OTP guarantees.
- Schema additions (`password_changed_at`, otp `used_at`) go through the existing `ensureExtraSchema()` lazy migrator in `src/lib/schema-extra.server.ts` — no manual `drizzle-kit push` needed.
- All new files stay ≤200 LOC; no changes to routing or design tokens.
