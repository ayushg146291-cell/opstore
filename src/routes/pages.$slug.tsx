import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/store/ComingSoon";

const titles: Record<string, { title: string; description: string }> = {
  about: { title: "Our story", description: "OPstore is a small fashion house working with family-owned ateliers." },
  contact: { title: "Contact us", description: "Reach our team — Monday to Friday, 9 to 6 CET." },
  privacy: { title: "Privacy policy", description: "How we handle your data." },
  refunds: { title: "Returns & refunds", description: "30-day returns, free within the EU and US." },
  terms: { title: "Terms of service", description: "The terms that apply to your use of OPstore." },
  shipping: { title: "Shipping", description: "Carbon-neutral worldwide shipping options." },
};

export const Route = createFileRoute("/pages/$slug")({
  head: ({ params }) => {
    const t = titles[params.slug];
    return {
      meta: [
        { title: t ? `${t.title} — OPstore` : "OPstore" },
        { name: "description", content: t?.description ?? "OPstore" },
      ],
    };
  },
  component: () => {
    const { slug } = Route.useParams();
    const t = titles[slug] ?? { title: slug, description: "" };
    return <ComingSoon eyebrow="Info" title={t.title} description={`${t.description} — Full CMS-driven copy ships in a later phase.`} />;
  },
});
