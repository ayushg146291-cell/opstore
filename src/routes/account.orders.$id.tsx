import { createFileRoute, Link } from "@tanstack/react-router";
import { useOrders } from "@/lib/api/orders";
import { formatPrice } from "@/lib/format";

export const Route = createFileRoute("/account/orders/$id")({
  head: ({ params }) => ({ meta: [{ title: `Order ${params.id} — OPstore` }, { name: "robots", content: "noindex" }] }),
  component: OrderDetail,
});

function OrderDetail() {
  const { id } = Route.useParams();
  const order = useOrders((s) => s.get(id));

  if (!order) {
    return (
      <div className="rounded-lg border border-hairline p-12 text-center">
        <p className="text-sm text-muted-foreground">Order not found.</p>
        <Link to="/account/orders" className="mt-3 inline-block text-xs underline">Back to orders</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-hairline p-6">
        <span className="eyebrow text-accent">Order</span>
        <h2 className="mt-1 text-2xl font-semibold tracking-tighter font-mono">{order.id.slice(0, 8)}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {new Date(order.createdAt).toLocaleString("en-IN")} · <span className="capitalize">{order.status}</span>
        </p>
      </div>

      <div className="rounded-lg border border-hairline p-6">
        <h3 className="text-sm font-semibold mb-4">Items</h3>
        <ul className="divide-y divide-hairline">
          {order.lines.map((l) => (
            <li key={l.variantId} className="flex gap-4 py-4">
              <Link to="/p/$slug" params={{ slug: l.slug }} className="size-16 overflow-hidden rounded-md bg-secondary">
                <img src={l.image} alt={l.name} className="size-full object-cover" />
              </Link>
              <div className="flex-1 text-sm">
                <div className="font-medium">{l.name}</div>
                <div className="text-xs text-muted-foreground">{l.color} · {l.size} · ×{l.quantity}</div>
              </div>
              <div className="text-sm font-medium">{formatPrice(l.price * l.quantity)}</div>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1.5 border-t border-hairline pt-4 text-sm">
          <Row label="Subtotal" value={formatPrice(order.subtotal)} />
          <Row label="Shipping" value={order.shipping === 0 ? "Free" : formatPrice(order.shipping)} />
          <div className="flex justify-between pt-2 text-base font-semibold">
            <span>Total</span>
            <span>{formatPrice(order.total)}</span>
          </div>
        </dl>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-lg border border-hairline p-6 text-sm">
          <h3 className="eyebrow mb-3">Shipping to</h3>
          <p className="font-medium">{order.address.fullName}</p>
          <p className="text-muted-foreground">
            {order.address.line1}
            {order.address.line2 ? `, ${order.address.line2}` : ""}<br />
            {order.address.city}, {order.address.state} {order.address.pincode}<br />
            {order.address.country}<br />{order.address.phone}
          </p>
        </div>
        <div className="rounded-lg border border-hairline p-6 text-sm">
          <h3 className="eyebrow mb-3">Payment</h3>
          <p className="font-medium">
            {order.payment === "cod" ? "Cash on delivery" : order.payment.toUpperCase()}
          </p>
        </div>
      </div>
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
