import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { and, or, ilike, gte, lte, eq, desc, sql as dsql } from "drizzle-orm";
import type { Product, Audience } from "../types";

interface ParsedQuery {
  keywords: string[];
  audience?: Audience;
  category?: string;
  priceMin?: number;
  priceMax?: number;
  colors?: string[];
  sizes?: string[];
}

async function parseWithAi(q: string): Promise<ParsedQuery> {
  try {
    const { chatCompletion, parseJsonLoose } = await import("./gateway.server");
    const system = `You are a search-query parser for an Indian fashion store (INR).
Return STRICT JSON: { "keywords": string[], "audience"?: "women"|"men"|"kids", "category"?: string, "priceMin"?: number, "priceMax"?: number, "colors"?: string[], "sizes"?: string[] }.
- keywords: 1-6 short search terms (English).
- Interpret rupee amounts like "under 3k", "below ₹5000", "between 1000 and 3000".
- Categories are freeform slugs like tops, dresses, denim, shoes, jackets, accessories.
No prose. JSON only.`;
    const raw = await chatCompletion({
      messages: [
        { role: "system", content: system },
        { role: "user", content: q },
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
      max_tokens: 200,
    });
    const parsed = parseJsonLoose<ParsedQuery>(raw);
    if (!parsed) return { keywords: [q] };
    return {
      keywords: Array.isArray(parsed.keywords) && parsed.keywords.length ? parsed.keywords.slice(0, 6) : [q],
      audience: (["women", "men", "kids"] as const).includes(parsed.audience as Audience) ? parsed.audience : undefined,
      category: parsed.category?.toString().toLowerCase().trim() || undefined,
      priceMin: typeof parsed.priceMin === "number" ? parsed.priceMin : undefined,
      priceMax: typeof parsed.priceMax === "number" ? parsed.priceMax : undefined,
      colors: Array.isArray(parsed.colors) ? parsed.colors.map((c) => String(c).toLowerCase()).slice(0, 6) : undefined,
      sizes: Array.isArray(parsed.sizes) ? parsed.sizes.map((s) => String(s).toUpperCase()).slice(0, 6) : undefined,
    };
  } catch {
    return { keywords: [q] };
  }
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
    rating: (r.rating ?? 45) / 10,
    reviewCount: r.reviewCount ?? 0,
    badges: r.badges ?? undefined,
  };
}

const inputSchema = z.object({ q: z.string().trim().min(1).max(200) });

export interface AiSearchResult {
  parsed: ParsedQuery;
  products: Product[];
}

export const aiSearchFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data }): Promise<AiSearchResult> => {
    const { getDb } = await import("@/db/client.server");
    const { products } = await import("@/db/schema");
    const db = getDb();

    const parsed = await parseWithAi(data.q);
    const where: any[] = [];
    if (parsed.audience) where.push(eq(products.audience, parsed.audience));
    if (parsed.category) where.push(eq(products.category, parsed.category));
    if (typeof parsed.priceMin === "number") where.push(gte(products.price, parsed.priceMin));
    if (typeof parsed.priceMax === "number") where.push(lte(products.price, parsed.priceMax));

    // OR across keywords vs name/description/tags/category
    const keywords = parsed.keywords.length ? parsed.keywords : [data.q];
    const kwClauses = keywords.map((k) => {
      const escaped = k.replace(/([\\%_])/g, "\\$1");
      const term = `%${escaped}%`;
      return or(
        ilike(products.name, term),
        ilike(products.description, term),
        ilike(products.category, term),
        dsql`${products.tags}::text ILIKE ${term}`,
      );
    });
    if (kwClauses.length) where.push(or(...kwClauses));

    // Color filter (any variant has matching color)
    if (parsed.colors?.length) {
      const colorClauses = parsed.colors.map(
        (c) => dsql`${products.variants}::text ILIKE ${"%\"color\":\"" + c + "%"}`,
      );
      where.push(or(...colorClauses));
    }

    const rows = await db
      .select()
      .from(products)
      .where(where.length ? and(...where) : undefined)
      .orderBy(desc(products.createdAt))
      .limit(48);

    return { parsed, products: rows.map(mapProduct) };
  });
