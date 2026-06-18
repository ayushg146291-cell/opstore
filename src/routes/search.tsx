import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { z } from "zod";
import { Search as SearchIcon } from "lucide-react";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { ProductGrid } from "@/components/store/ProductGrid";
import { FilterRail, applyFilters, type Filters, type Sort } from "@/components/store/FilterRail";
import { SortMenu } from "@/components/store/SortMenu";
import { productsApi } from "@/lib/api/products";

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
    queryKey: ["search", q],
    queryFn: () => (q ? productsApi.search(q) : productsApi.list()),
  });

export const Route = createFileRoute("/search")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ q: search.q ?? "" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(searchQO(deps.q));
  },
  head: () => ({
    meta: [
      { title: "Search — OPstore" },
      { name: "description", content: "Search the OPstore collection of premium fashion for women, men and kids." },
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
  const { data: pool } = useSuspenseQuery(searchQO(q));

  const sort = (search.sort ?? "featured") as Sort;
  const filters: Filters = {
    sizes: search.sizes,
    colors: search.colors,
    min: search.min,
    max: search.max,
  };

  const filtered = useMemo(() => applyFilters(pool, filters, sort), [pool, filters, sort]);

  const setFilters = (next: Filters) =>
    navigate({ search: { q, ...next, sort: search.sort }, replace: true });
  const setSort = (s: Sort) =>
    navigate({ search: { ...search, sort: s === "featured" ? undefined : s }, replace: true });

  return (
    <div className="min-h-screen bg-canvas">
      <StoreHeader />
      <main className="mx-auto max-w-7xl px-6 py-10">
        <header className="mb-10 border-b border-hairline pb-6">
          <span className="eyebrow text-accent">Search</span>
          <h1 className="mt-2 text-4xl font-semibold tracking-tighter">Search our collection</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ search: { ...search, q: draft || undefined }, replace: true });
            }}
            className="mt-4 flex items-center gap-3 rounded-full border border-hairline bg-surface px-5 py-3 focus-within:border-foreground"
          >
            <SearchIcon className="size-4 text-muted-foreground" />
            <label htmlFor="site-search-input" className="sr-only">Search the OPstore collection</label>
            <input
              id="site-search-input"
              aria-label="Search the OPstore collection"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Search for dresses, denim, sneakers…"
              className="w-full bg-transparent text-sm focus:outline-none"
              autoFocus
            />
            {draft && (
              <button
                type="button"
                onClick={() => {
                  setDraft("");
                  navigate({ search: { ...search, q: undefined }, replace: true });
                }}
                className="text-[11px] text-muted-foreground underline"
              >
                Clear
              </button>
            )}
          </form>
          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {q ? `${filtered.length} results for “${q}”` : `${filtered.length} pieces`}
            </p>
            <SortMenu value={sort} onChange={setSort} />
          </div>
        </header>

        <div className="grid lg:grid-cols-[220px_1fr] gap-10 lg:gap-14">
          <aside className="lg:sticky lg:top-24 h-fit">
            <FilterRail pool={pool} filters={filters} onChange={setFilters} />
          </aside>
          <ProductGrid products={filtered} />
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
