import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { eq, desc, inArray } from "drizzle-orm";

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

const placeSchema = z.object({
  email: z.string().email(),
  payment: z.enum(["cod", "upi", "card"]),
  subtotal: z.number().int().nonnegative(),
  shipping: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  address: z.object({
    fullName: z.string().min(1),
    phone: z.string().min(1),
    line1: z.string().min(1),
    line2: z.string().optional(),
    city: z.string().min(1),
    state: z.string().min(1),
    pincode: z.string().min(1),
    country: z.string().min(1),
  }),
  lines: z
    .array(
      z.object({
        productId: z.string(),
        variantId: z.string(),
        slug: z.string(),
        name: z.string(),
        image: z.string(),
        color: z.string(),
        size: z.string(),
        price: z.number().int().nonnegative(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1),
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
    const me = await requireUser();
    const { getDb } = await import("@/db/client.server");
    const { orders } = await import("@/db/schema");
    const db = getDb();
    const [row] = await db
      .insert(orders)
      .values({
        userId: me.id,
        status: "placed",
        paymentMethod: data.payment,
        subtotal: data.subtotal,
        shipping: data.shipping,
        total: data.total,
        currency: "INR",
        shippingAddress: { ...data.address, email: data.email },
        items: data.lines,
      })
      .returning();
    const order = rowToOrder(row);

    // Best-effort email — don't fail the order if SMTP errors
    try {
      const { sendEmail, renderOrderConfirmation, renderAdminNewOrder } = await import(
        "../email/mailer.server"
      );
      await sendEmail({
        to: data.email,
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
