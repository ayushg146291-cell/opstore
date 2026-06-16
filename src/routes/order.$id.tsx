import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { useOrders } from "@/lib/api/orders";
import { formatPrice } from "@/lib/format";

export const Route = createFileRoute("/order/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Order ${params.id} — OPstore` },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderPage,
});

function OrderPage() {
  const { id } = Route.useParams();
  const order = useOrders((s) => s.get(id));

  if (!order) {
    return (
      <div className="min-h-screen bg-canvas">
        <StoreHeader />
        <main className="mx-auto max-w-xl px-6 py-24 text-center">
          <h1 className="text-2xl font-semibold">Order not found</h1>
          <Link to="/" className="mt-4 inline-block underline text-sm">Back home</Link>
        </main>
        <StoreFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <div className="rounded-lg border border-hairline bg-surface p-10 text-center">
          <CheckCircle2 className="mx-auto size-12 text-accent" />
          <span className="eyebrow text-accent mt-4 block">Confirmed</span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tighter">Thank you for your order</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Order <span className="font-mono font-medium text-foreground">{order.id.slice(0, 8)}</span> — a confirmation
            has been sent to {order.email}.
          </p>
        </div>

        <section className="mt-10 rounded-lg border border-hairline p-6">
          <h2 className="text-sm font-semibold mb-4">Items</h2>
          <ul className="divide-y divide-hairline">
            {order.lines.map((l) => (
              <li key={l.variantId} className="flex gap-4 py-4">
                <div className="size-16 overflow-hidden rounded-md bg-secondary">
                  <img src={l.image} alt={l.name} className="size-full object-cover" />
                </div>
                <div className="flex-1 text-sm">
                  <div className="font-medium">{l.name}</div>
                  <div className="text-xs text-muted-foreground">{l.color} · {l.size} · ×{l.quantity}</div>
                </div>
                <div className="text-sm font-medium">{formatPrice(l.price * l.quantity)}</div>
              </li>
            ))}
          </ul>

          <dl className="mt-5 space-y-2 border-t border-hairline pt-5 text-sm">
            <Row label="Subtotal" value={formatPrice(order.subtotal)} />
            <Row label="Shipping" value={order.shipping === 0 ? "Free" : formatPrice(order.shipping)} />
            <Row label="Payment" value={order.payment === "cod" ? "Cash on delivery" : order.payment.toUpperCase()} />
          </dl>
          <div className="mt-4 flex justify-between border-t border-hairline pt-4 text-base font-semibold">
            <span>Total</span>
            <span>{formatPrice(order.total)}</span>
          </div>
        </section>

        <section className="mt-6 grid sm:grid-cols-2 gap-4">
          <div className="rounded-lg border border-hairline p-6 text-sm">
            <h3 className="eyebrow mb-3">Shipping to</h3>
            <p className="font-medium">{order.address.fullName}</p>
            <p className="text-muted-foreground">
              {order.address.line1}
              {order.address.line2 ? `, ${order.address.line2}` : ""}
              <br />
              {order.address.city}, {order.address.state} {order.address.pincode}
              <br />
              {order.address.country}
              <br />
              {order.address.phone}
            </p>
          </div>
          <div className="rounded-lg border border-hairline p-6 text-sm">
            <h3 className="eyebrow mb-3">Status</h3>
            <p className="font-medium capitalize">{order.status}</p>
            <p className="mt-2 text-muted-foreground text-xs">
              Placed on {new Date(order.createdAt).toLocaleString("en-IN")}
            </p>
          </div>
        </section>

        <div className="mt-10 flex justify-center gap-3">
          <Link to="/" className="rounded-full border border-hairline px-6 py-3 text-[13px] font-medium hover:bg-secondary">
            Continue shopping
          </Link>
          <Link to="/account/orders" className="rounded-full bg-foreground px-6 py-3 text-[13px] font-medium text-canvas">
            View all orders
          </Link>
        </div>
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

// keep linter happy with notFound import for future expansion
void notFound;
