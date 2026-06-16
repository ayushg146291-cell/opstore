import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listUsersFn } from "@/lib/auth/admin.functions";
import { useOrders } from "@/lib/api/orders";
import { formatPrice } from "@/lib/format";
import { productsApi } from "@/lib/api/products";

export const Route = createFileRoute("/admin/")({
  component: Dashboard,
});

function Dashboard() {
  const orders = useOrders((s) => s.orders, { admin: true });
  const listUsers = useServerFn(listUsersFn);
  const { data: usersList = [] } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => listUsers(),
  });
  const { data: products = [] } = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => productsApi.list(),
  });
  const userCount = usersList.length;
  const revenue = orders.reduce((n, o) => n + o.total, 0);
  const aov = orders.length ? revenue / orders.length : 0;

  return (
    <div className="space-y-8">
      <header>
        <span className="eyebrow text-accent">Overview</span>
        <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Dashboard</h1>
      </header>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Revenue" value={formatPrice(revenue)} />
        <Stat label="Orders" value={orders.length.toString()} />
        <Stat label="Customers" value={userCount.toString()} />
        <Stat label="Avg. order" value={formatPrice(Math.round(aov))} />
      </div>

      <section className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-hairline">
          <header className="flex items-center justify-between border-b border-hairline px-5 py-3">
            <h2 className="text-sm font-semibold">Recent orders</h2>
            <Link to="/admin/orders" className="text-xs underline text-muted-foreground">All</Link>
          </header>
          {orders.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div>
                    <div className="font-mono font-medium text-xs">{o.id.slice(0, 8)}</div>
                    <div className="text-xs text-muted-foreground">{o.email} · <span className="capitalize">{o.status}</span></div>
                  </div>
                  <div className="font-medium">{formatPrice(o.total)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-hairline">
          <header className="border-b border-hairline px-5 py-3">
            <h2 className="text-sm font-semibold">Catalog</h2>
          </header>
          <div className="grid grid-cols-3 divide-x divide-hairline">
            {(["women", "men", "kids"] as const).map((a) => {
              const count = products.filter((p) => p.audience === a).length;
              return (
                <div key={a} className="p-5 text-center">
                  <div className="eyebrow capitalize">{a}</div>
                  <div className="mt-2 text-2xl font-semibold">{count}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-hairline p-5">
      <div className="eyebrow">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tighter">{value}</div>
    </div>
  );
}
