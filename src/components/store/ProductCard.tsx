import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import type { Product } from "@/lib/types";
import { Price } from "./Price";
import { cn } from "@/lib/utils";
import { useWishlist } from "@/lib/api/cart";

export function ProductCard({ product, className }: { product: Product; className?: string }) {
  const uniqueColors = Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries()).slice(0, 4);
  const badge = product.badges?.[0];
  const saved = useWishlist((s) => s.ids.includes(product.id));
  const toggle = useWishlist((s) => s.toggle);

  return (
    <div className={cn("group relative", className)}>
      <Link to="/p/$slug" params={{ slug: product.slug }} className="block">
        <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-secondary">
          <img
            src={product.images[0]}
            alt={product.name}
            loading="lazy"
            className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
          {badge && (
            <span
              className={cn(
                "absolute left-3 top-3 rounded-full bg-canvas px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest",
                badge === "sale" && "bg-sale text-destructive-foreground",
                badge === "new" && "bg-foreground text-canvas",
              )}
            >
              {badge}
            </span>
          )}
        </div>
        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-medium">{product.name}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground capitalize">{product.audience} · {product.material.split(",")[0]}</p>
            {uniqueColors.length > 1 && (
              <div className="mt-2 flex gap-1.5">
                {uniqueColors.map(([color, hex]) => (
                  <span
                    key={color}
                    className="size-2.5 rounded-full ring-1 ring-hairline"
                    style={{ background: hex }}
                    title={color}
                  />
                ))}
              </div>
            )}
          </div>
          <Price amount={product.price} compareAt={product.compareAt} currency={product.currency} className="text-sm shrink-0" />
        </div>
      </Link>
      <button
        onClick={(e) => { e.preventDefault(); toggle(product.id); }}
        className={cn(
          "absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-canvas/90 backdrop-blur transition-colors",
          saved ? "text-accent" : "text-muted-foreground hover:text-foreground",
        )}
        aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
      >
        <Heart className={cn("size-4", saved && "fill-current")} />
      </button>
    </div>
  );
}
