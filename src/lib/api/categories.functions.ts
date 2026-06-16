import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq } from "drizzle-orm";
import type { Category, Audience } from "../types";

export const listCategoriesFn = createServerFn({ method: "GET" }).handler(async (): Promise<Category[]> => {
  const { getDb } = await import("@/db/client.server");
  const { categories } = await import("@/db/schema");
  const rows = await getDb().select().from(categories);
  return rows.map((r) => ({ slug: r.slug, audience: r.audience as Audience, name: r.name }));
});

export const listCategoriesByAudienceFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ audience: z.enum(["women", "men", "kids"]) }).parse(d))
  .handler(async ({ data }): Promise<Category[]> => {
    const { getDb } = await import("@/db/client.server");
    const { categories } = await import("@/db/schema");
    const rows = await getDb().select().from(categories).where(eq(categories.audience, data.audience));
    return rows.map((r) => ({ slug: r.slug, audience: r.audience as Audience, name: r.name }));
  });
