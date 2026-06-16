import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { Price } from "@/components/store/Price";
import { useCart } from "@/lib/api/cart";
import { productsApi } from "@/lib/api/products";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your bag — OPstore" },
      { name: "description", content: "Review the pieces in your bag and continue to checkout." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

const FREE_SHIPPING = 4999;

function CartPage() {
  const items = useCart((s) => s.items);
  const remove = useCart((s) => s.remove);
  const setQty = useCart((s) => s.setQty);
  const { data: products = [] } = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => productsApi.list(),
  });

  const lines = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      const variant = product?.variants.find((v) => v.id === item.variantId);
      if (!product || !variant) return null;
      return { item, product, variant, line: product.price * item.quantity };
    })
    .filter(Boolean) as {
    item: (typeof items)[number];
    product: Product;
    variant: Product["variants"][number];
    line: number;
  }[];

  const subtotal = lines.reduce((n, l) => n + l.line, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING ? 0 : 299;
  const total = subtotal + shipping;

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-6 py-12">
        <header className="mb-10 flex items-end justify-between border-b border-hairline pb-6">
          <div>
            <span className="eyebrow text-accent">Bag</span>
            <h1 className="mt-2 text-4xl font-semibold tracking-tighter">Your bag</h1>
          </div>
          <p className="text-sm text-muted-foreground">{lines.length} {lines.length === 1 ? "item" : "items"}</p>
        </header>

        {lines.length === 0 ? (
          <EmptyBag />
        ) : (
          <div className="grid lg:grid-cols-[1fr_360px] gap-12">
            <ul className="divide-y divide-hairline">
              {lines.map(({ item, product, variant, line }) => (
                <li key={item.id} className="flex gap-5 py-6">
                  <Link
                    to="/p/$slug"
                    params={{ slug: product.slug }}
                    className="shrink-0 size-28 overflow-hidden rounded-md bg-secondary"
                  >
                    <img src={product.images[0]} alt={product.name} className="size-full object-cover" />
                  </Link>
                  <div className="flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <Link to="/p/$slug" params={{ slug: product.slug }} className="text-sm font-medium hover:underline">
                          {product.name}
                        </Link>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {variant.color} · Size {variant.size}
                        </p>
                      </div>
                      <button
                        onClick={() => remove(item.id)}
                        className="p-1 text-muted-foreground hover:text-foreground"
                        aria-label="Remove"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <div className="inline-flex items-center rounded-full border border-hairline">
                        <button
                          onClick={() => setQty(item.id, Math.max(1, item.quantity - 1))}
                          className="p-2 hover:text-accent"
                          aria-label="Decrease"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-medium">{item.quantity}</span>
                        <button
                          onClick={() => setQty(item.id, item.quantity + 1)}
                          className="p-2 hover:text-accent"
                          aria-label="Increase"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                      <Price amount={line} className="text-sm" />
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <aside className="h-fit rounded-lg border border-hairline bg-surface p-6 lg:sticky lg:top-24">
              <h2 className="text-sm font-semibold">Order summary</h2>
              <dl className="mt-5 space-y-3 text-sm">
                <Row label="Subtotal" value={formatPrice(subtotal)} />
                <Row
                  label="Shipping"
                  value={shipping === 0 ? "Free" : formatPrice(shipping)}
                />
                {subtotal > 0 && subtotal < FREE_SHIPPING && (
                  <p className="text-[11px] text-muted-foreground">
                    Add {formatPrice(FREE_SHIPPING - subtotal)} more for free shipping across India.
                  </p>
                )}
              </dl>
              <div className="mt-5 flex justify-between border-t border-hairline pt-5 text-base font-semibold">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
              <Link
                to="/checkout"
                className="mt-6 block w-full rounded-full bg-foreground py-4 text-center text-[13px] font-semibold uppercase tracking-widest text-canvas hover:bg-foreground/90 transition-colors"
              >
                Checkout
              </Link>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">
                Cash on delivery available · 30-day returns
              </p>
            </aside>
          </div>
        )}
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

function EmptyBag() {
  return (
    <div className="mx-auto max-w-md rounded-lg border border-hairline py-20 text-center">
      <p className="eyebrow text-accent">Empty</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight">Your bag is empty</h2>
      <p className="mt-3 text-sm text-muted-foreground">
        Begin with our latest edit — quietly considered pieces, made to last.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link
          to="/c/$audience"
          params={{ audience: "women" }}
          className="rounded-full bg-foreground px-6 py-3 text-[13px] font-medium text-canvas hover:bg-foreground/90"
        >
          Shop Women
        </Link>
        <Link
          to="/c/$audience"
          params={{ audience: "men" }}
          className="rounded-full border border-hairline px-6 py-3 text-[13px] font-medium hover:bg-secondary"
        >
          Shop Men
        </Link>
      </div>
    </div>
  );
}
