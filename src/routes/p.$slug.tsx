import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useState } from "react";
import { Heart } from "lucide-react";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { ProductCard } from "@/components/store/ProductCard";
import { Price } from "@/components/store/Price";
import { productsApi } from "@/lib/api/products";
import { useCart, useWishlist } from "@/lib/api/cart";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const productQO = (slug: string) =>
  queryOptions({
    queryKey: ["product", slug],
    queryFn: async () => {
      const p = await productsApi.getBySlug(slug);
      if (!p) throw notFound();
      return p;
    },
  });

const relatedQO = (id: string) =>
  queryOptions({
    queryKey: ["product", id, "related"],
    queryFn: () => productsApi.related(id, 4),
  });

export const Route = createFileRoute("/p/$slug")({
  loader: async ({ context, params }) => {
    const product = await context.queryClient.ensureQueryData(productQO(params.slug));
    context.queryClient.ensureQueryData(relatedQO(product.id));
    return { product };
  },
  head: ({ loaderData, params }) => {
    const p = loaderData?.product;
    const title = p ? `${p.name} — OPstore` : "Product — OPstore";
    const desc = p?.description ?? "";
    const img = p?.images[0];
    const url = `https://opstore.lovable.app/p/${params.slug}`;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "product" },
        ...(img ? [{ property: "og:image", content: img }, { name: "twitter:image", content: img }] : []),
        { property: "og:url", content: url },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: p
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "Product",
                name: p.name,
                description: p.description,
                image: p.images,
                sku: p.id,
                brand: { "@type": "Brand", name: "OPstore" },
                offers: {
                  "@type": "Offer",
                  url,
                  priceCurrency: "INR",
                  price: p.price,
                  availability: "https://schema.org/InStock",
                },
              }),
            },
          ]
        : undefined,
    };
  },
  component: PDP,
  errorComponent: ({ error }) => (
    <div className="p-16 text-center">
      <p className="text-sm text-muted-foreground">Couldn't load this product.</p>
      <p className="mt-2 text-xs">{error.message}</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="p-16 text-center">
      <p>Product not found.</p>
    </div>
  ),
});

function PDP() {
  const { slug } = Route.useParams();
  const { data: product } = useSuspenseQuery(productQO(slug));
  const { data: related } = useSuspenseQuery(relatedQO(product.id));

  const uniqueColors = Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries());
  const uniqueSizes = Array.from(new Set(product.variants.map((v) => v.size)));

  const [color, setColor] = useState(uniqueColors[0][0]);
  const [size, setSize] = useState(uniqueSizes[0]);

  const add = useCart((s) => s.add);
  const wishSaved = useWishlist((s) => s.ids.includes(product.id));
  const toggleWish = useWishlist((s) => s.toggle);

  const variant = product.variants.find((v) => v.color === color && v.size === size);

  function onAdd() {
    if (!variant) {
      toast.error("Please select a size");
      return;
    }
    add({ productId: product.id, variantId: variant.id, quantity: 1 });
    toast.success(`Added ${product.name} to your bag`);
  }

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />

      <main className="mx-auto max-w-7xl px-6 py-10">
        <nav className="mb-8 flex gap-2 text-xs text-muted-foreground">
          <Link to="/c/$audience" params={{ audience: product.audience }} className="capitalize hover:text-foreground">
            {product.audience}
          </Link>
          <span>/</span>
          <span className="capitalize">{product.category}</span>
        </nav>

        <div className="grid lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-3">
            {product.images.map((img, i) => (
              <div
                key={img}
                className={`overflow-hidden rounded-lg bg-secondary ${i === 0 ? "md:col-span-2 aspect-[4/5]" : "aspect-square"}`}
              >
                <img src={img} alt={`${product.name} view ${i + 1}`} className="size-full object-cover" />
              </div>
            ))}
          </div>

          <aside className="lg:col-span-5 lg:sticky lg:top-24 h-fit">
            <span className="eyebrow">{product.audience} · {product.category}</span>
            <h1 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tighter">{product.name}</h1>
            <Price amount={product.price} compareAt={product.compareAt} className="mt-3 text-xl" />

            <p className="mt-6 text-sm text-muted-foreground leading-relaxed">{product.description}</p>

            <div className="mt-8">
              <div className="eyebrow mb-3">Color · <span className="text-foreground normal-case tracking-normal">{color}</span></div>
              <div className="flex flex-wrap gap-2">
                {uniqueColors.map(([c, hex]) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={cn(
                      "size-9 rounded-full ring-1 ring-hairline transition-all",
                      color === c && "ring-2 ring-foreground ring-offset-2 ring-offset-canvas",
                    )}
                    style={{ background: hex }}
                    aria-label={c}
                    title={c}
                  />
                ))}
              </div>
            </div>

            <div className="mt-8">
              <div className="flex items-center justify-between mb-3">
                <div className="eyebrow">Size · <span className="text-foreground normal-case tracking-normal">{size}</span></div>
                <button className="text-[11px] underline text-muted-foreground">Size guide</button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {uniqueSizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSize(s)}
                    className={cn(
                      "rounded-md border py-3 text-sm font-medium transition-colors",
                      size === s ? "border-foreground bg-foreground text-canvas" : "border-hairline hover:border-foreground",
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <button
                onClick={onAdd}
                className="flex-1 rounded-full bg-foreground py-4 text-[13px] font-semibold uppercase tracking-widest text-canvas hover:bg-foreground/90 transition-colors"
              >
                Add to bag
              </button>
              <button
                onClick={() => toggleWish(product.id)}
                className={cn(
                  "grid place-items-center rounded-full border px-5 transition-colors",
                  wishSaved ? "border-accent text-accent" : "border-hairline hover:bg-secondary",
                )}
                aria-label="Wishlist"
              >
                <Heart className={cn("size-4", wishSaved && "fill-current")} />
              </button>
            </div>

            <div className="mt-10 divide-y divide-hairline border-y border-hairline">
              {[
                { label: "Material & care", body: product.material },
                { label: "Fit", body: product.fit },
                { label: "Shipping & returns", body: "Free shipping across India on orders over ₹4,999. Easy 30-day returns. Cash on delivery available." },
              ].map((acc) => (
                <details key={acc.label} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
                    {acc.label}
                    <span className="text-muted-foreground group-open:rotate-45 transition-transform">+</span>
                  </summary>
                  <p className="mt-3 text-sm text-muted-foreground">{acc.body}</p>
                </details>
              ))}
            </div>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="mt-24">
            <h2 className="text-2xl font-semibold tracking-tight mb-8">You may also like</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-12">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}
