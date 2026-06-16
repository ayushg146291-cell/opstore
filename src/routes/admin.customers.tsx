import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listUsersFn } from "@/lib/auth/admin.functions";
import { useOrders } from "@/lib/api/orders";
import { formatPrice } from "@/lib/format";

export const Route = createFileRoute("/admin/customers")({
  component: AdminCustomers,
});

function AdminCustomers() {
  const listUsers = useServerFn(listUsersFn);
  const { data: users = [] } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => listUsers(),
  });
  const orders = useOrders((s) => s.orders, { admin: true });

  return (
    <div className="space-y-6">
      <header>
        <span className="eyebrow text-accent">CRM</span>
        <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Customers</h1>
      </header>

      <div className="overflow-hidden rounded-lg border border-hairline">
        <table className="w-full text-sm">
          <thead className="bg-secondary text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-5 py-3">Customer</th>
              <th className="px-5 py-3">Email</th>
              <th className="px-5 py-3">Joined</th>
              <th className="px-5 py-3 text-right">Orders</th>
              <th className="px-5 py-3 text-right">Lifetime value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {users.map((u) => {
              const mine = orders.filter((o) => o.userId === u.id || o.email.toLowerCase() === u.email.toLowerCase());
              const ltv = mine.reduce((n, o) => n + o.total, 0);
              return (
                <tr key={u.id} className="hover:bg-secondary/30">
                  <td className="px-5 py-3 font-medium">
                    {u.name}
                    {u.isAdmin && (
                      <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-accent">
                        Admin
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{u.email}</td>
                  <td className="px-5 py-3 text-xs text-muted-foreground">
                    {new Date(u.createdAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-5 py-3 text-right">{mine.length}</td>
                  <td className="px-5 py-3 text-right font-medium">{formatPrice(ltv)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
