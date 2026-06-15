import { createServerFn } from "@tanstack/react-start";
import { desc } from "drizzle-orm";

export const listUsersFn = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./session.server");
  await requireAdmin();
  const { getDb } = await import("@/db/client.server");
  const { users } = await import("@/db/schema");
  const db = getDb();
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      isAdmin: users.isAdmin,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));
  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));
});
