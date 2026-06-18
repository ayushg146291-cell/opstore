import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/api/auth";
import { useOrders } from "@/lib/api/orders";
import { useWishlist } from "@/lib/api/cart";
import { useAddresses } from "@/lib/api/addresses";
import { formatPrice } from "@/lib/format";

export const Route = createFileRoute("/account/")({
  head: () => ({
    meta: [
      { title: "Account — OPstore" },
      { name: "description", content: "Your OPstore account — recent orders, saved addresses, and wishlist at a glance." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountHome,
});

function AccountHome() {
  useAuth((s) => s.user);
  const orders = useOrders((s) => s.orders);
  const addresses = useAddresses((s) => s.addresses);
  const wishCount = useWishlist((s) => s.ids.length);

  return (
    <div className="space-y-8">
      <section className="grid sm:grid-cols-3 gap-4">
        <Stat label="Orders" value={orders.length.toString()} to="/account/orders" />
        <Stat label="Addresses" value={addresses.length.toString()} to="/account/addresses" />
        <Stat label="Wishlist" value={wishCount.toString()} to="/account/wishlist" />
      </section>

      <section className="rounded-lg border border-hairline p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent orders</h2>
          <Link to="/account/orders" className="text-xs text-muted-foreground underline">View all</Link>
        </div>
        {orders.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            No orders yet — your purchases will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-hairline">
            {orders.slice(0, 3).map((o) => (
              <li key={o.id}>
                <Link
                  to="/account/orders/$id"
                  params={{ id: o.id }}
                  className="flex items-center justify-between py-4 hover:bg-secondary/50 px-2 -mx-2 rounded-md"
                >
                  <div className="text-sm">
                    <div className="font-mono font-medium text-xs">{o.id.slice(0, 8)}</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(o.createdAt).toLocaleDateString("en-IN")} · {o.lines.length} item(s)
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <div className="font-medium">{formatPrice(o.total)}</div>
                    <div className="text-xs capitalize text-muted-foreground">{o.status}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, to }: { label: string; value: string; to: string }) {
  return (
    <Link to={to} className="rounded-lg border border-hairline p-6 hover:border-foreground transition-colors">
      <div className="eyebrow">{label}</div>
      <div className="mt-2 text-3xl font-semibold tracking-tighter">{value}</div>
    </Link>
  );
}
