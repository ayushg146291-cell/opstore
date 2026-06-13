import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { DEFAULT_CURRENCY, DEFAULT_COUNTRY } from "@/lib/format";

export const Route = createFileRoute("/admin/settings")({
  component: AdminSettings,
});

function AdminSettings() {
  const [storeName, setStoreName] = useState("OPstore");
  const [supportEmail, setSupportEmail] = useState("support@opstore.in");
  const [freeShip, setFreeShip] = useState(4999);

  return (
    <div className="space-y-8 max-w-2xl">
      <header>
        <span className="eyebrow text-accent">Configuration</span>
        <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Settings</h1>
      </header>

      <form
        onSubmit={(e) => { e.preventDefault(); toast.success("Settings saved"); }}
        className="space-y-5 rounded-lg border border-hairline p-6"
      >
        <Field label="Store name" value={storeName} onChange={setStoreName} />
        <Field label="Support email" value={supportEmail} onChange={setSupportEmail} type="email" />
        <Field label="Free-shipping threshold (₹)" value={String(freeShip)} onChange={(v) => setFreeShip(Number(v) || 0)} type="number" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Currency" value={DEFAULT_CURRENCY} onChange={() => {}} readOnly />
          <Field label="Country" value={DEFAULT_COUNTRY} onChange={() => {}} readOnly />
        </div>
        <button className="rounded-full bg-foreground px-5 py-2.5 text-xs font-medium text-canvas">Save</button>
      </form>
    </div>
  );
}

function Field({
  label, value, onChange, type = "text", readOnly,
}: { label: string; value: string; onChange: (v: string) => void; type?: string; readOnly?: boolean }) {
  return (
    <label className="block">
      <span className="eyebrow mb-1.5 block">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        readOnly={readOnly}
        className="w-full rounded-md border border-hairline bg-canvas px-3 py-2.5 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
      />
    </label>
  );
}
