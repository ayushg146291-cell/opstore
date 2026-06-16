import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useOrders, type OrderStatus } from "@/lib/api/orders";
import { formatPrice } from "@/lib/format";

const statuses: OrderStatus[] = ["placed", "paid", "shipped", "delivered", "cancelled"];

export const Route = createFileRoute("/admin/orders")({
  component: AdminOrders,
});

function AdminOrders() {
  const orders = useOrders((s) => s.orders, { admin: true });
  const setStatus = useOrders((s) => s.setStatus, { admin: true });
  const [filter, setFilter] = useState<OrderStatus | "all">("all");

  const list = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  return (
    <div className="space-y-6">
      <header>
        <span className="eyebrow text-accent">Operations</span>
        <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Orders</h1>
      </header>

      <div className="flex flex-wrap gap-1 rounded-full border border-hairline p-1 text-xs w-fit">
        {(["all", ...statuses] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-full px-4 py-1.5 capitalize ${filter === s ? "bg-foreground text-canvas" : "text-muted-foreground"}`}
          >
            {s}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-lg border border-hairline py-16 text-center text-sm text-muted-foreground">
          No orders.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-hairline">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {list.map((o) => (
                <tr key={o.id} className="hover:bg-secondary/30">
                  <td className="px-5 py-3 font-mono font-medium text-xs">{o.id.slice(0, 8)}</td>
                  <td className="px-5 py-3">
                    <div>{o.address.fullName}</div>
                    <div className="text-xs text-muted-foreground">{o.email}</div>
                  </td>
                  <td className="px-5 py-3 text-xs text-muted-foreground">
                    {new Date(o.createdAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-5 py-3 text-right font-medium">{formatPrice(o.total)}</td>
                  <td className="px-5 py-3">
                    <select
                      value={o.status}
                      onChange={(e) => void setStatus(o.id, e.target.value as OrderStatus)}
                      className="rounded-full border border-hairline bg-canvas px-3 py-1 text-xs capitalize"
                    >
                      {statuses.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
