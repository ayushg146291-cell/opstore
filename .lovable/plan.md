# Security Audit + Hardening Plan

This is a large, multi-part request. I'll do it in three phases so you can review findings before I ship the invasive middleware changes.

---

## Phase 1 — Audit (read-only, no code changes)

I'll grep and read across:

- **Auth**: `src/lib/auth/*.functions.ts`, `session.server.ts`, `jwt.server.ts`, `otp.*`, `src/routes/auth.tsx`
- **Checkout / Cart / Orders**: `src/routes/checkout.tsx`, `cart.tsx`, `src/lib/api/orders.functions.ts`, `cart.ts`, `addresses.functions.ts`
- **Admin**: `src/routes/admin.*.tsx`, `src/lib/api/admin-products.functions.ts`, `src/lib/auth/admin.functions.ts`, `reviews.functions.ts`

I'll produce a categorized findings report (Critical / High / Medium / Low) covering:

- Missing `requireUser` / `requireAdmin` on any server fn that reads or mutates data
- IDOR (user can pass someone else's id/orderId/addressId)
- Raw SQL / `dsql` template usage with untrusted input
- Server-side validation gaps (fns without `.inputValidator()`)
- Price / total recomputation on the server (never trust client cart totals)
- Stock/quantity race conditions on order creation
- Email/PII leakage in error messages
- Missing indexes on hot query paths that create DoS risk
- Cookie flags (`httpOnly`, `secure`, `sameSite`) and JWT `iat`/revocation
- Admin routes leaking data to non-admins during SSR

Deliverable: a written report in chat, plus fixes for anything **Critical/High** applied immediately in the same phase.

---

## Phase 2 — Rate limiting, brute-force lockout, CSRF

Since this backend has no rate-limiting primitive (see project rules), I'll build an ad-hoc one on Postgres, scoped narrowly to auth surfaces:

**New table** `rate_limits` (migration in `src/lib/schema-extra.server.ts`):
```
key text pk, window_start timestamptz, count int, locked_until timestamptz
```

**Helper** `src/lib/security/rate-limit.server.ts`:
- `checkAndBump(key, { limit, windowSec, lockoutSec })` — atomic upsert
- Keys: `login:<email>`, `login:ip:<ip>`, `otp-req:<email>`, `otp-verify:<email>`, `reset-req:<email>`
- Limits: login 5/15min → 30min lockout; OTP request 3/10min; OTP verify already has `MAX_ATTEMPTS=5` — add table-backed IP limit too
- IP from `getRequestIP({ xForwardedFor: true })`

**Wire into**: `loginFn`, `signupFn`, `requestSignupOtpFn`, `verifySignupOtpFn`, `requestPasswordResetFn`, `resetPasswordFn`.

**CSRF** for state-changing server functions:
- TanStack server functions are same-origin RPC over POST with a custom content-type, which already blocks classic HTML-form CSRF. But to be defense-in-depth for admin actions I'll add:
  - `opstore_csrf` double-submit cookie set on first GET (`getMeFn` and root loader)
  - Middleware `requireCsrf` compares `x-csrf-token` header (auto-attached by a small client middleware in `src/start.ts`) against the cookie
  - Applied to: all admin `*Fn` (products, reviews moderation, customers), `logoutFn`, `addAddressFn`/update/delete, `placeOrderFn`, `resetPasswordFn`
- Read-only fns (`getMeFn`, product/category listing) stay unguarded.

---

## Phase 3 — Checkout E2E tests

Playwright script under `/tmp/browser/checkout/` (matches project's browser-use flow, not committed as CI):
1. Seed a test user via signup
2. Log in, verify checkout email field is `readOnly` and prefilled
3. Navigate to a PDP, select a non-default variant, add to cart
4. Go to checkout, type PIN `560001`, verify city/state auto-fill and are disabled
5. Submit order, assert redirect to `/order/:id` and DB row created

Screenshots at each step under `/tmp/browser/checkout/screenshots/`. I'll report pass/fail in chat.

Because the project has no committed E2E harness, I'll ask before adding one to `package.json` / CI — the browser-use script is sufficient to *verify* the flow today.

---

## Technical notes

- Rate-limit table needs `GRANT` for `authenticated` + `service_role` and RLS off (server-only access via service key path).
- CSRF cookie: `sameSite=lax`, not `httpOnly` (client middleware must read it), `secure` in prod.
- I'll skip changing the JWT scheme (rotating secret / adding `jti` blacklist) unless the audit turns up an active exploit — it's a bigger change than this request warrants.

---

## Order of execution

1. Phase 1 audit + fix Critical/High findings inline
2. Phase 2 rate-limit + CSRF
3. Phase 3 Playwright E2E run + report

Approve and I'll start with Phase 1.
