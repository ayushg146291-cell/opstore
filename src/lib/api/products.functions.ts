import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq, and, desc, ilike, or, ne } from "drizzle-orm";
import type { Product, Audience } from "../types";

async function ensureSchema() {
  const { ensureExtraSchema } = await import("../schema-extra.server");
  await ensureExtraSchema();
}

async function fallbackProducts(): Promise<Product[]> {
  const seed = await import("../data/seed");
  return seed.products;
}

function isMissingOrUnavailableDb(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /DATABASE_URL|relation .* does not exist|connect|ECONN|fetch failed|Neon|database/i.test(message);
}

function logDbFallback(scope: string, error: unknown) {
  console.warn(`[products] ${scope} falling back to bundled catalog`, error);
}


function mapProduct(r: any): Product {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    audience: r.audience as Audience,
    category: r.category,
    price: r.price,
    compareAt: r.compareAt ?? undefined,
    currency: r.currency,
    description: r.description,
    material: r.material,
    fit: r.fit,
    images: r.images ?? [],
    variants: r.variants ?? [],
    rating: r.rating / 10,
    reviewCount: r.reviewCount,
    badges: r.badges ?? undefined,
    tags: (r.tags as string[] | undefined) ?? [],
    seoTitle: r.seoTitle ?? undefined,
    seoDescription: r.seoDescription ?? undefined,
  };
}

const listSchema = z
  .object({
    audience: z.enum(["women", "men", "kids"]).optional(),
    category: z.string().optional(),
    limit: z.number().int().positive().max(200).optional(),
  })
  .optional();

export const listProductsFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => listSchema.parse(d))
  .handler(async ({ data }): Promise<Product[]> => {
    try {
      await ensureSchema();
      const { getDb } = await import("@/db/client.server");
      const { products } = await import("@/db/schema");
      const db = getDb();
      const where = [] as any[];
      if (data?.audience) where.push(eq(products.audience, data.audience));
      if (data?.category) where.push(eq(products.category, data.category));
      const q = db.select().from(products);
      const rows = await (where.length ? q.where(and(...where)) : q).orderBy(desc(products.createdAt));
      const sliced = data?.limit ? rows.slice(0, data.limit) : rows;
      return sliced.map(mapProduct);
    } catch (error) {
      if (!isMissingOrUnavailableDb(error)) throw error;
      logDbFallback("list", error);
      const products = await fallbackProducts();
      const filtered = products.filter((p) => {
        if (data?.audience && p.audience !== data.audience) return false;
        if (data?.category && p.category !== data.category) return false;
        return true;
      });
      return data?.limit ? filtered.slice(0, data.limit) : filtered;
    }
  });

export const getProductBySlugFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string() }).parse(d))
  .handler(async ({ data }): Promise<Product | null> => {
    try {
      await ensureSchema();
      const { getDb } = await import("@/db/client.server");
      const { products } = await import("@/db/schema");
      const [row] = await getDb().select().from(products).where(eq(products.slug, data.slug)).limit(1);
      return row ? mapProduct(row) : null;
    } catch (error) {
      if (!isMissingOrUnavailableDb(error)) throw error;
      logDbFallback("getBySlug", error);
      const products = await fallbackProducts();
      return products.find((p) => p.slug === data.slug) ?? null;
    }
  });

export const relatedProductsFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ productId: z.string(), limit: z.number().int().positive().max(20).optional() }).parse(d))
  .handler(async ({ data }): Promise<Product[]> => {
    try {
      await ensureSchema();
      const { getDb } = await import("@/db/client.server");
      const { products } = await import("@/db/schema");
      const db = getDb();
      const [p] = await db.select().from(products).where(eq(products.id, data.productId)).limit(1);
      if (!p) return [];
      const rows = await db
        .select()
        .from(products)
        .where(and(eq(products.audience, p.audience), eq(products.category, p.category), ne(products.id, p.id)))
        .limit(data.limit ?? 4);
      return rows.map(mapProduct);
    } catch (error) {
      if (!isMissingOrUnavailableDb(error)) throw error;
      logDbFallback("related", error);
      const products = await fallbackProducts();
      const p = products.find((product) => product.id === data.productId);
      if (!p) return [];
      return products
        .filter((product) => product.id !== p.id && product.audience === p.audience && product.category === p.category)
        .slice(0, data.limit ?? 4);
    }
  });

export const searchProductsFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ q: z.string().trim().min(1).max(100) }).parse(d),
  )
  .handler(async ({ data }): Promise<Product[]> => {
    try {
      await ensureSchema();
      const { getDb } = await import("@/db/client.server");
      const { products } = await import("@/db/schema");
      // Escape SQL LIKE metacharacters so user input can't broaden the match.
      const escaped = data.q.replace(/([\\%_])/g, "\\$1");
      const term = `%${escaped}%`;
      const rows = await getDb()
        .select()
        .from(products)
        .where(or(ilike(products.name, term), ilike(products.description, term)))
        .limit(100);
      return rows.map(mapProduct);
    } catch (error) {
      if (!isMissingOrUnavailableDb(error)) throw error;
      logDbFallback("search", error);
      const term = data.q.toLowerCase();
      const products = await fallbackProducts();
      return products
        .filter((p) => `${p.name} ${p.description} ${p.category} ${(p.tags ?? []).join(" ")}`.toLowerCase().includes(term))
        .slice(0, 100);
    }
  });

export const featuredProductsFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ limit: z.number().int().positive().max(20).optional() }).optional().parse(d))
  .handler(async ({ data }): Promise<Product[]> => {
    try {
      await ensureSchema();
      const { getDb } = await import("@/db/client.server");
      const { products } = await import("@/db/schema");
      const rows = await getDb().select().from(products).orderBy(desc(products.createdAt));
      const items = rows
        .map(mapProduct)
        .filter((p) => p.badges?.includes("bestseller") || p.badges?.includes("new"))
        .slice(0, data?.limit ?? 8);
      return items;
    } catch (error) {
      if (!isMissingOrUnavailableDb(error)) throw error;
      logDbFallback("featured", error);
      const products = await fallbackProducts();
      return products
        .filter((p) => p.badges?.includes("bestseller") || p.badges?.includes("new"))
        .slice(0, data?.limit ?? 8);
    }
  });

export const newArrivalsFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ limit: z.number().int().positive().max(20).optional() }).optional().parse(d))
  .handler(async ({ data }): Promise<Product[]> => {
    try {
      await ensureSchema();
      const { getDb } = await import("@/db/client.server");
      const { products } = await import("@/db/schema");
      const rows = await getDb().select().from(products).orderBy(desc(products.createdAt));
      return rows
        .map(mapProduct)
        .filter((p) => p.badges?.includes("new"))
        .slice(0, data?.limit ?? 8);
    } catch (error) {
      if (!isMissingOrUnavailableDb(error)) throw error;
      logDbFallback("newArrivals", error);
      const products = await fallbackProducts();
      return products.filter((p) => p.badges?.includes("new")).slice(0, data?.limit ?? 8);
    }
  });
