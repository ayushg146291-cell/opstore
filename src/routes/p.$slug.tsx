import { createFileRoute, notFound } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { ProductCard } from "@/components/store/ProductCard";
import { Price } from "@/components/store/Price";
import { productsApi } from "@/lib/api/products";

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
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        ...(img ? [{ property: "og:image", content: img }, { name: "twitter:image", content: img }] : []),
        { property: "og:url", content: `/p/${params.slug}` },
      ],
      links: [{ rel: "canonical", href: `/p/${params.slug}` }],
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

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />

      <main className="mx-auto max-w-7xl px-6 py-10">
        <nav className="mb-8 flex gap-2 text-xs text-muted-foreground">
          <span className="capitalize">{product.audience}</span>
          <span>/</span>
          <span className="capitalize">{product.category}</span>
        </nav>

        <div className="grid lg:grid-cols-12 gap-10 lg:gap-16">
          {/* Gallery */}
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

          {/* Details */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 h-fit">
            <span className="eyebrow">{product.audience} · {product.category}</span>
            <h1 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tighter">{product.name}</h1>
            <Price amount={product.price} compareAt={product.compareAt} className="mt-3 text-xl" />

            <p className="mt-6 text-sm text-muted-foreground leading-relaxed">{product.description}</p>

            <div className="mt-8">
              <div className="eyebrow mb-3">Color</div>
              <div className="flex flex-wrap gap-2">
                {uniqueColors.map(([color, hex]) => (
                  <button
                    key={color}
                    className="size-9 rounded-full ring-1 ring-hairline hover:ring-foreground transition-all"
                    style={{ background: hex }}
                    aria-label={color}
                    title={color}
                  />
                ))}
              </div>
            </div>

            <div className="mt-8">
              <div className="flex items-center justify-between mb-3">
                <div className="eyebrow">Size</div>
                <button className="text-[11px] underline text-muted-foreground">Size guide</button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {uniqueSizes.map((s) => (
                  <button
                    key={s}
                    className="rounded-md border border-hairline py-3 text-sm font-medium hover:border-foreground transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 flex gap-3">
              <button className="flex-1 rounded-full bg-foreground py-4 text-[13px] font-semibold uppercase tracking-widest text-canvas hover:bg-foreground/90 transition-colors">
                Add to bag
              </button>
              <button className="rounded-full border border-hairline px-5 hover:bg-secondary transition-colors" aria-label="Wishlist">
                ♡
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

        {/* Related */}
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
