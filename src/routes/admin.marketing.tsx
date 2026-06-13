import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

interface Promo { code: string; discount: number; active: boolean }

export const Route = createFileRoute("/admin/marketing")({
  component: AdminMarketing,
});

function AdminMarketing() {
  const [promos, setPromos] = useState<Promo[]>([
    { code: "WELCOME10", discount: 10, active: true },
    { code: "FESTIVE25", discount: 25, active: true },
    { code: "SUMMER15", discount: 15, active: false },
  ]);
  const [code, setCode] = useState("");
  const [disc, setDisc] = useState(10);

  return (
    <div className="space-y-8">
      <header>
        <span className="eyebrow text-accent">Growth</span>
        <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Marketing</h1>
      </header>

      <section className="grid md:grid-cols-2 gap-6">
        <div className="rounded-lg border border-hairline p-6">
          <h2 className="text-sm font-semibold mb-4">Discount codes</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!code) return;
              setPromos([{ code: code.toUpperCase(), discount: disc, active: true }, ...promos]);
              setCode("");
              toast.success("Promo created");
            }}
            className="mb-4 flex gap-2"
          >
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="CODE"
              className="flex-1 rounded-md border border-hairline px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={disc}
              onChange={(e) => setDisc(Number(e.target.value))}
              className="w-20 rounded-md border border-hairline px-3 py-2 text-sm"
            />
            <button className="rounded-full bg-foreground px-4 py-2 text-xs text-canvas">Add</button>
          </form>
          <ul className="divide-y divide-hairline text-sm">
            {promos.map((p) => (
              <li key={p.code} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-mono font-medium">{p.code}</div>
                  <div className="text-xs text-muted-foreground">{p.discount}% off</div>
                </div>
                <button
                  onClick={() => setPromos(promos.map((x) => x.code === p.code ? { ...x, active: !x.active } : x))}
                  className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wider ${p.active ? "bg-accent/10 text-accent" : "bg-secondary text-muted-foreground"}`}
                >
                  {p.active ? "Active" : "Paused"}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-hairline p-6">
          <h2 className="text-sm font-semibold mb-4">Email campaigns</h2>
          <p className="text-sm text-muted-foreground">
            Connect an email provider to send newsletters and abandoned-cart reminders.
          </p>
          <button
            onClick={() => toast.info("Email provider integration coming soon")}
            className="mt-4 rounded-full border border-hairline px-4 py-2 text-xs hover:bg-secondary"
          >
            Connect provider
          </button>
        </div>
      </section>
    </div>
  );
}
