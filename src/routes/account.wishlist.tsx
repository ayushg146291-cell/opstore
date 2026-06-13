import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/store/ComingSoon";

export const Route = createFileRoute("/account/wishlist")({
  head: () => ({ meta: [{ title: "Wishlist — OPstore" }] }),
  component: () => (
    <ComingSoon eyebrow="Wishlist" title="Your saved pieces" description="Wishlist UI ships alongside the account area." />
  ),
});
