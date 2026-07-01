import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uuid,
  serial,
  uniqueIndex,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";

export const audienceEnum = pgEnum("audience", ["women", "men", "kids"]);
export const orderStatusEnum = pgEnum("order_status", [
  "placed",
  "paid",
  "shipped",
  "delivered",
  "cancelled",
]);
export const paymentMethodEnum = pgEnum("payment_method", ["cod", "upi", "card"]);

// ============ USERS ============
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    isAdmin: boolean("is_admin").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    emailIdx: uniqueIndex("users_email_idx").on(t.email),
  }),
);

// ============ CATEGORIES ============
export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    audience: audienceEnum("audience").notNull(),
    name: text("name").notNull(),
  },
  (t) => ({
    audSlug: uniqueIndex("categories_audience_slug_idx").on(t.audience, t.slug),
  }),
);

// ============ PRODUCTS ============
export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    audience: audienceEnum("audience").notNull(),
    category: text("category").notNull(),
    price: integer("price").notNull(), // INR paise-free integer (₹)
    compareAt: integer("compare_at"),
    currency: text("currency").notNull().default("INR"),
    description: text("description").notNull(),
    material: text("material").notNull(),
    fit: text("fit").notNull(),
    images: jsonb("images").$type<string[]>().notNull(),
    variants: jsonb("variants")
      .$type<{ id: string; size: string; color: string; colorHex: string; stock: number }[]>()
      .notNull(),
    rating: integer("rating").notNull().default(45), // x10 -> 4.5
    reviewCount: integer("review_count").notNull().default(0),
    badges: jsonb("badges").$type<string[]>(),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    aiKeywords: text("ai_keywords"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    slugIdx: uniqueIndex("products_slug_idx").on(t.slug),
    audIdx: index("products_audience_idx").on(t.audience),
  }),
);

// ============ ADDRESSES ============
export const addresses = pgTable("addresses", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  line1: text("line1").notNull(),
  line2: text("line2"),
  city: text("city").notNull(),
  state: text("state").notNull(),
  postalCode: text("postal_code").notNull(),
  country: text("country").notNull().default("India"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============ ORDERS ============
export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  status: orderStatusEnum("status").notNull().default("placed"),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  subtotal: integer("subtotal").notNull(),
  shipping: integer("shipping").notNull(),
  total: integer("total").notNull(),
  currency: text("currency").notNull().default("INR"),
  shippingAddress: jsonb("shipping_address").notNull(),
  items: jsonb("items")
    .$type<
      {
        productId: string;
        variantId: string;
        name: string;
        slug: string;
        image: string;
        size: string;
        color: string;
        price: number;
        quantity: number;
      }[]
    >()
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============ REVIEWS ============
export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  author: text("author").notNull(),
  rating: integer("rating").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============ WISHLISTS ============
export const wishlists = pgTable(
  "wishlists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniq: uniqueIndex("wishlists_user_product_idx").on(t.userId, t.productId),
  }),
);

// ============ PROMOS ============
export const promos = pgTable("promos", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  discountPercent: integer("discount_percent").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
