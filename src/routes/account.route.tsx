import { createFileRoute, Outlet, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/api/auth";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";

export const Route = createFileRoute("/account")({
  component: AccountLayout,
});

const nav: { to: "/account" | "/account/orders" | "/account/addresses" | "/account/wishlist"; label: string; exact?: boolean }[] = [
  { to: "/account", label: "Overview", exact: true },
  { to: "/account/orders", label: "Orders" },
  { to: "/account/addresses", label: "Addresses" },
  { to: "/account/wishlist", label: "Wishlist" },
];

function AccountLayout() {
  const user = useAuth((s) => s.user);
  const isLoading = useAuth((s) => s.isLoading);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas grid place-items-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!user) {
    if (typeof window !== "undefined") {
      throw redirect({ to: "/auth", search: { redirect: "/account" } });
    }
    return null;
  }

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-6 py-12">
        <header className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-6">
          <div>
            <span className="eyebrow text-accent">Account</span>
            <h1 className="mt-2 text-4xl font-semibold tracking-tighter">Hello, {user.name.split(" ")[0]}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
          </div>
          <button
            onClick={async () => {
              await logout();
              navigate({ to: "/" });
            }}
            className="text-xs text-muted-foreground underline hover:text-foreground"
          >
            Sign out
          </button>
        </header>

        <div className="grid md:grid-cols-[200px_1fr] gap-10">
          <aside className="md:sticky md:top-24 h-fit">
            <nav className="flex md:flex-col gap-1 text-sm">
              {nav.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  activeOptions={{ exact: l.exact }}
                  className="rounded-md px-3 py-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  activeProps={{ className: "rounded-md px-3 py-2 bg-secondary text-foreground font-medium" }}
                >
                  {l.label}
                </Link>
              ))}
              {user.isAdmin && (
                <Link
                  to="/admin"
                  className="mt-3 rounded-md px-3 py-2 text-accent hover:bg-secondary"
                >
                  Admin panel →
                </Link>
              )}
            </nav>
          </aside>
          <div>
            <Outlet />
          </div>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
