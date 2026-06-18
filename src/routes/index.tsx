import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { ProductCard } from "@/components/store/ProductCard";
import { productsApi } from "@/lib/api/products";

const featuredQO = queryOptions({
  queryKey: ["home", "featured"],
  queryFn: () => productsApi.featured(8),
});
const newQO = queryOptions({
  queryKey: ["home", "new"],
  queryFn: () => productsApi.newArrivals(4),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "OPstore — Considered fashion for women, men & kids" },
      { name: "description", content: "Premium, considered fashion built to last. Shop Women, Men, and Kids collections at OPstore." },
      { property: "og:title", content: "OPstore — Considered fashion" },
      { property: "og:description", content: "Premium, considered fashion built to last." },
      { property: "og:url", content: "https://opstore.lovable.app/" },
    ],
    links: [{ rel: "canonical", href: "https://opstore.lovable.app/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "OPstore",
          url: "https://opstore.lovable.app/",
          description: "Premium, considered fashion built to last — women, men, and kids.",
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "OPstore",
          url: "https://opstore.lovable.app/",
          potentialAction: {
            "@type": "SearchAction",
            target: "https://opstore.lovable.app/search?q={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        }),
      },
    ],
  }),
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(featuredQO);
    context.queryClient.ensureQueryData(newQO);
  },
  component: Home,
});

const audienceTiles = [
  {
    audience: "women" as const,
    label: "Women",
    alt: "Women's collection — OPstore",
    image: "https://images.unsplash.com/photo-1495385794356-15371f348c31?auto=format&fit=crop&w=900&q=80",
  },
  {
    audience: "men" as const,
    label: "Men",
    alt: "Men's collection — OPstore",
    image: "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?auto=format&fit=crop&w=900&q=80",
  },
  {
    audience: "kids" as const,
    label: "Kids",
    alt: "Kids' collection — OPstore",
    image: "https://images.unsplash.com/photo-1519457431-44ccd64a579b?auto=format&fit=crop&w=900&q=80",
  },
];

function Home() {
  const { data: featured } = useSuspenseQuery(featuredQO);
  const { data: arrivals } = useSuspenseQuery(newQO);

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-6 pt-10 md:pt-16">
        <div className="relative overflow-hidden rounded-2xl bg-secondary aspect-[16/9] md:aspect-[21/9]">
          <img
            src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=2000&q=80"
            alt="Spring collection editorial"
            className="size-full object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-r from-canvas/85 via-canvas/30 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-end p-8 md:p-16 max-w-2xl">
            <span className="eyebrow text-accent">Spring 2026</span>
            <h1 className="mt-4 text-4xl md:text-6xl font-semibold tracking-tighter text-balance">
              Quietly composed. Built to last.
            </h1>
            <p className="mt-4 text-sm md:text-base text-muted-foreground max-w-md">
              A fashion house for the slow wardrobe — pieces in linen, wool, and leather, made by people we know.
            </p>
            <div className="mt-8 flex gap-3">
              <Link
                to="/c/$audience"
                params={{ audience: "women" }}
                className="rounded-full bg-foreground px-6 py-3 text-[13px] font-medium text-canvas hover:bg-foreground/90 transition-colors"
              >
                Shop the collection
              </Link>
              <Link
                to="/blog"
                className="rounded-full border border-foreground/15 bg-canvas/60 px-6 py-3 text-[13px] font-medium hover:bg-canvas transition-colors"
              >
                Read the journal
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Audience tiles */}
      <section className="mx-auto max-w-7xl px-6 mt-20">
        <div className="flex items-end justify-between mb-8">
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">Shop by collection</h2>
          <Link to="/search" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
            All products <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {audienceTiles.map((t) => (
            <Link
              key={t.audience}
              to="/c/$audience"
              params={{ audience: t.audience }}
              className="group relative overflow-hidden rounded-lg bg-secondary aspect-[4/5]"
            >
              <img src={t.image} alt={t.label} className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              <div className="absolute inset-0 bg-linear-to-t from-foreground/40 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 flex items-end justify-between">
                <h3 className="text-2xl font-semibold tracking-tight text-canvas">{t.label}</h3>
                <span className="rounded-full bg-canvas px-4 py-2 text-[11px] font-semibold uppercase tracking-widest">
                  Shop
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto max-w-7xl px-6 mt-24">
        <div className="flex items-end justify-between mb-8">
          <div>
            <span className="eyebrow">Featured edit</span>
            <h2 className="mt-2 text-2xl md:text-3xl font-semibold tracking-tight">The season's pieces</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-12">
          {featured.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Editorial spotlight */}
      <section className="mx-auto max-w-7xl px-6 mt-24">
        <div className="grid md:grid-cols-2 gap-8 items-center bg-secondary rounded-2xl overflow-hidden">
          <div className="aspect-[4/5] md:aspect-auto md:h-full">
            <img
              src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1400&q=80"
              alt="Atelier spotlight"
              className="size-full object-cover"
            />
          </div>
          <div className="p-10 md:p-16">
            <span className="eyebrow text-accent">Atelier</span>
            <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tighter">
              Made in fewer, finer pieces.
            </h2>
            <p className="mt-4 text-muted-foreground max-w-md">
              Each style is produced in small runs by family-owned ateliers in Portugal, Italy, and Japan. No overproduction, no shortcuts.
            </p>
            <Link
              to="/pages/$slug"
              params={{ slug: "about" }}
              className="mt-8 inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-[13px] font-medium text-canvas hover:bg-foreground/90"
            >
              Our story <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* New arrivals */}
      <section className="mx-auto max-w-7xl px-6 mt-24">
        <div className="flex items-end justify-between mb-8">
          <div>
            <span className="eyebrow">Just in</span>
            <h2 className="mt-2 text-2xl md:text-3xl font-semibold tracking-tight">New arrivals</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-12">
          {arrivals.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Promo strip */}
      <section className="mt-24 bg-foreground text-canvas">
        <div className="mx-auto max-w-7xl px-6 py-8 text-center text-[11px] font-semibold uppercase tracking-[0.25em]">
          Complimentary shipping across India on orders over ₹4,999 · 30-day returns · Cash on delivery available
        </div>
      </section>

      <StoreFooter />
    </div>
  );
}
