import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, X, Loader2 } from "lucide-react";
import {
  listApprovedReviewsFn,
  canReviewProductFn,
  createReviewFn,
} from "@/lib/api/reviews.functions";
import { uploadImageToCloudinary } from "@/lib/cloudinary/upload";
import { Stars } from "./Stars";
import { cn } from "@/lib/utils";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });
}

export function ReviewsSection({ productId }: { productId: string }) {
  const [open, setOpen] = useState(false);
  const { data } = useQuery({
    queryKey: ["reviews", productId],
    queryFn: () => listApprovedReviewsFn({ data: { productId } }),
  });
  const { data: eligibility } = useQuery({
    queryKey: ["reviews", productId, "can"],
    queryFn: () => canReviewProductFn({ data: { productId } }),
  });

  const items = data?.items ?? [];
  const avg = data?.average ?? 0;
  const count = data?.count ?? 0;
  const dist = data?.distribution ?? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  return (
    <section className="mt-24 border-t border-hairline pt-16">
      <div className="mb-10 grid gap-10 md:grid-cols-[280px_1fr] md:gap-16">
        <div>
          <span className="eyebrow text-accent">Reviews</span>
          <h2 className="mt-2 font-serif text-3xl tracking-tight md:text-4xl">What buyers say</h2>
          <div className="mt-6 flex items-center gap-3">
            <span className="text-4xl font-semibold tracking-tighter">{avg.toFixed(1)}</span>
            <div>
              <Stars value={avg} size={16} />
              <p className="mt-1 text-xs text-muted-foreground">{count} verified review{count === 1 ? "" : "s"}</p>
            </div>
          </div>
          {eligibility?.eligible ? (
            <button
              onClick={() => setOpen(true)}
              className="mt-6 rounded-full bg-foreground px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-canvas transition-transform hover:-translate-y-0.5"
            >
              Write a review
            </button>
          ) : eligibility?.reason ? (
            <p className="mt-6 text-xs text-muted-foreground">{eligibility.reason}</p>
          ) : null}
        </div>

        <div>
          <div className="space-y-2">
            {[5, 4, 3, 2, 1].map((n) => {
              const pct = count ? (dist[n as 1 | 2 | 3 | 4 | 5] / count) * 100 : 0;
              return (
                <div key={n} className="flex items-center gap-3 text-xs">
                  <span className="w-6 text-muted-foreground">{n}★</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-8 text-right text-muted-foreground tabular-nums">{dist[n as 1 | 2 | 3 | 4 | 5]}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-hairline p-10 text-center text-sm text-muted-foreground">
          No reviews yet — be the first once you've received your order.
        </p>
      ) : (
        <ul className="grid gap-6 md:grid-cols-2">
          {items.map((r) => (
            <li key={r.id} className="rounded-xl border border-hairline bg-surface p-6 animate-fade-in">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold uppercase">
                    {r.author.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{r.author}</p>
                    <p className="text-[11px] text-muted-foreground">{formatDate(r.createdAt)} · Verified buyer</p>
                  </div>
                </div>
                <Stars value={r.rating} size={13} />
              </div>
              {r.title && <p className="mt-4 text-sm font-semibold">{r.title}</p>}
              <p className={cn("text-sm leading-relaxed text-foreground/80", r.title ? "mt-1" : "mt-4")}>{r.body}</p>
              {r.images && r.images.length > 0 && (
                <div className="mt-4 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {r.images.map((src) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer" className="block size-20 shrink-0 overflow-hidden rounded-md bg-secondary">
                      <img src={src} alt="Review" className="size-full object-cover" loading="lazy" />
                    </a>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {open && <ReviewFormDialog productId={productId} onClose={() => setOpen(false)} />}
    </section>
  );
}

function ReviewFormDialog({ productId, onClose }: { productId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, 6 - images.length);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = await Promise.all(files.map((f) => uploadImageToCloudinary(f, "reviews")));
      setImages((s) => [...s, ...urls]);
    } catch (err: any) {
      toast.error(err?.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (body.trim().length < 4) {
      toast.error("Please write a few words about your experience.");
      return;
    }
    setBusy(true);
    try {
      await createReviewFn({ data: { productId, rating, title: title.trim(), body: body.trim(), images } });
      toast.success("Thanks — your review is pending approval.");
      qc.invalidateQueries({ queryKey: ["reviews", productId] });
      onClose();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to submit review");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 animate-fade-in" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-canvas p-6 shadow-2xl animate-scale-in"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="eyebrow text-accent">Feedback</span>
            <h3 className="mt-1 font-serif text-2xl tracking-tight">Share your experience</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-muted-foreground hover:bg-secondary" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="mb-2 block text-xs font-medium">Your rating</label>
            <Stars value={rating} size={26} onChange={setRating} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium" htmlFor="review-title">Title (optional)</label>
            <input
              id="review-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm focus:border-foreground focus:outline-none"
              placeholder="Runs true to size and looks great"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium" htmlFor="review-body">Your review</label>
            <textarea
              id="review-body"
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              maxLength={2000}
              className="w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm focus:border-foreground focus:outline-none"
              placeholder="How does it fit, feel, and wear?"
            />
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-medium">
              <span>Photos (optional, up to 6)</span>
              <span className="text-muted-foreground">{images.length}/6</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {images.map((u) => (
                <div key={u} className="relative size-16 overflow-hidden rounded-md bg-secondary">
                  <img src={u} alt="" className="size-full object-cover" />
                  <button type="button" onClick={() => setImages((s) => s.filter((x) => x !== u))} className="absolute right-0 top-0 bg-black/60 px-1 text-[10px] text-white" aria-label="Remove">
                    ×
                  </button>
                </div>
              ))}
              {images.length < 6 && (
                <label className="grid size-16 cursor-pointer place-items-center rounded-md border border-dashed border-hairline text-xs text-muted-foreground transition-colors hover:border-foreground">
                  {uploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
                  <input type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
                </label>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full border border-hairline px-4 py-2 text-xs">Cancel</button>
          <button type="submit" disabled={busy || uploading} className="rounded-full bg-foreground px-5 py-2 text-xs font-semibold uppercase tracking-widest text-canvas disabled:opacity-50">
            {busy ? "Submitting…" : "Post review"}
          </button>
        </div>
      </form>
    </div>
  );
}
