import { createFileRoute, notFound } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useMemo } from "react";
import { z } from "zod";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { ProductGrid } from "@/components/store/ProductGrid";
import { FilterRail, applyFilters, type Filters, type Sort } from "@/components/store/FilterRail";
import { SortMenu } from "@/components/store/SortMenu";
import { productsApi } from "@/lib/api/products";
import { categoriesApi } from "@/lib/api/categories";
import type { Audience } from "@/lib/types";

const AUDIENCES = ["women", "men", "kids"] as const;

const searchSchema = z.object({
  category: z.string().optional(),
  sizes: z.array(z.string()).optional(),
  colors: z.array(z.string()).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  sort: z.enum(["featured", "price-asc", "price-desc", "newest"]).optional(),
});

const productsQO = (audience: Audience) =>
  queryOptions({
    queryKey: ["products", audience],
    queryFn: () => productsApi.list({ audience }),
  });

const catsQO = (audience: Audience) =>
  queryOptions({
    queryKey: ["categories", audience],
    queryFn: () => categoriesApi.listByAudience(audience),
  });

export const Route = createFileRoute("/c/$audience")({
  validateSearch: searchSchema,
  beforeLoad: ({ params }) => {
    if (!AUDIENCES.includes(params.audience as (typeof AUDIENCES)[number])) throw notFound();
  },
  loader: async ({ context, params }) => {
    const audience = params.audience as Audience;
    await Promise.all([
      context.queryClient.ensureQueryData(productsQO(audience)),
      context.queryClient.ensureQueryData(catsQO(audience)),
    ]);
  },
  head: ({ params }) => {
    const url = `https://opstore.lovable.app/c/${params.audience}`;
    const audienceName = `${cap(params.audience)}'s Collection`;
    return {
      meta: [
        { title: `${audienceName} — OPstore` },
        {
          name: "description",
          content: `Shop the ${params.audience} collection at OPstore — premium, considered fashion shipped across India.`,
        },
        { property: "og:title", content: `${audienceName} — OPstore` },
        { property: "og:description", content: `Shop the ${params.audience} collection at OPstore.` },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: `${audienceName} — OPstore`,
            url,
            description: `OPstore ${params.audience} collection — premium, considered fashion.`,
          }),
        },
      ],
    };
  },
  component: PLP,
  notFoundComponent: () => (
    <div className="p-16 text-center text-sm text-muted-foreground">Collection not found.</div>
  ),
});

function PLP() {
  const { audience } = Route.useParams() as { audience: Audience };
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: pool } = useSuspenseQuery(productsQO(audience));
  const { data: cats } = useSuspenseQuery(catsQO(audience));

  const sort = (search.sort ?? "featured") as Sort;
  const filters: Filters = {
    category: search.category,
    sizes: search.sizes,
    colors: search.colors,
    min: search.min,
    max: search.max,
  };

  const filtered = useMemo(() => applyFilters(pool, filters, sort), [pool, filters, sort]);

  const setFilters = (next: Filters) =>
    navigate({ search: { ...next, sort: search.sort }, replace: true });
  const setSort = (s: Sort) =>
    navigate({ search: { ...search, sort: s === "featured" ? undefined : s }, replace: true });

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />
      <main className="mx-auto max-w-7xl px-6 py-10">
        <header className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-6">
          <div>
            <span className="eyebrow text-accent">Collection</span>
            <h1 className="mt-2 text-4xl md:text-5xl font-semibold tracking-tighter capitalize">
              {audience}'s Collection
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? "piece" : "pieces"}
              {filters.category && ` · ${cats.find((c) => c.slug === filters.category)?.name ?? filters.category}`}
            </p>
          </div>
          <SortMenu value={sort} onChange={setSort} />
        </header>

        <div className="grid lg:grid-cols-[220px_1fr] gap-10 lg:gap-14">
          <aside className="lg:sticky lg:top-24 h-fit">
            <FilterRail
              pool={pool}
              filters={filters}
              onChange={setFilters}
              categoryOptions={cats}
            />
          </aside>
          <div>
            <ProductGrid products={filtered} />
          </div>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}

function cap(s: string) {
  return s[0].toUpperCase() + s.slice(1);
}
