import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

const BASE_URL = "https://opstore.lovable.app";

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
  lastmod?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const staticEntries: SitemapEntry[] = [
          { path: "/", changefreq: "weekly", priority: "1.0" },
          { path: "/c/women", changefreq: "daily", priority: "0.9" },
          { path: "/c/men", changefreq: "daily", priority: "0.9" },
          { path: "/c/kids", changefreq: "daily", priority: "0.9" },
          { path: "/search", changefreq: "weekly", priority: "0.5" },
          { path: "/blog", changefreq: "weekly", priority: "0.5" },
          { path: "/pages/about", changefreq: "monthly", priority: "0.4" },
          { path: "/pages/contact", changefreq: "monthly", priority: "0.4" },
          { path: "/pages/shipping", changefreq: "monthly", priority: "0.4" },
          { path: "/pages/refunds", changefreq: "monthly", priority: "0.4" },
          { path: "/pages/privacy", changefreq: "yearly", priority: "0.3" },
          { path: "/pages/terms", changefreq: "yearly", priority: "0.3" },
        ];

        let productEntries: SitemapEntry[] = [];
        try {
          const { getDb } = await import("@/db/client.server");
          const { products } = await import("@/db/schema");
          const rows = await getDb().select({ slug: products.slug, createdAt: products.createdAt }).from(products);
          productEntries = rows.map((r) => ({
            path: `/p/${r.slug}`,
            changefreq: "weekly" as const,
            priority: "0.8",
            lastmod: r.createdAt.toISOString(),
          }));
        } catch (err) {
          console.error("[sitemap] failed to load products", err);
        }

        const entries = [...staticEntries, ...productEntries];
        const urls = entries.map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
