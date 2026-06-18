import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/store/ComingSoon";

export const Route = createFileRoute("/blog")({
  head: () => ({
    meta: [
      { title: "Journal — OPstore" },
      {
        name: "description",
        content:
          "The OPstore Journal — editorial features, atelier visits, and notes on slow-wardrobe fashion from our team in Mumbai.",
      },
      { property: "og:title", content: "Journal — OPstore" },
      {
        property: "og:description",
        content: "Editorial features, atelier visits, and notes on slow-wardrobe fashion.",
      },
      { property: "og:url", content: "https://opstore.lovable.app/blog" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://opstore.lovable.app/blog" }],
  }),
  component: () => (
    <ComingSoon eyebrow="Journal" title="The OPstore journal" description="Editorial features and atelier stories are coming soon." />
  ),
});
