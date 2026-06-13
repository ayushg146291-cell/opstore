import { products } from "../data/seed";
import type { Product, Audience } from "../types";

export const productsApi = {
  async list(opts?: { audience?: Audience; category?: string; limit?: number }) {
    let r: Product[] = products;
    if (opts?.audience) r = r.filter((p) => p.audience === opts.audience);
    if (opts?.category) r = r.filter((p) => p.category === opts.category);
    if (opts?.limit) r = r.slice(0, opts.limit);
    return r;
  },
  async getBySlug(slug: string) {
    return products.find((p) => p.slug === slug) ?? null;
  },
  async featured(limit = 8) {
    return products.filter((p) => p.badges?.includes("bestseller") || p.badges?.includes("new")).slice(0, limit);
  },
  async newArrivals(limit = 8) {
    return products.filter((p) => p.badges?.includes("new")).slice(0, limit);
  },
  async related(productId: string, limit = 4) {
    const product = products.find((p) => p.id === productId);
    if (!product) return [];
    return products
      .filter((p) => p.id !== productId && p.audience === product.audience && p.category === product.category)
      .slice(0, limit);
  },
  async search(query: string) {
    const q = query.toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
  },
};
