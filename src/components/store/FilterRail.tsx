import { useMemo } from "react";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

export type Filters = {
  category?: string;
  sizes?: string[];
  colors?: string[];
  min?: number;
  max?: number;
};

export function FilterRail({
  pool,
  filters,
  onChange,
  categoryOptions,
}: {
  pool: Product[];
  filters: Filters;
  onChange: (next: Filters) => void;
  categoryOptions?: { slug: string; name: string }[];
}) {
  const { sizes, colors, priceMax } = useMemo(() => {
    const sizeSet = new Set<string>();
    const colorMap = new Map<string, string>();
    let max = 0;
    for (const p of pool) {
      max = Math.max(max, p.price);
      for (const v of p.variants) {
        sizeSet.add(v.size);
        colorMap.set(v.color, v.colorHex);
      }
    }
    return {
      sizes: [...sizeSet],
      colors: [...colorMap.entries()],
      priceMax: Math.ceil(max / 500) * 500 || 10000,
    };
  }, [pool]);

  const toggleArr = (arr: string[] | undefined, v: string) => {
    const set = new Set(arr ?? []);
    set.has(v) ? set.delete(v) : set.add(v);
    return set.size ? [...set] : undefined;
  };

  const activeCount =
    (filters.sizes?.length ?? 0) +
    (filters.colors?.length ?? 0) +
    (filters.category ? 1 : 0) +
    (filters.min || filters.max ? 1 : 0);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="eyebrow">Filter {activeCount > 0 && `(${activeCount})`}</h2>
        {activeCount > 0 && (
          <button
            onClick={() => onChange({})}
            className="text-[11px] text-muted-foreground underline hover:text-foreground"
          >
            Clear all
          </button>
        )}
      </div>

      {categoryOptions && categoryOptions.length > 0 && (
        <Section title="Category">
          <div className="space-y-2">
            <button
              onClick={() => onChange({ ...filters, category: undefined })}
              className={cn(
                "block text-left text-sm transition-colors",
                !filters.category ? "text-foreground font-medium" : "text-muted-foreground hover:text-foreground",
              )}
            >
              All
            </button>
            {categoryOptions.map((c) => (
              <button
                key={c.slug}
                onClick={() => onChange({ ...filters, category: c.slug })}
                className={cn(
                  "block text-left text-sm transition-colors",
                  filters.category === c.slug
                    ? "text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </Section>
      )}

      <Section title="Size">
        <div className="flex flex-wrap gap-2">
          {sizes.map((s) => {
            const active = filters.sizes?.includes(s);
            return (
              <button
                key={s}
                onClick={() => onChange({ ...filters, sizes: toggleArr(filters.sizes, s) })}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs transition-colors",
                  active
                    ? "border-foreground bg-foreground text-canvas"
                    : "border-hairline hover:border-foreground",
                )}
              >
                {s}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Color">
        <div className="flex flex-wrap gap-2">
          {colors.map(([color, hex]) => {
            const active = filters.colors?.includes(color);
            return (
              <button
                key={color}
                onClick={() => onChange({ ...filters, colors: toggleArr(filters.colors, color) })}
                title={color}
                className={cn(
                  "size-7 rounded-full ring-1 ring-hairline transition-all",
                  active && "ring-2 ring-foreground ring-offset-2 ring-offset-canvas",
                )}
                style={{ background: hex }}
                aria-label={color}
              />
            );
          })}
        </div>
      </Section>

      <Section title="Price (₹)">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="number"
              placeholder="Min"
              aria-label="Minimum price"
              value={filters.min ?? ""}
              onChange={(e) =>
                onChange({ ...filters, min: e.target.value ? Number(e.target.value) : undefined })
              }
              className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm focus:border-foreground focus:outline-none"
            />
            <span className="text-muted-foreground">–</span>
            <input
              type="number"
              placeholder="Max"
              aria-label="Maximum price"
              value={filters.max ?? ""}
              onChange={(e) =>
                onChange({ ...filters, max: e.target.value ? Number(e.target.value) : undefined })
              }
              className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm focus:border-foreground focus:outline-none"
            />
          </div>
          <p className="text-[11px] text-muted-foreground">Up to ₹{priceMax.toLocaleString("en-IN")}</p>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-hairline pt-6">
      <h3 className="mb-4 text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}

export type Sort = "featured" | "price-asc" | "price-desc" | "newest";

export function applyFilters(pool: Product[], filters: Filters, sort: Sort): Product[] {
  let r = pool;
  if (filters.category) r = r.filter((p) => p.category === filters.category);
  if (filters.sizes?.length)
    r = r.filter((p) => p.variants.some((v) => filters.sizes!.includes(v.size)));
  if (filters.colors?.length)
    r = r.filter((p) => p.variants.some((v) => filters.colors!.includes(v.color)));
  if (filters.min != null) r = r.filter((p) => p.price >= filters.min!);
  if (filters.max != null) r = r.filter((p) => p.price <= filters.max!);

  const sorted = [...r];
  switch (sort) {
    case "price-asc":
      sorted.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      sorted.sort((a, b) => b.price - a.price);
      break;
    case "newest":
      sorted.sort((a, b) => Number(b.badges?.includes("new") ?? 0) - Number(a.badges?.includes("new") ?? 0));
      break;
  }
  return sorted;
}
