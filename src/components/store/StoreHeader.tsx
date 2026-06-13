import { Link } from "@tanstack/react-router";
import { Search, User, Heart, ShoppingBag } from "lucide-react";
import { useCart, useWishlist } from "@/lib/api/cart";
import { useAuth } from "@/lib/api/auth";

const audienceLinks = [
  { to: "/c/$audience", params: { audience: "women" }, label: "Women" },
  { to: "/c/$audience", params: { audience: "men" }, label: "Men" },
  { to: "/c/$audience", params: { audience: "kids" }, label: "Kids" },
] as const;

export function StoreHeader() {
  const count = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const wishCount = useWishlist((s) => s.ids.length);
  const user = useAuth((s) => s.user);

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <div className="flex items-center gap-10">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            OP<span className="text-muted-foreground font-light">store</span>
          </Link>
          <nav className="hidden md:flex items-center gap-7">
            {audienceLinks.map((l) => (
              <Link
                key={l.label}
                to={l.to}
                params={l.params}
                className="text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                activeProps={{ className: "text-foreground" }}
              >
                {l.label}
              </Link>
            ))}
            <Link
              to="/blog"
              className="text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Journal
            </Link>
            {user?.isAdmin && (
              <Link to="/admin" className="text-[13px] font-medium text-accent hover:underline">
                Admin
              </Link>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-1">
          <Link to="/search" className="p-2 text-muted-foreground hover:text-foreground rounded-full hover:bg-secondary transition-colors" aria-label="Search">
            <Search className="size-[18px]" />
          </Link>
          <Link to={user ? "/account" : "/auth"} className="p-2 text-muted-foreground hover:text-foreground rounded-full hover:bg-secondary transition-colors" aria-label="Account">
            <User className="size-[18px]" />
          </Link>
          <Link to="/account/wishlist" className="relative p-2 text-muted-foreground hover:text-foreground rounded-full hover:bg-secondary transition-colors" aria-label="Wishlist">
            <Heart className="size-[18px]" />
            {wishCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 size-4 rounded-full bg-foreground text-[10px] font-semibold text-canvas grid place-items-center">
                {wishCount}
              </span>
            )}
          </Link>
          <Link to="/cart" className="relative p-2 text-muted-foreground hover:text-foreground rounded-full hover:bg-secondary transition-colors" aria-label="Cart">
            <ShoppingBag className="size-[18px]" />
            {count > 0 && (
              <span className="absolute -top-0.5 -right-0.5 size-4 rounded-full bg-accent text-[10px] font-semibold text-accent-foreground grid place-items-center">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
