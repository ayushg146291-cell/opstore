import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { useAuth } from "@/lib/api/auth";
import { useAddresses } from "@/lib/api/addresses";
import { DEFAULT_COUNTRY } from "@/lib/format";
import { usePincodeLookup } from "@/lib/hooks/use-pincode-lookup";
import { clientFilters } from "@/lib/security/validation";
import { toast } from "sonner";
import type { Address } from "@/lib/api/orders";

export const Route = createFileRoute("/account/addresses")({
  head: () => ({
    meta: [
      { title: "Addresses — OPstore" },
      { name: "description", content: "Manage your saved shipping addresses for faster OPstore checkout across India." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AddressesPage,
});

const empty: Address = {
  fullName: "", phone: "", line1: "", line2: "",
  city: "", state: "", pincode: "", country: DEFAULT_COUNTRY,
};

function AddressesPage() {
  const user = useAuth((s) => s.user)!;
  const addresses = useAddresses((s) => s.addresses);
  const add = useAddresses((s) => s.add);
  const remove = useAddresses((s) => s.remove);
  const setDefault = useAddresses((s) => s.setDefault);

  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Address>(empty);
  const [saving, setSaving] = useState(false);

  const { info, status } = usePincodeLookup(draft.pincode);
  useEffect(() => {
    if (info) setDraft((d) => ({ ...d, city: info.city, state: info.state, country: info.country }));
  }, [info]);
  const locked = status === "ok" && !!info;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[6-9]\d{9}$/.test(draft.phone)) { toast.error("Enter a valid 10-digit mobile"); return; }
    if (!locked) { toast.error("Please enter a valid PIN code"); return; }
    setSaving(true);
    try {
      await add(user.id, draft, addresses.length === 0);
      setDraft(empty);
      setAdding(false);
      toast.success("Address saved");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Saved addresses</h2>
        <button
          onClick={() => setAdding(true)}
          className="rounded-full bg-foreground px-4 py-2 text-xs font-medium text-canvas hover:bg-foreground/90"
        >
          + Add address
        </button>
      </div>

      {addresses.length === 0 && !adding && (
        <div className="rounded-lg border border-hairline py-16 text-center text-sm text-muted-foreground">
          No saved addresses yet.
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        {addresses.map((a) => (
          <div key={a.id} className="rounded-lg border border-hairline p-5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-medium">{a.fullName}</div>
                {a.isDefault && (
                  <span className="mt-1 inline-block rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                    Default
                  </span>
                )}
              </div>
              <button
                onClick={() => void remove(a.id)}
                className="text-xs text-muted-foreground hover:text-destructive"
              >
                Remove
              </button>
            </div>
            <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
              {a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />
              {a.city}, {a.state} {a.pincode}<br />
              {a.country}<br />{a.phone}
            </p>
            {!a.isDefault && (
              <button
                onClick={() => void setDefault(user.id, a.id)}
                className="mt-3 text-xs underline text-muted-foreground hover:text-foreground"
              >
                Set as default
              </button>
            )}
          </div>
        ))}
      </div>

      {adding && (
        <form onSubmit={save} className="mt-4 rounded-lg border border-hairline p-6 space-y-3">
          <h3 className="text-sm font-semibold">New address</h3>
          <div className="grid grid-cols-2 gap-3">
            <I label="Full name" value={draft.fullName} onChange={(v) => setDraft({ ...draft, fullName: clientFilters.stripControl(v, 80) })} maxLength={80} autoComplete="name" />
            <I label="Mobile (10 digits)" value={draft.phone} onChange={(v) => setDraft({ ...draft, phone: clientFilters.digitsOnly(v, 10) })} maxLength={10} inputMode="numeric" pattern="[6-9][0-9]{9}" autoComplete="tel-national" />
            <I className="col-span-2" label="Address line 1" value={draft.line1} onChange={(v) => setDraft({ ...draft, line1: clientFilters.stripControl(v, 200) })} maxLength={200} autoComplete="address-line1" />
            <I className="col-span-2" label="Address line 2" value={draft.line2 ?? ""} onChange={(v) => setDraft({ ...draft, line2: clientFilters.stripControl(v, 200) })} required={false} maxLength={200} autoComplete="address-line2" />
            <I label="PIN code" value={draft.pincode} onChange={(v) => setDraft({ ...draft, pincode: clientFilters.digitsOnly(v, 6) })} maxLength={6} inputMode="numeric" pattern="[1-9][0-9]{5}" autoComplete="postal-code"
               hint={status === "loading" && draft.pincode.length === 6 ? "Looking up…" : status === "invalid" ? "PIN not recognised" : undefined} />
            <I label="Country" value={draft.country} onChange={() => {}} readOnly locked />
            <I label="City" value={draft.city} onChange={() => {}} readOnly locked />
            <I label="State" value={draft.state} onChange={() => {}} readOnly locked />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={saving} className="rounded-full bg-foreground px-5 py-2.5 text-xs font-medium text-canvas disabled:opacity-60">
              {saving ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => { setAdding(false); setDraft(empty); }} className="rounded-full border border-hairline px-5 py-2.5 text-xs">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

function I({
  label, value, onChange, required = true, className, maxLength, inputMode, pattern, autoComplete, readOnly, locked, hint,
}: {
  label: string; value: string; onChange: (v: string) => void; required?: boolean; className?: string;
  maxLength?: number; inputMode?: "numeric" | "text" | "email" | "tel"; pattern?: string; autoComplete?: string;
  readOnly?: boolean; locked?: boolean; hint?: string;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="eyebrow mb-1.5 flex items-center gap-1">
        {label}
        {locked && <Lock className="size-3 text-muted-foreground" />}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        maxLength={maxLength}
        inputMode={inputMode}
        pattern={pattern}
        autoComplete={autoComplete}
        readOnly={readOnly}
        tabIndex={readOnly ? -1 : undefined}
        className={`w-full rounded-md border border-hairline bg-canvas px-3 py-2.5 text-sm focus:border-foreground focus:outline-none ${readOnly ? "cursor-not-allowed bg-secondary/60 text-muted-foreground" : ""}`}
      />
      {hint && <span className="mt-1 block text-[11px] text-muted-foreground">{hint}</span>}
    </label>
  );
}
