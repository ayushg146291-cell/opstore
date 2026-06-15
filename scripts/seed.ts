import "dotenv/config";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import bcrypt from "bcryptjs";
import * as schema from "../src/db/schema";
import { products as seedProducts, categories as seedCategories } from "../src/lib/data/seed";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing");
  const sql = neon(url);
  const db = drizzle(sql, { schema });

  console.log("🌱 Clearing existing data...");
  await db.delete(schema.wishlists);
  await db.delete(schema.reviews);
  await db.delete(schema.orders);
  await db.delete(schema.addresses);
  await db.delete(schema.products);
  await db.delete(schema.categories);
  await db.delete(schema.promos);
  await db.delete(schema.users);

  console.log("🌱 Seeding categories...");
  await db.insert(schema.categories).values(
    seedCategories.map((c) => ({
      slug: c.slug,
      audience: c.audience,
      name: c.name,
    })),
  );

  console.log(`🌱 Seeding ${seedProducts.length} products...`);
  await db.insert(schema.products).values(
    seedProducts.map((p) => ({
      slug: p.slug,
      name: p.name,
      audience: p.audience,
      category: p.category,
      price: p.price,
      compareAt: p.compareAt ?? null,
      currency: p.currency,
      description: p.description,
      material: p.material,
      fit: p.fit,
      images: p.images,
      variants: p.variants,
      rating: Math.round(p.rating * 10),
      reviewCount: p.reviewCount,
      badges: p.badges ?? null,
    })),
  );

  console.log("🌱 Seeding admin user...");
  const adminHash = await bcrypt.hash("admin123", 10);
  await db.insert(schema.users).values({
    email: "admin@opstore.in",
    passwordHash: adminHash,
    name: "Admin",
    isAdmin: true,
  });

  console.log("🌱 Seeding promo codes...");
  await db.insert(schema.promos).values([
    { code: "WELCOME10", discountPercent: 10, active: true },
    { code: "FESTIVE20", discountPercent: 20, active: true },
  ]);

  console.log("✅ Seed complete");
  console.log("   Admin login: admin@opstore.in / admin123");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
