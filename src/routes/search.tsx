import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/store/ComingSoon";

export const Route = createFileRoute("/search")({
  head: () => ({ meta: [{ title: "Search — OPstore" }] }),
  component: () => (
    <ComingSoon eyebrow="Search" title="Search & filter is coming" description="Full search with filters lands with the storefront catalog in the next phase." />
  ),
});
