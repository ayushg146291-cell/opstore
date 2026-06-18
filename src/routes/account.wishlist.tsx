import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ProductCard } from "@/components/store/ProductCard";
import { useWishlist } from "@/lib/api/cart";
import { productsApi } from "@/lib/api/products";

export const Route = createFileRoute("/account/wishlist")({
  head: () => ({
    meta: [
      { title: "Wishlist — OPstore" },
      { name: "description", content: "Pieces you've saved on OPstore — return any time to add them to your bag." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Wishlist,
});

function Wishlist() {
  const ids = useWishlist((s) => s.ids);
  const { data: products = [] } = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => productsApi.list(),
  });
  const items = products.filter((p) => ids.includes(p.id));

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-hairline py-20 text-center">
        <span className="eyebrow text-accent">Wishlist</span>
        <h2 className="mt-2 text-2xl font-semibold">Save pieces you love</h2>
        <p className="mt-2 text-sm text-muted-foreground">Tap the heart on any product to save it here.</p>
        <Link
          to="/c/$audience"
          params={{ audience: "women" }}
          className="mt-6 inline-block rounded-full bg-foreground px-6 py-3 text-[13px] text-canvas"
        >
          Browse women
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10">
      {items.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
