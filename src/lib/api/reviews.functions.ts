import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import type { Review } from "../types";

export const listReviewsForProductFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ productId: z.string() }).parse(d))
  .handler(async ({ data }): Promise<Review[]> => {
    const { getDb } = await import("@/db/client.server");
    const { reviews } = await import("@/db/schema");
    const rows = await getDb()
      .select()
      .from(reviews)
      .where(eq(reviews.productId, data.productId))
      .orderBy(desc(reviews.createdAt));
    return rows.map((r) => ({
      id: r.id,
      productId: r.productId,
      author: r.author,
      rating: r.rating,
      title: r.title,
      body: r.body,
      createdAt: r.createdAt.toISOString(),
    }));
  });
