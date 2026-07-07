import { neon } from "@neondatabase/serverless";

let _ensured = false;

function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured");
  return neon(url);
}

/**
 * Lazy, idempotent schema extensions on top of the drizzle migrations.
 * Adds SEO/tag columns to products and expands reviews for images,
 * verified-purchase links, and admin moderation status.
 */
export async function ensureExtraSchema() {
  if (_ensured) return;
  const s = sql();

  // --- Products: AI-generated SEO + tags ---
  await s`ALTER TABLE products ADD COLUMN IF NOT EXISTS tags jsonb DEFAULT '[]'::jsonb NOT NULL`;
  await s`ALTER TABLE products ADD COLUMN IF NOT EXISTS seo_title text`;
  await s`ALTER TABLE products ADD COLUMN IF NOT EXISTS seo_description text`;
  await s`ALTER TABLE products ADD COLUMN IF NOT EXISTS ai_keywords text`;

  // --- Reviews: images, order link, status, updated_at ---
  await s`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS order_id uuid`;
  await s`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS images jsonb DEFAULT '[]'::jsonb NOT NULL`;
  await s`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending' NOT NULL`;
  await s`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now() NOT NULL`;
  // title used to be NOT NULL — allow empty going forward
  await s`ALTER TABLE reviews ALTER COLUMN title DROP NOT NULL`;
  await s`CREATE INDEX IF NOT EXISTS reviews_product_status_idx ON reviews(product_id, status)`;
  await s`CREATE INDEX IF NOT EXISTS reviews_user_idx ON reviews(user_id)`;

  // --- Orders: idempotency key to prevent duplicate submits ---
  await s`ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key text`;
  await s`CREATE UNIQUE INDEX IF NOT EXISTS orders_user_idem_idx ON orders(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL`;

  _ensured = true;
}
