import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/store/ComingSoon";

export const Route = createFileRoute("/account/")({
  head: () => ({ meta: [{ title: "Account — OPstore" }] }),
  component: () => (
    <ComingSoon eyebrow="Account" title="Account area" description="Orders, addresses, wishlist, and settings ship in the customer-account phase." />
  ),
});
