import type { Product, Audience } from "../types";
import {
  listProductsFn,
  getProductBySlugFn,
  relatedProductsFn,
  searchProductsFn,
  featuredProductsFn,
  newArrivalsFn,
} from "./products.functions";

export const productsApi = {
  async list(opts?: { audience?: Audience; category?: string; limit?: number }): Promise<Product[]> {
    return await listProductsFn({ data: opts ?? {} });
  },
  async getBySlug(slug: string): Promise<Product | null> {
    return await getProductBySlugFn({ data: { slug } });
  },
  async featured(limit = 8): Promise<Product[]> {
    return await featuredProductsFn({ data: { limit } });
  },
  async newArrivals(limit = 8): Promise<Product[]> {
    return await newArrivalsFn({ data: { limit } });
  },
  async related(productId: string, limit = 4): Promise<Product[]> {
    return await relatedProductsFn({ data: { productId, limit } });
  },
  async search(query: string): Promise<Product[]> {
    return await searchProductsFn({ data: { q: query } });
  },
};
