import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/store/ComingSoon";

export const Route = createFileRoute("/c/$audience")({
  head: ({ params }) => ({
    meta: [
      { title: `${cap(params.audience)} — OPstore` },
      { name: "description", content: `Shop the ${params.audience} collection at OPstore.` },
    ],
  }),
  component: () => {
    const { audience } = Route.useParams();
    return (
      <ComingSoon
        eyebrow={`${cap(audience)} collection`}
        title="The category listing is coming next"
        description="The filter rail, sort, and product grid for this collection ships in Phase 1.2 — the storefront catalog."
      />
    );
  },
});

function cap(s: string) {
  return s[0].toUpperCase() + s.slice(1);
}
