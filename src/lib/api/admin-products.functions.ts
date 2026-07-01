import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq } from "drizzle-orm";
import type { Product, Audience } from "../types";

const variantSchema = z.object({
  id: z.string().min(1),
  size: z.string().min(1),
  color: z.string().min(1),
  colorHex: z.string().min(1),
  stock: z.number().int().nonnegative(),
});

const baseSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  audience: z.enum(["women", "men", "kids"]),
  category: z.string().min(1),
  price: z.number().int().nonnegative(),
  compareAt: z.number().int().nonnegative().optional(),
  currency: z.string().default("INR"),
  description: z.string().max(4000).optional().default(""),
  material: z.string().min(1),
  fit: z.string().min(1),
  images: z.array(z.string().url()).min(1),
  variants: z.array(variantSchema).min(1),
  badges: z.array(z.string()).optional(),
  extra: z.string().max(600).optional(),
});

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

export const createProductFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => baseSchema.parse(d))
  .handler(async ({ data }): Promise<Product> => {
    const { requireAdmin } = await import("../auth/session.server");
    await requireAdmin();
    const { ensureExtraSchema } = await import("../schema-extra.server");
    await ensureExtraSchema();
    const { getDb } = await import("@/db/client.server");
    const { products } = await import("@/db/schema");

    // AI copy: always generate SEO + tags; if admin left description blank, use AI's.
    let description = data.description?.trim() ?? "";
    let seoTitle: string | undefined;
    let seoDescription: string | undefined;
    let tags: string[] = [];
    try {
      const { generateProductCopy } = await import("../ai/product-ai.functions");
      const uniqueColors = Array.from(new Set(data.variants.map((v) => v.color)));
      const uniqueSizes = Array.from(new Set(data.variants.map((v) => v.size)));
      const ai = await generateProductCopy({
        name: data.name,
        audience: data.audience,
        category: data.category,
        material: data.material,
        fit: data.fit,
        colors: uniqueColors,
        sizes: uniqueSizes,
        price: data.price,
        extra: data.extra ?? "",
      });
      if (!description) description = ai.description;
      seoTitle = ai.seoTitle;
      seoDescription = ai.seoDescription;
      tags = ai.tags;
    } catch (e) {
      console.warn("AI product copy failed, using fallback:", e);
      if (!description) {
        description = `${data.name} — ${data.fit} ${data.category} in ${data.material}.`;
      }
    }

    const [row] = await getDb()
      .insert(products)
      .values({
        slug: data.slug,
        name: data.name,
        audience: data.audience,
        category: data.category,
        price: data.price,
        compareAt: data.compareAt,
        currency: data.currency,
        description,
        material: data.material,
        fit: data.fit,
        images: data.images,
        variants: data.variants,
        badges: data.badges,
        tags,
        seoTitle,
        seoDescription,
        aiKeywords: [data.name, data.category, data.audience, ...tags].join(" "),
      })
      .returning();
    return mapProduct(row);
  });

export const updateProductFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    baseSchema.partial().extend({ id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }): Promise<Product> => {
    const { requireAdmin } = await import("../auth/session.server");
    await requireAdmin();
    const { getDb } = await import("@/db/client.server");
    const { products } = await import("@/db/schema");
    const { id, extra: _extra, ...patch } = data;
    const [row] = await getDb().update(products).set(patch).where(eq(products.id, id)).returning();
    return mapProduct(row);
  });

export const deleteProductFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { requireAdmin } = await import("../auth/session.server");
    await requireAdmin();
    const { getDb } = await import("@/db/client.server");
    const { products } = await import("@/db/schema");
    await getDb().delete(products).where(eq(products.id, data.id));
    return { ok: true };
  });
