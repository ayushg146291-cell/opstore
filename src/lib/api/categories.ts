import { categories } from "../data/seed";
import type { Audience } from "../types";

export const categoriesApi = {
  async listAll() {
    return categories;
  },
  async listByAudience(audience: Audience) {
    return categories.filter((c) => c.audience === audience);
  },
  async get(audience: Audience, slug: string) {
    return categories.find((c) => c.audience === audience && c.slug === slug) ?? null;
  },
};
