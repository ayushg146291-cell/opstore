import { createFileRoute, Outlet, Link, redirect, useNavigate, isRedirect } from "@tanstack/react-router";
import { LayoutDashboard, Package, ShoppingCart, Users, Megaphone, Settings, LogOut, Star } from "lucide-react";
import { useAuth } from "@/lib/api/auth";
import { getMeFn } from "@/lib/auth/auth.functions";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — OPstore" }, { name: "robots", content: "noindex" }] }),
  // Server-side gate: verifies session + admin role via the JWT cookie
  // before any admin data loads, so non-admins never receive markup.
  beforeLoad: async () => {
    try {
      const { user } = await getMeFn();
      if (!user) throw redirect({ to: "/auth", search: { redirect: "/admin" } });
      if (!user.isAdmin) throw redirect({ to: "/" });
    } catch (e) {
      // Re-throw redirects; treat other errors as auth failure.
      if (e && typeof e === "object" && "isRedirect" in (e as any)) throw e;
      throw redirect({ to: "/auth", search: { redirect: "/admin" } });
    }
  },
  component: AdminLayout,
});

const nav: { to: "/admin" | "/admin/products" | "/admin/orders" | "/admin/customers" | "/admin/reviews" | "/admin/marketing" | "/admin/settings"; label: string; icon: typeof LayoutDashboard; exact?: boolean }[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/reviews", label: "Reviews", icon: Star },
  { to: "/admin/marketing", label: "Marketing", icon: Megaphone },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

function AdminLayout() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();

  if (!user || !user.isAdmin) {
    // beforeLoad already redirected; render nothing while hydrating.
    return null;
  }

  return (
    <div className="min-h-screen bg-canvas grid md:grid-cols-[240px_1fr]">
      <aside className="border-r border-hairline bg-surface p-5 md:sticky md:top-0 md:h-screen flex flex-col">
        <Link to="/" className="text-lg font-semibold tracking-tight">
          OP<span className="text-muted-foreground font-light">store</span>
          <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-accent">Admin</span>
        </Link>
        <nav className="mt-8 flex-1 space-y-1">
          {nav.map((l) => {
            const Icon = l.icon;
            return (
              <Link
                key={l.to}
                to={l.to}
                activeOptions={{ exact: l.exact }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
                activeProps={{ className: "flex items-center gap-3 rounded-md px-3 py-2 text-sm bg-secondary text-foreground font-medium" }}
              >
                <Icon className="size-4" />
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 border-t border-hairline pt-4 text-xs">
          <div className="font-medium truncate">{user.name}</div>
          <div className="text-muted-foreground truncate">{user.email}</div>
          <button
            onClick={async () => { await logout(); navigate({ to: "/" }); }}
            className="mt-3 flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <LogOut className="size-3.5" /> Sign out
          </button>
        </div>
      </aside>
      <main className="p-6 md:p-10">
        <Outlet />
      </main>
    </div>
  );
}
