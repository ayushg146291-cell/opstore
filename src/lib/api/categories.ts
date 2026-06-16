import type { Audience, Category } from "../types";
import { listCategoriesFn, listCategoriesByAudienceFn } from "./categories.functions";

export const categoriesApi = {
  async listAll(): Promise<Category[]> {
    return await listCategoriesFn();
  },
  async listByAudience(audience: Audience): Promise<Category[]> {
    return await listCategoriesByAudienceFn({ data: { audience } });
  },
  async get(audience: Audience, slug: string): Promise<Category | null> {
    const all = await listCategoriesByAudienceFn({ data: { audience } });
    return all.find((c) => c.slug === slug) ?? null;
  },
};
