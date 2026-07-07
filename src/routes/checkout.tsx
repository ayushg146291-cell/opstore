import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { useCart } from "@/lib/api/cart";
import { productsApi } from "@/lib/api/products";
import { useOrders, type Address, type OrderLine } from "@/lib/api/orders";
import { useAuth } from "@/lib/api/auth";
import { useAddresses } from "@/lib/api/addresses";
import { formatPrice, DEFAULT_COUNTRY } from "@/lib/format";
import { usePincodeLookup } from "@/lib/hooks/use-pincode-lookup";
import { clientFilters } from "@/lib/security/validation";
import { toast } from "sonner";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — OPstore" },
      { name: "description", content: "Complete your OPstore order." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutPage,
});

const FREE_SHIPPING = 4999;

function CheckoutPage() {
  const navigate = useNavigate();
  const items = useCart((s) => s.items);
  const clear = useCart((s) => s.clear);
  const user = useAuth((s) => s.user);
  const place = useOrders((s) => s.place);
  const allAddresses = useAddresses((s) => s.addresses);
  const savedAddresses = user ? allAddresses : [];
  const addAddress = useAddresses((s) => s.add);

  const { data: products = [] } = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => productsApi.list(),
  });

  const lines: OrderLine[] = items
    .map((i) => {
      const p = products.find((x) => x.id === i.productId);
      const v = p?.variants.find((x) => x.id === i.variantId);
      if (!p || !v) return null;
      return {
        productId: p.id,
        variantId: v.id,
        slug: p.slug,
        name: p.name,
        image: p.images[0],
        color: v.color,
        size: v.size,
        price: p.price,
        quantity: i.quantity,
      };
    })
    .filter((x): x is OrderLine => x !== null);

  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING ? 0 : 299;
  const total = subtotal + shipping;

  const def = savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0];
  const [email, setEmail] = useState(user?.email ?? "");
  useEffect(() => { if (user?.email) setEmail(user.email); }, [user?.email]);
  const [addr, setAddr] = useState<Address>(
    def
      ? {
          fullName: def.fullName, phone: def.phone, line1: def.line1, line2: def.line2,
          city: def.city, state: def.state, pincode: def.pincode, country: def.country,
        }
      : {
          fullName: user?.name ?? "", phone: "", line1: "", line2: "",
          city: "", state: "", pincode: "", country: DEFAULT_COUNTRY,
        },
  );

  const { info: pinInfo, status: pinStatus } = usePincodeLookup(addr.pincode);
  useEffect(() => {
    if (pinInfo) {
      setAddr((a) => ({ ...a, city: pinInfo.city, state: pinInfo.state, country: pinInfo.country }));
    }
  }, [pinInfo]);
  const locked = pinStatus === "ok" && !!pinInfo;

  const [payment, setPayment] = useState<"cod" | "upi" | "card">("cod");
  const [saveAddr, setSaveAddr] = useState(true);
  const [placing, setPlacing] = useState(false);
  // Stable idempotency key per checkout mount — retries reuse it so a
  // network hiccup can't create two orders for the same submit.
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `ck-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );

  if (lines.length === 0) {
    return (
      <div className="min-h-screen bg-canvas">
        <StoreHeader />
        <main className="mx-auto max-w-xl px-6 py-24 text-center">
          <h1 className="text-2xl font-semibold">Your bag is empty</h1>
          <p className="mt-2 text-sm text-muted-foreground">Add a few pieces before checking out.</p>
          <Link
            to="/c/$audience"
            params={{ audience: "women" }}
            className="mt-6 inline-block rounded-full bg-foreground px-6 py-3 text-[13px] text-canvas"
          >
            Start shopping
          </Link>
        </main>
        <StoreFooter />
      </div>
    );
  }

  async function onPlace(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      toast.error("Please sign in to place an order");
      navigate({ to: "/auth", search: { redirect: "/checkout" } });
      return;
    }
    if (!/^[6-9]\d{9}$/.test(addr.phone)) { toast.error("Enter a valid 10-digit mobile"); return; }
    if (!/^[1-9]\d{5}$/.test(addr.pincode)) { toast.error("Enter a valid 6-digit PIN"); return; }
    if (!locked) { toast.error("Please enter a valid PIN code so we can verify the city and state"); return; }
    setPlacing(true);
    try {
      if (saveAddr) {
        await addAddress(user.id, addr, savedAddresses.length === 0);
      }
      const order = await place({
        lines: lines.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity })),
        address: addr,
        payment,
        idempotencyKey: idempotencyKeyRef.current,
      });
      clear();
      toast.success(`Order placed`);
      navigate({ to: "/order/$id", params: { id: order.id } });
    } catch (err) {
      toast.error((err as Error).message || "Could not place order");
      setPlacing(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-6 py-12">
        <header className="mb-10 border-b border-hairline pb-6">
          <span className="eyebrow text-accent">Checkout</span>
          <h1 className="mt-2 text-4xl font-semibold tracking-tighter">Checkout</h1>
        </header>

        <form onSubmit={onPlace} className="grid lg:grid-cols-[1fr_380px] gap-12">
          <div className="space-y-10">
            <section>
              <h2 className="text-sm font-semibold mb-4">Contact</h2>
              <Input
                label="Email"
                type="email"
                value={email}
                onChange={setEmail}
                required
                maxLength={254}
                autoComplete="email"
                readOnly={!!user}
                locked={!!user}
              />
              {!user ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  <Link to="/auth" search={{ redirect: "/checkout" }} className="underline">Sign in</Link>{" "}
                  to place this order.
                </p>
              ) : (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Signed in — this order will use your account email.
                </p>
              )}
            </section>

            <section>
              <h2 className="text-sm font-semibold mb-4">Shipping address</h2>
              {savedAddresses.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-2">
                  {savedAddresses.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setAddr({
                        fullName: s.fullName, phone: s.phone, line1: s.line1, line2: s.line2,
                        city: s.city, state: s.state, pincode: s.pincode, country: s.country,
                      })}
                      className="rounded-full border border-hairline px-4 py-2 text-xs hover:border-foreground"
                    >
                      {s.fullName} · {s.city}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Input label="Full name" value={addr.fullName} onChange={(v) => setAddr({ ...addr, fullName: clientFilters.stripControl(v, 80) })} required maxLength={80} autoComplete="name" />
                <Input
                  label="Mobile (10 digits)"
                  value={addr.phone}
                  onChange={(v) => setAddr({ ...addr, phone: clientFilters.digitsOnly(v, 10) })}
                  required
                  maxLength={10}
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  autoComplete="tel-national"
                />
                <Input className="col-span-2" label="Address line 1" value={addr.line1} onChange={(v) => setAddr({ ...addr, line1: clientFilters.stripControl(v, 200) })} required maxLength={200} autoComplete="address-line1" />
                <Input className="col-span-2" label="Address line 2 (optional)" value={addr.line2 ?? ""} onChange={(v) => setAddr({ ...addr, line2: clientFilters.stripControl(v, 200) })} maxLength={200} autoComplete="address-line2" />
                <Input
                  label="PIN code"
                  value={addr.pincode}
                  onChange={(v) => setAddr({ ...addr, pincode: clientFilters.digitsOnly(v, 6) })}
                  required
                  maxLength={6}
                  inputMode="numeric"
                  pattern="[1-9][0-9]{5}"
                  autoComplete="postal-code"
                  hint={
                    pinStatus === "loading" && addr.pincode.length === 6 ? "Looking up…"
                    : pinStatus === "invalid" ? "PIN not recognised"
                    : pinStatus === "error" ? "Lookup failed — check connection"
                    : undefined
                  }
                />
                <Input label="Country" value={addr.country} onChange={() => {}} readOnly locked />
                <Input label="City" value={addr.city} onChange={() => {}} readOnly locked required />
                <Input label="State" value={addr.state} onChange={() => {}} readOnly locked required />
              </div>
              {locked && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  City, state, and country are auto-filled from your PIN code. Change the PIN to update.
                </p>
              )}
              {user && (
                <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={saveAddr} onChange={(e) => setSaveAddr(e.target.checked)} />
                  Save this address for next time
                </label>
              )}
            </section>

            <section>
              <h2 className="text-sm font-semibold mb-4">Payment</h2>
              <div className="space-y-2">
                {[
                  { v: "cod", label: "Cash on delivery", hint: "Pay when your order arrives" },
                  { v: "upi", label: "UPI", hint: "PhonePe, GPay, Paytm" },
                  { v: "card", label: "Credit / Debit card", hint: "Visa, Mastercard, Rupay" },
                ].map((m) => (
                  <label
                    key={m.v}
                    className={`flex cursor-pointer items-start gap-3 rounded-md border p-4 text-sm ${
                      payment === m.v ? "border-foreground bg-secondary" : "border-hairline"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      checked={payment === m.v}
                      onChange={() => setPayment(m.v as typeof payment)}
                      className="mt-1"
                    />
                    <div>
                      <div className="font-medium">{m.label}</div>
                      <div className="text-xs text-muted-foreground">{m.hint}</div>
                    </div>
                  </label>
                ))}
              </div>
            </section>
          </div>

          <aside className="h-fit rounded-lg border border-hairline bg-surface p-6 lg:sticky lg:top-24">
            <h2 className="text-sm font-semibold">Your order</h2>
            <ul className="mt-5 space-y-4 max-h-72 overflow-auto pr-2">
              {lines.map((l) => (
                <li key={l.variantId} className="flex gap-3">
                  <div className="size-14 shrink-0 overflow-hidden rounded-md bg-secondary">
                    <img src={l.image} alt={l.name} className="size-full object-cover" />
                  </div>
                  <div className="flex-1 text-xs">
                    <div className="font-medium">{l.name}</div>
                    <div className="text-muted-foreground">{l.color} · {l.size} · ×{l.quantity}</div>
                  </div>
                  <div className="text-xs font-medium">{formatPrice(l.price * l.quantity)}</div>
                </li>
              ))}
            </ul>
            <dl className="mt-5 space-y-2 border-t border-hairline pt-5 text-sm">
              <Row label="Subtotal" value={formatPrice(subtotal)} />
              <Row label="Shipping" value={shipping === 0 ? "Free" : formatPrice(shipping)} />
            </dl>
            <div className="mt-4 flex justify-between border-t border-hairline pt-4 text-base font-semibold">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </div>
            <button
              type="submit"
              disabled={placing}
              className="mt-6 w-full rounded-full bg-foreground py-4 text-[13px] font-semibold uppercase tracking-widest text-canvas hover:bg-foreground/90 disabled:opacity-60"
            >
              {placing ? "Placing…" : "Place order"}
            </button>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">Secure checkout · 30-day returns</p>
          </aside>
        </form>
      </main>
      <StoreFooter />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function Input({
  label, value, onChange, type = "text", required, className, maxLength, inputMode, pattern, autoComplete, readOnly, locked, hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  className?: string;
  maxLength?: number;
  inputMode?: "numeric" | "text" | "email" | "tel" | "url" | "search" | "decimal";
  pattern?: string;
  autoComplete?: string;
  readOnly?: boolean;
  locked?: boolean;
  hint?: string;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="eyebrow mb-1.5 flex items-center gap-1">
        {label}
        {locked && <Lock className="size-3 text-muted-foreground" aria-label="Auto-filled from PIN code" />}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        maxLength={maxLength}
        inputMode={inputMode}
        pattern={pattern}
        autoComplete={autoComplete}
        readOnly={readOnly}
        tabIndex={readOnly ? -1 : undefined}
        aria-readonly={readOnly}
        className={`w-full rounded-md border border-hairline bg-canvas px-3 py-2.5 text-sm focus:border-foreground focus:outline-none ${readOnly ? "cursor-not-allowed bg-secondary/60 text-muted-foreground" : ""}`}
      />
      {hint && <span className="mt-1 block text-[11px] text-muted-foreground">{hint}</span>}
    </label>
  );
}
