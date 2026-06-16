import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq, and } from "drizzle-orm";

export const listWishlistFn = createServerFn({ method: "GET" }).handler(async (): Promise<string[]> => {
  const { requireUser } = await import("../auth/session.server");
  const me = await requireUser();
  const { getDb } = await import("@/db/client.server");
  const { wishlists } = await import("@/db/schema");
  const rows = await getDb().select({ productId: wishlists.productId }).from(wishlists).where(eq(wishlists.userId, me.id));
  return rows.map((r) => r.productId);
});

export const toggleWishlistFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ productId: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ saved: boolean }> => {
    const { requireUser } = await import("../auth/session.server");
    const me = await requireUser();
    const { getDb } = await import("@/db/client.server");
    const { wishlists } = await import("@/db/schema");
    const db = getDb();
    const [existing] = await db
      .select()
      .from(wishlists)
      .where(and(eq(wishlists.userId, me.id), eq(wishlists.productId, data.productId)))
      .limit(1);
    if (existing) {
      await db.delete(wishlists).where(eq(wishlists.id, existing.id));
      return { saved: false };
    }
    await db.insert(wishlists).values({ userId: me.id, productId: data.productId });
    return { saved: true };
  });
