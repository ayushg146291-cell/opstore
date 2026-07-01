import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { adminListReviewsFn, adminModerateReviewFn } from "@/lib/api/reviews.functions";
import { Stars } from "@/components/store/Stars";

export const Route = createFileRoute("/admin/reviews")({
  component: AdminReviews,
});

type Tab = "pending" | "approved" | "rejected" | "all";

function AdminReviews() {
  const [tab, setTab] = useState<Tab>("pending");
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["admin-reviews", tab],
    queryFn: () => adminListReviewsFn({ data: { status: tab } }),
  });

  async function moderate(id: string, status: "approved" | "rejected") {
    try {
      await adminModerateReviewFn({ data: { id, status } });
      qc.invalidateQueries({ queryKey: ["admin-reviews"] });
      toast.success(status === "approved" ? "Approved" : "Rejected");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed");
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <span className="eyebrow text-accent">Moderation</span>
        <h1 className="mt-2 font-serif text-3xl tracking-tight">Reviews</h1>
        <p className="mt-1 text-xs text-muted-foreground">{data.length} {tab} review{data.length === 1 ? "" : "s"}</p>
      </header>

      <div className="flex gap-2">
        {(["pending", "approved", "rejected", "all"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium capitalize transition-colors ${tab === t ? "bg-foreground text-canvas" : "border border-hairline text-muted-foreground hover:text-foreground"}`}
          >{t}</button>
        ))}
      </div>

      {data.length === 0 ? (
        <p className="rounded-xl border border-dashed border-hairline p-10 text-center text-sm text-muted-foreground">Nothing here.</p>
      ) : (
        <ul className="grid gap-4">
          {data.map((r) => (
            <li key={r.id} className="rounded-xl border border-hairline bg-surface p-5 animate-fade-in">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Stars value={r.rating} size={13} />
                    <span className="text-xs text-muted-foreground">by {r.author} · {new Date(r.createdAt).toLocaleDateString("en-IN")}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${r.status === "approved" ? "bg-green-500/10 text-green-700" : r.status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-accent/10 text-accent"}`}>
                      {r.status}
                    </span>
                  </div>
                  {r.title && <p className="mt-2 text-sm font-semibold">{r.title}</p>}
                  <p className="mt-1 text-sm text-foreground/80">{r.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">Product: {r.productId}</p>
                  {r.images && r.images.length > 0 && (
                    <div className="mt-3 flex gap-2">
                      {r.images.map((u) => (
                        <a key={u} href={u} target="_blank" rel="noreferrer" className="block size-14 overflow-hidden rounded-md bg-secondary">
                          <img src={u} alt="" className="size-full object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  {r.status !== "approved" && (
                    <button onClick={() => moderate(r.id, "approved")} className="rounded-full bg-foreground px-3 py-1.5 text-xs font-medium text-canvas">Approve</button>
                  )}
                  {r.status !== "rejected" && (
                    <button onClick={() => moderate(r.id, "rejected")} className="rounded-full border border-hairline px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-destructive">Reject</button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
