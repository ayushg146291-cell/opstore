import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { and, or, ilike, ne, eq, sql as dsql, desc } from "drizzle-orm";
import type { Product, Audience } from "../types";

interface SuggestHints {
  keywords: string[];
  categories: string[];
  audience?: Audience;
  priceMin?: number;
  priceMax?: number;
}

const cache = new Map<string, { at: number; data: Product[] }>();
const TTL = 10 * 60_000;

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
    rating: (r.rating ?? 45) / 10,
    reviewCount: r.reviewCount ?? 0,
    badges: r.badges ?? undefined,
  };
}

async function askGemini(product: Product): Promise<SuggestHints> {
  try {
    const { chatCompletion, parseJsonLoose } = await import("./gateway.server");
    const system = `You are a fashion recommender for an Indian store (INR).
Given a product, output STRICT JSON describing what a shopper who liked it would also enjoy:
{ "keywords": string[3-6 short tags], "categories": string[1-3 slugs like tops/dresses/denim/shoes/jackets/accessories], "audience": "women"|"men"|"kids", "priceMin": number, "priceMax": number }
Price band: ~50% below to ~80% above the product price. JSON only.`;
    const user = JSON.stringify({
      name: product.name,
      category: product.category,
      audience: product.audience,
      price: product.price,
      description: product.description?.slice(0, 400),
    });
    const raw = await chatCompletion({
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
      max_tokens: 250,
    });
    const parsed = parseJsonLoose<SuggestHints>(raw);
    if (!parsed) throw new Error("no json");
    return {
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 6).map(String) : [],
      categories: Array.isArray(parsed.categories) ? parsed.categories.slice(0, 3).map((s) => String(s).toLowerCase()) : [],
      audience: (["women", "men", "kids"] as const).includes(parsed.audience as Audience) ? parsed.audience : product.audience,
      priceMin: typeof parsed.priceMin === "number" ? parsed.priceMin : Math.round(product.price * 0.5),
      priceMax: typeof parsed.priceMax === "number" ? parsed.priceMax : Math.round(product.price * 1.8),
    };
  } catch {
    return {
      keywords: [product.category],
      categories: [product.category],
      audience: product.audience,
      priceMin: Math.round(product.price * 0.5),
      priceMax: Math.round(product.price * 1.8),
    };
  }
}

const input = z.object({ productId: z.string().uuid() });

export const aiSuggestFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data }): Promise<Product[]> => {
    const cached = cache.get(data.productId);
    if (cached && Date.now() - cached.at < TTL) return cached.data;

    const { getDb } = await import("@/db/client.server");
    const { products } = await import("@/db/schema");
    const db = getDb();

    const [current] = await db.select().from(products).where(eq(products.id, data.productId)).limit(1);
    if (!current) return [];
    const currentProduct = mapProduct(current);

    const hints = await askGemini(currentProduct);

    const where: any[] = [ne(products.id, data.productId)];
    if (hints.audience) where.push(eq(products.audience, hints.audience));

    const kwClauses: any[] = [];
    const terms = [...hints.keywords, ...hints.categories].filter(Boolean).slice(0, 8);
    for (const k of terms) {
      const cleaned = String(k).replace(/\0/g, "").replace(/([\\%_])/g, "\\$1").slice(0, 40);
      if (!cleaned) continue;
      const term = `%${cleaned}%`;
      kwClauses.push(
        or(
          ilike(products.name, term),
          ilike(products.category, term),
          ilike(products.description, term),
          dsql`${products.tags}::text ILIKE ${term}`,
        ),
      );
    }
    if (kwClauses.length) where.push(or(...kwClauses));

    let rows = await db
      .select()
      .from(products)
      .where(and(...where))
      .orderBy(desc(products.createdAt))
      .limit(24);

    // Fallback: broaden if too few results
    if (rows.length < 10) {
      rows = await db
        .select()
        .from(products)
        .where(and(ne(products.id, data.productId), eq(products.audience, currentProduct.audience)))
        .orderBy(desc(products.createdAt))
        .limit(24);
    }

    // Sort by price proximity, cap at 12
    const target = currentProduct.price;
    const ranked = rows
      .map(mapProduct)
      .sort((a, b) => Math.abs(a.price - target) - Math.abs(b.price - target))
      .slice(0, 12);

    cache.set(data.productId, { at: Date.now(), data: ranked });
    return ranked;
  });
