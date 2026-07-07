import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq, desc, inArray, sql as dsql } from "drizzle-orm";

const FREE_SHIPPING_THRESHOLD = 4999;
const SHIPPING_FEE = 299;

export interface OrderLineDTO {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  image: string;
  color: string;
  size: string;
  price: number;
  quantity: number;
}

export interface AddressDTO {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export type OrderStatusDTO = "placed" | "paid" | "shipped" | "delivered" | "cancelled";
export type PaymentMethodDTO = "cod" | "upi" | "card";

export interface OrderDTO {
  id: string;
  userId: string;
  email: string;
  status: OrderStatusDTO;
  payment: PaymentMethodDTO;
  subtotal: number;
  shipping: number;
  total: number;
  lines: OrderLineDTO[];
  address: AddressDTO;
  createdAt: string;
}

const noCrlf = z.string().regex(/^[^\r\n]*$/, "Invalid characters");

const placeSchema = z.object({
  payment: z.enum(["cod", "upi", "card"]),
  idempotencyKey: z.string().min(8).max(80).optional(),
  address: z.object({
    fullName: noCrlf.min(1).max(120),
    phone: noCrlf.min(1).max(40),
    line1: noCrlf.min(1).max(200),
    line2: noCrlf.max(200).optional(),
    city: noCrlf.min(1).max(80),
    state: noCrlf.min(1).max(80),
    pincode: noCrlf.min(1).max(20),
    country: noCrlf.min(1).max(80),
  }),
  lines: z
    .array(
      z.object({
        productId: z.string().uuid(),
        variantId: z.string().min(1),
        quantity: z.number().int().positive().max(99),
      }),
    )
    .min(1)
    .max(50),
});

function rowToOrder(r: any): OrderDTO {
  const addr = r.shippingAddress as AddressDTO & { email?: string };
  return {
    id: r.id,
    userId: r.userId,
    email: addr.email ?? "",
    status: r.status,
    payment: r.paymentMethod,
    subtotal: r.subtotal,
    shipping: r.shipping,
    total: r.total,
    lines: (r.items as any[]).map((i) => ({
      productId: i.productId,
      variantId: i.variantId,
      slug: i.slug,
      name: i.name,
      image: i.image,
      color: i.color,
      size: i.size,
      price: i.price,
      quantity: i.quantity,
    })),
    address: {
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      country: addr.country,
    },
    createdAt: r.createdAt.toISOString(),
  };
}

export const placeOrderFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => placeSchema.parse(d))
  .handler(async ({ data }): Promise<OrderDTO> => {
    const { requireUser } = await import("../auth/session.server");
    const { ensureExtraSchema } = await import("../schema-extra.server");
    const me = await requireUser();
    const { getDb } = await import("@/db/client.server");
    const { orders, products } = await import("@/db/schema");
    const db = getDb();
    await ensureExtraSchema();

    // ---- Idempotency: replay same key → return the original order ----
    if (data.idempotencyKey) {
      const dup: any = await db.execute(
        dsql`SELECT * FROM orders WHERE user_id = ${me.id} AND idempotency_key = ${data.idempotencyKey} LIMIT 1`,
      );
      const row = dup.rows?.[0];
      if (row) {
        return rowToOrder({
          ...row,
          userId: row.user_id,
          paymentMethod: row.payment_method,
          shippingAddress: row.shipping_address,
          createdAt: new Date(row.created_at),
        });
      }
    }

    // Server-side price lookup — never trust client-supplied prices.
    const ids = Array.from(new Set(data.lines.map((l) => l.productId)));
    const productRows = await db
      .select({
        id: products.id,
        slug: products.slug,
        name: products.name,
        price: products.price,
        images: products.images,
        variants: products.variants,
      })
      .from(products)
      .where(inArray(products.id, ids));
    const byId = new Map(productRows.map((p) => [p.id, p]));

    // Aggregate quantities per (product, variant) so duplicate cart lines
    // don't bypass stock checks.
    const agg = new Map<string, { productId: string; variantId: string; quantity: number }>();
    for (const l of data.lines) {
      const key = `${l.productId}::${l.variantId}`;
      const prev = agg.get(key);
      if (prev) prev.quantity += l.quantity;
      else agg.set(key, { ...l });
    }

    const serverLines = data.lines.map((l) => {
      const p = byId.get(l.productId);
      if (!p) throw new Error("Invalid product in cart");
      const variant = (p.variants ?? []).find((v) => v.id === l.variantId);
      if (!variant) throw new Error("Invalid variant in cart");
      return {
        productId: p.id,
        variantId: variant.id,
        slug: p.slug,
        name: p.name,
        image: (p.images ?? [])[0] ?? "",
        color: variant.color,
        size: variant.size,
        price: p.price, // authoritative price
        quantity: l.quantity,
      };
    });

    const subtotal = serverLines.reduce((s, l) => s + l.price * l.quantity, 0);
    const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const total = subtotal + shipping;

    // ---- Atomic per-variant stock decrement with compensating rollback ----
    const decremented: { productId: string; variantId: string; quantity: number }[] = [];
    let order: OrderDTO;
    try {
      for (const line of agg.values()) {
        const res: any = await db.execute(dsql`
          UPDATE products
          SET variants = (
            SELECT jsonb_agg(
              CASE WHEN v->>'id' = ${line.variantId}
                THEN jsonb_set(v, '{stock}', to_jsonb(GREATEST(0, (v->>'stock')::int - ${line.quantity})))
                ELSE v END
            )
            FROM jsonb_array_elements(variants) v
          )
          WHERE id = ${line.productId}
            AND EXISTS (
              SELECT 1 FROM jsonb_array_elements(variants) v
              WHERE v->>'id' = ${line.variantId}
                AND (v->>'stock')::int >= ${line.quantity}
            )
          RETURNING id
        `);
        if (!res.rows?.length) {
          const p = byId.get(line.productId);
          const v = p?.variants?.find((x) => x.id === line.variantId);
          throw new Error(
            `Insufficient stock for ${p?.name ?? "item"}${v ? ` (${v.size}/${v.color})` : ""}`,
          );
        }
        decremented.push(line);
      }

      const [row] = await db
        .insert(orders)
        .values({
          userId: me.id,
          status: "placed",
          paymentMethod: data.payment,
          subtotal,
          shipping,
          total,
          currency: "INR",
          shippingAddress: { ...data.address, email: me.email },
          items: serverLines,
        })
        .returning();

      if (data.idempotencyKey) {
        await db.execute(
          dsql`UPDATE orders SET idempotency_key = ${data.idempotencyKey} WHERE id = ${row.id}`,
        );
      }

      var order = rowToOrder(row);
    } catch (err) {
      // Compensating rollback — best-effort re-increment for successful decrements.
      for (const d of decremented) {
        try {
          await db.execute(dsql`
            UPDATE products
            SET variants = (
              SELECT jsonb_agg(
                CASE WHEN v->>'id' = ${d.variantId}
                  THEN jsonb_set(v, '{stock}', to_jsonb((v->>'stock')::int + ${d.quantity}))
                  ELSE v END
              )
              FROM jsonb_array_elements(variants) v
            )
            WHERE id = ${d.productId}
          `);
        } catch (e) {
          console.error("[order rollback] failed for", d, e);
        }
      }
      throw err;
    }


    // Best-effort email — don't fail the order if SMTP errors
    try {
      const { sendEmail, renderOrderConfirmation, renderAdminNewOrder } = await import(
        "../email/mailer.server"
      );
      await sendEmail({
        to: me.email,
        subject: `Order confirmed · #${order.id.slice(0, 8).toUpperCase()}`,
        html: renderOrderConfirmation(order),
      });
      const adminTo = process.env.EMAIL_USER;
      if (adminTo) {
        await sendEmail({
          to: adminTo,
          subject: `New order · ${order.address.fullName} · ₹${order.total}`,
          html: renderAdminNewOrder({
            id: order.id,
            total: order.total,
            payment: order.payment,
            email: order.email,
            address: { fullName: order.address.fullName, phone: order.address.phone },
          }),
        });
      }
    } catch (err) {
      console.error("[order email] failed", err);
    }

    return order;
  });


export const listMyOrdersFn = createServerFn({ method: "GET" }).handler(async (): Promise<OrderDTO[]> => {
  const { requireUser } = await import("../auth/session.server");
  const me = await requireUser();
  const { getDb } = await import("@/db/client.server");
  const { orders } = await import("@/db/schema");
  const rows = await getDb()
    .select()
    .from(orders)
    .where(eq(orders.userId, me.id))
    .orderBy(desc(orders.createdAt));
  return rows.map(rowToOrder);
});

export const getOrderFn = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<OrderDTO | null> => {
    const { requireUser } = await import("../auth/session.server");
    const me = await requireUser();
    const { getDb } = await import("@/db/client.server");
    const { orders } = await import("@/db/schema");
    const [row] = await getDb().select().from(orders).where(eq(orders.id, data.id)).limit(1);
    if (!row) return null;
    if (row.userId !== me.id && !me.isAdmin) return null;
    return rowToOrder(row);
  });

export const listAllOrdersAdminFn = createServerFn({ method: "GET" }).handler(async (): Promise<OrderDTO[]> => {
  const { requireAdmin } = await import("../auth/session.server");
  await requireAdmin();
  const { getDb } = await import("@/db/client.server");
  const { orders } = await import("@/db/schema");
  const rows = await getDb().select().from(orders).orderBy(desc(orders.createdAt));
  return rows.map(rowToOrder);
});

export const setOrderStatusAdminFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(["placed", "paid", "shipped", "delivered", "cancelled"]) }).parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { requireAdmin } = await import("../auth/session.server");
    await requireAdmin();
    const { getDb } = await import("@/db/client.server");
    const { orders } = await import("@/db/schema");
    await getDb().update(orders).set({ status: data.status }).where(eq(orders.id, data.id));
    return { ok: true };
  });
