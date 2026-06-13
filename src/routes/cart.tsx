import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/store/ComingSoon";

export const Route = createFileRoute("/cart")({
  head: () => ({ meta: [{ title: "Cart — OPstore" }] }),
  component: () => (
    <ComingSoon eyebrow="Cart" title="Your bag" description="The full cart and checkout flow ships in Phase 1.3." />
  ),
});
