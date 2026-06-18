import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/store/ComingSoon";

const titles: Record<string, { title: string; description: string }> = {
  about: { title: "Our story", description: "OPstore is an India-based fashion house working with family-owned ateliers." },
  contact: { title: "Contact us", description: "Reach our team in Mumbai — Monday to Saturday, 10am to 7pm IST." },
  privacy: { title: "Privacy policy", description: "How we handle your data, in line with Indian data protection laws." },
  refunds: { title: "Returns & refunds", description: "Easy 30-day returns across India, free pickup in most pincodes." },
  terms: { title: "Terms of service", description: "The terms that apply to your use of OPstore." },
  shipping: { title: "Shipping", description: "Fast shipping across India with cash on delivery available." },
};

export const Route = createFileRoute("/pages/$slug")({
  head: ({ params }) => {
    const t = titles[params.slug];
    const title = t ? `${t.title} — OPstore` : "OPstore";
    const description = t?.description ?? "Information about OPstore — premium considered fashion shipped across India.";
    const url = `https://opstore.lovable.app/pages/${params.slug}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "article" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: () => {
    const { slug } = Route.useParams();
    const t = titles[slug] ?? { title: slug, description: "" };
    return <ComingSoon eyebrow="Info" title={t.title} description={`${t.description} — Full CMS-driven copy ships in a later phase.`} />;
  },
});
