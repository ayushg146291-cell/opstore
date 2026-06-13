import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/store/ComingSoon";

export const Route = createFileRoute("/blog")({
  head: () => ({ meta: [{ title: "Journal — OPstore" }] }),
  component: () => (
    <ComingSoon eyebrow="Journal" title="The OPstore journal" description="Editorial features and atelier stories are coming soon." />
  ),
});
