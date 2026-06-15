import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/api/auth";
import { useOrders } from "@/lib/api/orders";
import { formatPrice } from "@/lib/format";

export const Route = createFileRoute("/account/orders")({
  head: () => ({ meta: [{ title: "Orders — OPstore" }, { name: "robots", content: "noindex" }] }),
  component: Orders,
});

function Orders() {
  const user = useAuth((s) => s.user)!;
  const allOrders = useOrders((s) => s.orders);
  const orders = allOrders.filter(
    (o) => o.userId === user.id || o.email.toLowerCase() === user.email.toLowerCase(),
  );

  return (
    <div className="rounded-lg border border-hairline">
      <header className="border-b border-hairline px-6 py-4">
        <h2 className="text-sm font-semibold">Your orders</h2>
      </header>
      {orders.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">No orders yet.</p>
      ) : (
        <ul className="divide-y divide-hairline">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                to="/account/orders/$id"
                params={{ id: o.id }}
                className="flex items-center gap-4 px-6 py-4 hover:bg-secondary/50"
              >
                <div className="flex -space-x-2">
                  {o.lines.slice(0, 3).map((l) => (
                    <div key={l.variantId} className="size-10 overflow-hidden rounded-full ring-2 ring-canvas bg-secondary">
                      <img src={l.image} alt="" className="size-full object-cover" />
                    </div>
                  ))}
                </div>
                <div className="flex-1 text-sm">
                  <div className="font-mono font-medium">{o.id}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(o.createdAt).toLocaleDateString("en-IN")} · {o.lines.length} item(s) · {o.status}
                  </div>
                </div>
                <div className="text-sm font-medium">{formatPrice(o.total)}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
