import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const genSchema = z.object({
  name: z.string().min(1).max(200),
  audience: z.enum(["women", "men", "kids"]),
  category: z.string().min(1).max(60),
  material: z.string().max(200).optional().default(""),
  fit: z.string().max(200).optional().default(""),
  colors: z.array(z.string().max(40)).max(20).optional().default([]),
  sizes: z.array(z.string().max(20)).max(20).optional().default([]),
  price: z.number().int().nonnegative().optional(),
  extra: z.string().max(600).optional().default(""),
});

export interface AiProductCopy {
  description: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
}

/** Public: admin-only generator that the New Product dialog can preview. */
export const generateProductCopyFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => genSchema.parse(d))
  .handler(async ({ data }): Promise<AiProductCopy> => {
    const { requireAdmin } = await import("../auth/session.server");
    await requireAdmin();
    return generateProductCopy(data);
  });

/** Internal helper — call from createProduct on the server. */
export async function generateProductCopy(input: z.infer<typeof genSchema>): Promise<AiProductCopy> {
  const { chatCompletion, parseJsonLoose } = await import("./gateway.server");
  const system = `You are a senior fashion merchandiser writing product copy for OPstore, an Indian premium fashion brand (prices in INR).
Return STRICT JSON with keys: description, seoTitle, seoDescription, tags.
- description: 60-90 words, warm, sensory, mentions material and fit naturally, avoids clichés and emojis.
- seoTitle: <=60 chars, includes product name + category.
- seoDescription: <=155 chars, benefit-led.
- tags: 6-10 lowercase kebab or single-word search tags covering style, occasion, silhouette, season, aesthetic.
No markdown, no code fences, JSON only.`;

  const user = JSON.stringify({
    name: input.name,
    audience: input.audience,
    category: input.category,
    material: input.material,
    fit: input.fit,
    colors: input.colors,
    sizes: input.sizes,
    priceInr: input.price,
    notes: input.extra,
  });

  const raw = await chatCompletion({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: { type: "json_object" },
    temperature: 0.8,
    max_tokens: 500,
  });

  const parsed = parseJsonLoose<Partial<AiProductCopy>>(raw);
  const fallback: AiProductCopy = {
    description:
      `${input.name} — a ${input.fit || "considered"} ${input.category} crafted from ${input.material || "quality fabric"}. Made for everyday moments and quiet confidence.`,
    seoTitle: `${input.name} — OPstore`.slice(0, 60),
    seoDescription: `Shop ${input.name} at OPstore. Free shipping across India on orders over ₹4,999.`.slice(0, 155),
    tags: [input.category, input.audience, ...(input.colors ?? [])].filter(Boolean).slice(0, 10),
  };

  if (!parsed) return fallback;
  return {
    description: (parsed.description || fallback.description).toString().slice(0, 1200),
    seoTitle: (parsed.seoTitle || fallback.seoTitle).toString().slice(0, 70),
    seoDescription: (parsed.seoDescription || fallback.seoDescription).toString().slice(0, 200),
    tags: Array.isArray(parsed.tags)
      ? parsed.tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 12)
      : fallback.tags,
  };
}
