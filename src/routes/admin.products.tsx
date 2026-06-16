import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { productsApi } from "@/lib/api/products";
import { formatPrice } from "@/lib/format";

export const Route = createFileRoute("/admin/products")({
  component: AdminProducts,
});

function AdminProducts() {
  const [q, setQ] = useState("");
  const [aud, setAud] = useState<string>("all");
  const { data: products = [] } = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => productsApi.list(),
  });

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (aud !== "all" && p.audience !== aud) return false;
      if (q && !p.name.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [q, aud, products]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="eyebrow text-accent">Catalog</span>
          <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Products</h1>
          <p className="mt-1 text-xs text-muted-foreground">{filtered.length} of {products.length} products</p>
        </div>
        <button className="rounded-full bg-foreground px-4 py-2 text-xs font-medium text-canvas">+ New product</button>
      </header>

      <div className="flex flex-wrap gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search products…"
          className="rounded-full border border-hairline bg-canvas px-4 py-2 text-sm focus:border-foreground focus:outline-none"
        />
        <select
          value={aud}
          onChange={(e) => setAud(e.target.value)}
          className="rounded-full border border-hairline bg-canvas px-4 py-2 text-sm"
        >
          <option value="all">All audiences</option>
          <option value="women">Women</option>
          <option value="men">Men</option>
          <option value="kids">Kids</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-hairline">
        <table className="w-full text-sm">
          <thead className="bg-secondary text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-5 py-3">Product</th>
              <th className="px-5 py-3">Audience</th>
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3 text-right">Stock</th>
              <th className="px-5 py-3 text-right">Price</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {filtered.map((p) => {
              const stock = p.variants.reduce((n, v) => n + v.stock, 0);
              return (
                <tr key={p.id} className="hover:bg-secondary/30">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="size-10 overflow-hidden rounded-md bg-secondary">
                        <img src={p.images[0]} alt={p.name} className="size-full object-cover" />
                      </div>
                      <div>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.slug}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 capitalize">{p.audience}</td>
                  <td className="px-5 py-3 capitalize">{p.category}</td>
                  <td className="px-5 py-3 text-right">{stock}</td>
                  <td className="px-5 py-3 text-right font-medium">{formatPrice(p.price)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
