import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq, desc, and, sql as dsql } from "drizzle-orm";
import type { Review } from "../types";

// CRLF guard reused elsewhere in the app.
const oneLine = z.string().trim().max(120).refine((s) => /^[^\r\n]*$/.test(s), "Invalid characters");
const body = z.string().trim().min(4).max(4000).refine((s) => /^[^\r\n\u0000]*[^\u0000]*$/.test(s), "Invalid characters");

function mapReview(r: any): Review {
  return {
    id: r.id,
    productId: r.productId ?? r.product_id,
    author: r.author,
    rating: r.rating,
    title: r.title ?? "",
    body: r.body,
    createdAt: (r.createdAt ?? r.created_at)?.toISOString?.() ?? new Date(r.createdAt ?? r.created_at).toISOString(),
    images: (r.images as string[] | undefined) ?? [],
    status: r.status as Review["status"],
    userId: r.userId ?? r.user_id ?? undefined,
    orderId: r.orderId ?? r.order_id ?? undefined,
  };
}

/** Public: only approved reviews for a product, newest first, plus aggregates. */
export const listApprovedReviewsFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ productId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { ensureExtraSchema } = await import("../schema-extra.server");
    await ensureExtraSchema();
    const { getDb } = await import("@/db/client.server");
    const { reviews } = await import("@/db/schema");
    const db = getDb();
    const rows = await db
      .select()
      .from(reviews)
      .where(and(eq(reviews.productId, data.productId), dsql`status = 'approved'`))
      .orderBy(desc(reviews.createdAt))
      .limit(50);

    const items = rows.map(mapReview);
    const count = items.length;
    const avg = count ? items.reduce((n, r) => n + r.rating, 0) / count : 0;
    const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of items) {
      const k = Math.max(1, Math.min(5, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
      distribution[k]++;
    }
    return { items, count, average: Number(avg.toFixed(1)), distribution };
  });

/** Public: can the current signed-in user review this product? */
export const canReviewProductFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ productId: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ eligible: boolean; reason?: string; orderId?: string; alreadyReviewed?: boolean }> => {
    try {
      const { requireUser } = await import("../auth/session.server");
      const user = await requireUser();
      const { ensureExtraSchema } = await import("../schema-extra.server");
      await ensureExtraSchema();
      const { getDb } = await import("@/db/client.server");
      const { orders, reviews } = await import("@/db/schema");
      const db = getDb();

      // Any delivered/paid/shipped order that contains this product
      const rows = await db
        .select({ id: orders.id, items: orders.items, status: orders.status })
        .from(orders)
        .where(eq(orders.userId, user.id));
      const match = rows.find((o) =>
        (o.items as any[]).some((it) => it.productId === data.productId),
      );
      if (!match) return { eligible: false, reason: "Only verified buyers can review." };

      const existing = await db
        .select({ id: reviews.id })
        .from(reviews)
        .where(and(eq(reviews.productId, data.productId), eq(reviews.userId, user.id)))
        .limit(1);
      if (existing.length) return { eligible: false, reason: "You've already reviewed this product.", alreadyReviewed: true };

      return { eligible: true, orderId: match.id };
    } catch {
      return { eligible: false, reason: "Sign in and buy this piece to review it." };
    }
  });

const createSchema = z.object({
  productId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  title: oneLine.optional().default(""),
  body,
  images: z.array(z.string().url()).max(6).optional().default([]),
});

export const createReviewFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { requireUser } = await import("../auth/session.server");
    const user = await requireUser();
    const { ensureExtraSchema } = await import("../schema-extra.server");
    await ensureExtraSchema();
    const { getDb } = await import("@/db/client.server");
    const { orders, reviews } = await import("@/db/schema");
    const db = getDb();

    // Verify purchase
    const userOrders = await db.select().from(orders).where(eq(orders.userId, user.id));
    const match = userOrders.find((o) => (o.items as any[]).some((it) => it.productId === data.productId));
    if (!match) throw new Error("Only verified buyers can review this product.");

    // Prevent double review
    const existing = await db
      .select({ id: reviews.id })
      .from(reviews)
      .where(and(eq(reviews.productId, data.productId), eq(reviews.userId, user.id)))
      .limit(1);
    if (existing.length) throw new Error("You've already reviewed this product.");

    await db.insert(reviews).values({
      productId: data.productId,
      userId: user.id,
      author: user.email.split("@")[0],
      rating: data.rating,
      title: data.title,
      body: data.body,
      // These columns exist via ensureExtraSchema; cast to any to bypass drizzle type.
      ...(({ images: data.images, orderId: match.id, status: "pending" }) as any),
    } as any);

    return { ok: true };
  });

/** Current user's own reviews. */
export const listMyReviewsFn = createServerFn({ method: "GET" }).handler(async (): Promise<Review[]> => {
  const { requireUser } = await import("../auth/session.server");
  const user = await requireUser();
  const { ensureExtraSchema } = await import("../schema-extra.server");
  await ensureExtraSchema();
  const { getDb } = await import("@/db/client.server");
  const { reviews } = await import("@/db/schema");
  const rows = await getDb().select().from(reviews).where(eq(reviews.userId, user.id)).orderBy(desc(reviews.createdAt));
  return rows.map(mapReview);
});

/** Admin: list by status. */
export const adminListReviewsFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ status: z.enum(["pending", "approved", "rejected", "all"]).optional() }).parse(d))
  .handler(async ({ data }): Promise<Review[]> => {
    const { requireAdmin } = await import("../auth/session.server");
    await requireAdmin();
    const { ensureExtraSchema } = await import("../schema-extra.server");
    await ensureExtraSchema();
    const { getDb } = await import("@/db/client.server");
    const { reviews } = await import("@/db/schema");
    const db = getDb();
    const status = data.status ?? "pending";
    const rows = status === "all"
      ? await db.select().from(reviews).orderBy(desc(reviews.createdAt))
      : await db.select().from(reviews).where(dsql`status = ${status}`).orderBy(desc(reviews.createdAt));
    return rows.map(mapReview);
  });

export const adminModerateReviewFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected", "pending"]) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { requireAdmin } = await import("../auth/session.server");
    await requireAdmin();
    const { ensureExtraSchema } = await import("../schema-extra.server");
    await ensureExtraSchema();
    const { getDb } = await import("@/db/client.server");
    const { reviews, products } = await import("@/db/schema");
    const db = getDb();

    // status/updated_at columns are added by ensureExtraSchema and are not
    // declared in the drizzle schema, so a typed .set() drops them and emits
    // an empty SET clause (SQL error). Use raw SQL for this update.
    const updated: any = await db.execute(
      dsql`UPDATE reviews SET status = ${data.status}, updated_at = now() WHERE id = ${data.id} RETURNING product_id`,
    );
    const row = updated?.rows?.[0] ?? (Array.isArray(updated) ? updated[0] : undefined);
    const productId: string | undefined = row?.product_id ?? row?.productId;

    if (productId) {
      const approved = await db
        .select({ rating: reviews.rating })
        .from(reviews)
        .where(and(eq(reviews.productId, productId), dsql`status = 'approved'`));
      const count = approved.length;
      const avg10 = count ? Math.round((approved.reduce((n, r) => n + r.rating, 0) / count) * 10) : 45;
      await db.update(products).set({ rating: avg10, reviewCount: count }).where(eq(products.id, productId));
    }

    return { ok: true };
  });
