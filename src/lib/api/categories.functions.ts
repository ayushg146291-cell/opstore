import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq } from "drizzle-orm";
import type { Category, Audience } from "../types";

async function fallbackCategories(): Promise<Category[]> {
  const seed = await import("../data/seed");
  return seed.categories;
}

function isMissingOrUnavailableDb(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /DATABASE_URL|relation .* does not exist|connect|ECONN|fetch failed|Neon|database/i.test(message);
}

export const listCategoriesFn = createServerFn({ method: "GET" }).handler(async (): Promise<Category[]> => {
  try {
    const { getDb } = await import("@/db/client.server");
    const { categories } = await import("@/db/schema");
    const rows = await getDb().select().from(categories);
    return rows.map((r) => ({ slug: r.slug, audience: r.audience as Audience, name: r.name }));
  } catch (error) {
    if (!isMissingOrUnavailableDb(error)) throw error;
    console.warn("[categories] list falling back to bundled catalog", error);
    return fallbackCategories();
  }
});

export const listCategoriesByAudienceFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ audience: z.enum(["women", "men", "kids"]) }).parse(d))
  .handler(async ({ data }): Promise<Category[]> => {
    try {
      const { getDb } = await import("@/db/client.server");
      const { categories } = await import("@/db/schema");
      const rows = await getDb().select().from(categories).where(eq(categories.audience, data.audience));
      return rows.map((r) => ({ slug: r.slug, audience: r.audience as Audience, name: r.name }));
    } catch (error) {
      if (!isMissingOrUnavailableDb(error)) throw error;
      console.warn("[categories] listByAudience falling back to bundled catalog", error);
      const categories = await fallbackCategories();
      return categories.filter((category) => category.audience === data.audience);
    }
  });
