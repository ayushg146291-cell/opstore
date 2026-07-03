import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useState } from "react";
import { Heart, Truck, ShieldCheck, RotateCcw } from "lucide-react";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { SuggestionsRail } from "@/components/store/SuggestionsRail";
import { ReviewsSection } from "@/components/store/ReviewsSection";
import { Stars } from "@/components/store/Stars";
import { Price } from "@/components/store/Price";
import { productsApi } from "@/lib/api/products";
import { aiSuggestFn } from "@/lib/ai/suggest.functions";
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

const suggestQO = (id: string) =>
  queryOptions({
    queryKey: ["product", id, "ai-suggest"],
    queryFn: async (): Promise<import("@/lib/types").Product[]> => {
      try {
        return await aiSuggestFn({ data: { productId: id } });
      } catch {
        return await productsApi.related(id, 12);
      }
    },
    staleTime: 10 * 60_000,
  });

export const Route = createFileRoute("/p/$slug")({
  loader: async ({ context, params }) => {
    const product = await context.queryClient.ensureQueryData(productQO(params.slug));
    context.queryClient.ensureQueryData(suggestQO(product.id));
    return { product };
  },
  head: ({ loaderData, params }) => {
    const p = loaderData?.product;
    const title = p?.seoTitle ?? (p ? `${p.name} — OPstore` : "Product — OPstore");
    const desc = p?.seoDescription ?? p?.description ?? "";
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
                aggregateRating: p.reviewCount > 0 ? {
                  "@type": "AggregateRating",
                  ratingValue: p.rating,
                  reviewCount: p.reviewCount,
                } : undefined,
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
  const { data: related } = useSuspenseQuery(suggestQO(product.id));

  const uniqueColors = Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries());
  const uniqueSizes = Array.from(new Set(product.variants.map((v) => v.size)));

  const [color, setColor] = useState(uniqueColors[0][0]);
  const [size, setSize] = useState(uniqueSizes[0]);

  const add = useCart((s) => s.add);
  const wishSaved = useWishlist((s) => s.ids.includes(product.id));
  const toggleWish = useWishlist((s) => s.toggle);

  const variant = product.variants.find((v) => v.color === color && v.size === size);
  const stock = variant?.stock ?? 0;
  const outOfStock = stock === 0;
  const lowStock = stock > 0 && stock <= 5;

  function isVariantAvailable(s: string) {
    return product.variants.some((v) => v.color === color && v.size === s && v.stock > 0);
  }

  function onAdd() {
    if (!variant) { toast.error("Please select a size"); return; }
    if (outOfStock) { toast.error("Out of stock"); return; }
    add({ productId: product.id, variantId: variant.id, quantity: 1 });
    toast.success(`Added ${product.name} to your bag`);
  }

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />

      <main className="mx-auto max-w-7xl px-6 py-10 animate-fade-in">
        <nav className="mb-8 flex gap-2 text-xs text-muted-foreground">
          <Link to="/c/$audience" params={{ audience: product.audience }} className="capitalize hover:text-foreground">
            {product.audience}
          </Link>
          <span>/</span>
          <span className="capitalize">{product.category}</span>
        </nav>

        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:col-span-7">
            {product.images.map((img, i) => (
              <div
                key={img}
                className={`overflow-hidden rounded-xl bg-secondary ${i === 0 ? "md:col-span-2 aspect-[4/5]" : "aspect-square"}`}
              >
                <img src={img} alt={`${product.name} view ${i + 1}`} className="size-full object-cover transition-transform duration-700 hover:scale-[1.02]" />
              </div>
            ))}
          </div>

          <aside className="h-fit lg:sticky lg:top-24 lg:col-span-5 animate-fade-in-up">
            <span className="eyebrow">{product.audience} · {product.category}</span>
            <h1 className="mt-3 font-serif text-4xl leading-[1.05] tracking-tight md:text-5xl">{product.name}</h1>

            <div className="mt-4 flex items-center gap-3">
              <Price amount={product.price} compareAt={product.compareAt} className="text-xl" />
              {product.compareAt && product.compareAt > product.price && (
                <span className="rounded-full bg-sale/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-destructive">
                  Save {Math.round(((product.compareAt - product.price) / product.compareAt) * 100)}%
                </span>
              )}
            </div>

            {product.reviewCount > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <Stars value={product.rating} />
                <span className="text-xs text-muted-foreground">{product.rating.toFixed(1)} · {product.reviewCount} reviews</span>
              </div>
            )}

            <p className="mt-6 max-w-[52ch] text-sm leading-relaxed text-muted-foreground">{product.description}</p>

            <div className="mt-8">
              <div className="eyebrow mb-3">Color · <span className="normal-case tracking-normal text-foreground">{color}</span></div>
              <div className="flex flex-wrap gap-2">
                {uniqueColors.map(([c, hex]) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={cn(
                      "size-9 rounded-full ring-1 ring-hairline transition-all hover:scale-105",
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
              <div className="mb-3 flex items-center justify-between">
                <div className="eyebrow">Size · <span className="normal-case tracking-normal text-foreground">{size}</span></div>
                <button className="text-[11px] text-muted-foreground underline">Size guide</button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {uniqueSizes.map((s) => {
                  const available = isVariantAvailable(s);
                  return (
                    <button
                      key={s}
                      onClick={() => setSize(s)}
                      disabled={!available}
                      className={cn(
                        "relative rounded-md border py-3 text-sm font-medium transition-all",
                        size === s ? "border-foreground bg-foreground text-canvas" : "border-hairline hover:border-foreground",
                        !available && "cursor-not-allowed text-muted-foreground/50 line-through opacity-60 hover:border-hairline",
                      )}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 text-xs">
                {outOfStock ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-1 font-medium text-destructive">● Out of stock</span>
                ) : lowStock ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-1 font-medium text-accent">● Only {stock} left</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-2.5 py-1 font-medium text-green-700">● In stock</span>
                )}
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <button
                onClick={onAdd}
                disabled={outOfStock}
                className="hover-lift flex-1 rounded-full bg-foreground py-4 text-[13px] font-semibold uppercase tracking-widest text-canvas transition-colors hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {outOfStock ? "Out of stock" : "Add to bag"}
              </button>
              <button
                onClick={() => toggleWish(product.id)}
                className={cn(
                  "grid place-items-center rounded-full border px-5 transition-all hover:scale-105",
                  wishSaved ? "border-accent text-accent" : "border-hairline hover:bg-secondary",
                )}
                aria-label="Wishlist"
              >
                <Heart className={cn("size-4", wishSaved && "fill-current")} />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-3 text-[11px]">
              <div className="flex flex-col items-center gap-1 rounded-lg border border-hairline p-3 text-center">
                <Truck className="size-4 text-accent" />
                <span className="text-muted-foreground">Free shipping ₹4,999+</span>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-lg border border-hairline p-3 text-center">
                <RotateCcw className="size-4 text-accent" />
                <span className="text-muted-foreground">30-day returns</span>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-lg border border-hairline p-3 text-center">
                <ShieldCheck className="size-4 text-accent" />
                <span className="text-muted-foreground">COD available</span>
              </div>
            </div>

            <div className="mt-8 divide-y divide-hairline border-y border-hairline">
              {[
                { label: "Material & care", body: product.material },
                { label: "Fit", body: product.fit },
                { label: "Shipping & returns", body: "Free shipping across India on orders over ₹4,999. Easy 30-day returns. Cash on delivery available." },
              ].map((acc) => (
                <details key={acc.label} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
                    {acc.label}
                    <span className="text-muted-foreground transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm text-muted-foreground">{acc.body}</p>
                </details>
              ))}
            </div>
          </aside>
        </div>

        <SuggestionsRail products={related} />
        <ReviewsSection productId={product.id} />
      </main>

      <StoreFooter />
    </div>
  );
}
