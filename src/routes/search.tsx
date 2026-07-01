import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { z } from "zod";
import { Search as SearchIcon, Sparkles, X } from "lucide-react";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { ProductGrid } from "@/components/store/ProductGrid";
import { FilterRail, applyFilters, type Filters, type Sort } from "@/components/store/FilterRail";
import { SortMenu } from "@/components/store/SortMenu";
import { productsApi } from "@/lib/api/products";
import { aiSearchFn } from "@/lib/ai/search.functions";
import { formatPrice } from "@/lib/format";

const searchSchema = z.object({
  q: z.string().optional(),
  sizes: z.array(z.string()).optional(),
  colors: z.array(z.string()).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  sort: z.enum(["featured", "price-asc", "price-desc", "newest"]).optional(),
});

const searchQO = (q: string) =>
  queryOptions({
    queryKey: ["ai-search", q],
    queryFn: async () => {
      if (!q) {
        const products = await productsApi.list();
        return { products, parsed: { keywords: [] as string[] } };
      }
      return await aiSearchFn({ data: { q } });
    },
  });

export const Route = createFileRoute("/search")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ q: search.q ?? "" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(searchQO(deps.q));
  },
  head: () => ({
    meta: [
      { title: "AI Search — OPstore" },
      { name: "description", content: "AI-powered search across the OPstore collection of premium fashion for women, men and kids in India." },
      { name: "robots", content: "noindex" },
    ],
    links: [{ rel: "canonical", href: "https://opstore.lovable.app/search" }],
  }),
  component: SearchPage,
});

function SearchPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = search.q ?? "";
  const [draft, setDraft] = useState(q);
  const { data } = useSuspenseQuery(searchQO(q));
  const pool = data.products;
  const parsed = data.parsed;

  const sort = (search.sort ?? "featured") as Sort;
  const filters: Filters = { sizes: search.sizes, colors: search.colors, min: search.min, max: search.max };
  const filtered = useMemo(() => applyFilters(pool, filters, sort), [pool, filters, sort]);

  const setFilters = (next: Filters) =>
    navigate({ search: { q, ...next, sort: search.sort }, replace: true });
  const setSort = (s: Sort) =>
    navigate({ search: { ...search, sort: s === "featured" ? undefined : s }, replace: true });

  const chips: { label: string }[] = [];
  if (q && parsed) {
    if (parsed.audience) chips.push({ label: parsed.audience });
    if (parsed.category) chips.push({ label: parsed.category });
    if (typeof parsed.priceMax === "number") chips.push({ label: `under ${formatPrice(parsed.priceMax)}` });
    if (typeof parsed.priceMin === "number") chips.push({ label: `from ${formatPrice(parsed.priceMin)}` });
    parsed.colors?.forEach((c) => chips.push({ label: c }));
    parsed.sizes?.forEach((s) => chips.push({ label: `size ${s}` }));
  }

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />
      <main className="mx-auto max-w-7xl px-6 py-10 animate-fade-in">
        <header className="mb-10 border-b border-hairline pb-6">
          <span className="eyebrow inline-flex items-center gap-1 text-accent"><Sparkles className="size-3" /> AI search</span>
          <h1 className="mt-2 font-serif text-4xl tracking-tight md:text-5xl">Find your piece</h1>
          <form
            onSubmit={(e) => { e.preventDefault(); navigate({ search: { ...search, q: draft || undefined }, replace: true }); }}
            className="mt-6 flex items-center gap-3 rounded-full border border-hairline bg-surface px-5 py-3 shadow-sm transition-all focus-within:border-foreground focus-within:shadow-md"
          >
            <SearchIcon className="size-4 text-muted-foreground" />
            <label htmlFor="site-search-input" className="sr-only">Search the OPstore collection</label>
            <input
              id="site-search-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Try: red summer dress under ₹3000, or men's linen shirt"
              className="w-full bg-transparent text-sm focus:outline-none"
              autoFocus
            />
            {draft && (
              <button
                type="button"
                onClick={() => { setDraft(""); navigate({ search: { ...search, q: undefined }, replace: true }); }}
                className="text-[11px] text-muted-foreground underline"
              >Clear</button>
            )}
          </form>

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 animate-fade-in">
              <span className="text-[11px] text-muted-foreground">AI understood:</span>
              {chips.map((c, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-3 py-1 text-[11px] font-medium capitalize text-accent">
                  {c.label}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {q ? `${filtered.length} results for “${q}”` : `${filtered.length} pieces`}
            </p>
            <SortMenu value={sort} onChange={setSort} />
          </div>
        </header>

        <div className="grid gap-10 lg:grid-cols-[220px_1fr] lg:gap-14">
          <aside className="h-fit lg:sticky lg:top-24">
            <FilterRail pool={pool} filters={filters} onChange={setFilters} />
          </aside>
          <ProductGrid products={filtered} />
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
