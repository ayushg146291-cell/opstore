import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { productsApi } from "@/lib/api/products";
import { formatPrice } from "@/lib/format";
import { uploadImageToCloudinary } from "@/lib/cloudinary/upload";
import { createProductFn, deleteProductFn } from "@/lib/api/admin-products.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/products")({
  component: AdminProducts,
});

function AdminProducts() {
  const [q, setQ] = useState("");
  const [aud, setAud] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const { data: products = [] } = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => productsApi.list(),
  });

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (aud !== "all" && p.audience !== aud) return false;
      if (q && !p.name.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [q, aud, products]);

  async function onDelete(id: string) {
    if (!confirm("Delete this product?")) return;
    try {
      await deleteProductFn({ data: { id } });
      qc.invalidateQueries({ queryKey: ["products"] });
      toast.success("Product deleted");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to delete");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="eyebrow text-accent">Catalog</span>
          <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Products</h1>
          <p className="mt-1 text-xs text-muted-foreground">{filtered.length} of {products.length} products</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="rounded-full bg-foreground px-4 py-2 text-xs font-medium text-canvas"
        >
          + New product
        </button>
      </header>

      <div className="flex flex-wrap gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search products…"
          className="rounded-full border border-hairline bg-canvas px-4 py-2 text-sm focus:border-foreground focus:outline-none"
        />
        <select
          value={aud}
          onChange={(e) => setAud(e.target.value)}
          className="rounded-full border border-hairline bg-canvas px-4 py-2 text-sm"
        >
          <option value="all">All audiences</option>
          <option value="women">Women</option>
          <option value="men">Men</option>
          <option value="kids">Kids</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-hairline">
        <table className="w-full text-sm">
          <thead className="bg-secondary text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-5 py-3">Product</th>
              <th className="px-5 py-3">Audience</th>
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3 text-right">Stock</th>
              <th className="px-5 py-3 text-right">Price</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {filtered.map((p) => {
              const stock = p.variants.reduce((n, v) => n + v.stock, 0);
              return (
                <tr key={p.id} className="hover:bg-secondary/30">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="size-10 overflow-hidden rounded-md bg-secondary">
                        <img src={p.images[0]} alt={p.name} className="size-full object-cover" />
                      </div>
                      <div>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.slug}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 capitalize">{p.audience}</td>
                  <td className="px-5 py-3 capitalize">{p.category}</td>
                  <td className="px-5 py-3 text-right">{stock}</td>
                  <td className="px-5 py-3 text-right font-medium">{formatPrice(p.price)}</td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => onDelete(p.id)}
                      className="text-xs text-muted-foreground hover:text-destructive"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {open ? <NewProductDialog onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function NewProductDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    audience: "women" as "women" | "men" | "kids",
    category: "",
    price: 0,
    compareAt: 0,
    description: "",
    material: "",
    fit: "",
    size: "M",
    color: "Black",
    colorHex: "#000000",
    stock: 10,
  });
  const [images, setImages] = useState<string[]>([]);

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = await Promise.all(files.map((f) => uploadImageToCloudinary(f)));
      setImages((s) => [...s, ...urls]);
    } catch (err: any) {
      toast.error(err?.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!images.length) {
      toast.error("Please upload at least one image");
      return;
    }
    setBusy(true);
    try {
      const slug = form.slug || form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      await createProductFn({
        data: {
          slug,
          name: form.name,
          audience: form.audience,
          category: form.category,
          price: Number(form.price),
          compareAt: form.compareAt ? Number(form.compareAt) : undefined,
          currency: "INR",
          description: form.description,
          material: form.material,
          fit: form.fit,
          images,
          variants: [
            {
              id: `${slug}-${form.size}-${form.color}`.toLowerCase(),
              size: form.size,
              color: form.color,
              colorHex: form.colorHex,
              stock: Number(form.stock),
            },
          ],
        },
      });
      qc.invalidateQueries({ queryKey: ["products"] });
      toast.success("Product created");
      onClose();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to create product");
    } finally {
      setBusy(false);
    }
  }

  function bind<K extends keyof typeof form>(k: K) {
    return {
      value: form[k] as any,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        setForm((s) => ({ ...s, [k]: e.target.value as any })),
    };
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={onSubmit}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-canvas p-6 shadow-2xl"
      >
        <h2 className="text-xl font-semibold tracking-tight">New product</h2>
        <p className="mt-1 text-xs text-muted-foreground">Images upload directly to Cloudinary.</p>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <Field label="Name"><input required {...bind("name")} className={inputCls} /></Field>
          <Field label="Slug (optional)"><input {...bind("slug")} placeholder="auto-from-name" className={inputCls} /></Field>
          <Field label="Audience">
            <select {...bind("audience")} className={inputCls}>
              <option value="women">Women</option>
              <option value="men">Men</option>
              <option value="kids">Kids</option>
            </select>
          </Field>
          <Field label="Category"><input required {...bind("category")} placeholder="tops" className={inputCls} /></Field>
          <Field label="Price (₹)"><input type="number" required {...bind("price")} className={inputCls} /></Field>
          <Field label="Compare-at (₹)"><input type="number" {...bind("compareAt")} className={inputCls} /></Field>
          <Field label="Material"><input required {...bind("material")} className={inputCls} /></Field>
          <Field label="Fit"><input required {...bind("fit")} className={inputCls} /></Field>
        </div>

        <Field label="Description" className="mt-3">
          <textarea required {...bind("description")} rows={3} className={inputCls} />
        </Field>

        <div className="mt-4 rounded-lg border border-hairline p-3">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Initial variant</div>
          <div className="mt-2 grid gap-3 md:grid-cols-4">
            <Field label="Size"><input required {...bind("size")} className={inputCls} /></Field>
            <Field label="Color"><input required {...bind("color")} className={inputCls} /></Field>
            <Field label="Hex"><input required {...bind("colorHex")} className={inputCls} /></Field>
            <Field label="Stock"><input type="number" required {...bind("stock")} className={inputCls} /></Field>
          </div>
        </div>

        <div className="mt-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Images</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {images.map((u) => (
              <div key={u} className="relative size-20 overflow-hidden rounded-md bg-secondary">
                <img src={u} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((s) => s.filter((x) => x !== u))}
                  className="absolute right-0 top-0 bg-black/60 px-1 text-[10px] text-white"
                >×</button>
              </div>
            ))}
            <label className="grid size-20 cursor-pointer place-items-center rounded-md border border-dashed border-hairline text-xs text-muted-foreground hover:border-foreground">
              {uploading ? "…" : "+ Add"}
              <input type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
            </label>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full border border-hairline px-4 py-2 text-xs">Cancel</button>
          <button
            type="submit"
            disabled={busy || uploading}
            className="rounded-full bg-foreground px-4 py-2 text-xs font-medium text-canvas disabled:opacity-50"
          >
            {busy ? "Creating…" : "Create product"}
          </button>
        </div>
      </form>
    </div>
  );
}

const inputCls = "w-full rounded-md border border-hairline bg-canvas px-3 py-2 text-sm focus:border-foreground focus:outline-none";

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
