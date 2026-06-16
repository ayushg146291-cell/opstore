import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";

export interface SavedAddressDTO {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault: boolean;
}

const addrSchema = z.object({
  fullName: z.string().min(1),
  phone: z.string().min(1),
  line1: z.string().min(1),
  line2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().min(1),
  pincode: z.string().min(1),
  country: z.string().min(1),
  isDefault: z.boolean().optional(),
});

function toDTO(r: any): SavedAddressDTO {
  return {
    id: r.id,
    userId: r.userId,
    fullName: r.fullName,
    phone: r.phone,
    line1: r.line1,
    line2: r.line2 ?? undefined,
    city: r.city,
    state: r.state,
    pincode: r.postalCode,
    country: r.country,
    isDefault: r.isDefault,
  };
}

export const listAddressesFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<SavedAddressDTO[]> => {
    const { requireUser } = await import("../auth/session.server");
    const me = await requireUser();
    const { getDb } = await import("@/db/client.server");
    const { addresses } = await import("@/db/schema");
    const rows = await getDb()
      .select()
      .from(addresses)
      .where(eq(addresses.userId, me.id))
      .orderBy(desc(addresses.createdAt));
    return rows.map(toDTO);
  },
);

export const addAddressFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => addrSchema.parse(d))
  .handler(async ({ data }): Promise<SavedAddressDTO> => {
    const { requireUser } = await import("../auth/session.server");
    const me = await requireUser();
    const { getDb } = await import("@/db/client.server");
    const { addresses } = await import("@/db/schema");
    const db = getDb();
    if (data.isDefault) {
      await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, me.id));
    }
    const [row] = await db
      .insert(addresses)
      .values({
        userId: me.id,
        fullName: data.fullName,
        phone: data.phone,
        line1: data.line1,
        line2: data.line2,
        city: data.city,
        state: data.state,
        postalCode: data.pincode,
        country: data.country,
        isDefault: !!data.isDefault,
      })
      .returning();
    return toDTO(row);
  });

export const removeAddressFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { requireUser } = await import("../auth/session.server");
    const me = await requireUser();
    const { getDb } = await import("@/db/client.server");
    const { addresses } = await import("@/db/schema");
    await getDb().delete(addresses).where(and(eq(addresses.id, data.id), eq(addresses.userId, me.id)));
    return { ok: true };
  });

export const setDefaultAddressFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { requireUser } = await import("../auth/session.server");
    const me = await requireUser();
    const { getDb } = await import("@/db/client.server");
    const { addresses } = await import("@/db/schema");
    const db = getDb();
    await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, me.id));
    await db
      .update(addresses)
      .set({ isDefault: true })
      .where(and(eq(addresses.id, data.id), eq(addresses.userId, me.id)));
    return { ok: true };
  });
