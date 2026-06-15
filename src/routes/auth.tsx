import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { useAuth } from "@/lib/api/auth";
import { toast } from "sonner";

const search = z.object({ redirect: z.string().optional(), mode: z.enum(["login", "signup"]).optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Sign in — OPstore" },
      { name: "description", content: "Sign in or create your OPstore account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect, mode } = Route.useSearch();
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const login = useAuth((s) => s.login);
  const signup = useAuth((s) => s.signup);

  const [tab, setTab] = useState<"login" | "signup">(mode ?? "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  useEffect(() => {
    if (user) navigate({ to: redirect ?? "/account", replace: true });
  }, [user, redirect, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    console.log("[auth] onSubmit fired tab=", tab);
    try {
      const res = await (tab === "login" ? login({ email, password }) : signup({ email, password, name }));
      console.log("[auth] result", res);
      if (!res.ok) toast.error(res.error ?? "Something went wrong");
      else toast.success(tab === "login" ? "Welcome back" : "Account created");
    } catch (err) {
      console.error("[auth] handler threw", err);
      toast.error((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <StoreHeader />
      <main className="flex-1 grid place-items-center px-6 py-16">
        <div className="w-full max-w-sm rounded-lg border border-hairline bg-surface p-8">
          <span className="eyebrow text-accent">Account</span>
          <h1 className="mt-2 text-3xl font-semibold tracking-tighter">
            {tab === "login" ? "Welcome back" : "Create account"}
          </h1>

          <div className="mt-6 flex gap-1 rounded-full border border-hairline p-1 text-xs">
            {(["login", "signup"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-full py-2 font-medium transition-colors ${
                  tab === t ? "bg-foreground text-canvas" : "text-muted-foreground"
                }`}
              >
                {t === "login" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {tab === "signup" && (
              <Field label="Name" value={name} onChange={setName} required />
            )}
            <Field label="Email" type="email" value={email} onChange={setEmail} required />
            <Field label="Password" type="password" value={password} onChange={setPassword} required />
            <button
              type="submit"
              className="w-full rounded-full bg-foreground py-3.5 text-[13px] font-semibold uppercase tracking-widest text-canvas hover:bg-foreground/90"
            >
              {tab === "login" ? "Sign in" : "Create account"}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] text-muted-foreground">
            Demo admin: <span className="font-mono">admin@opstore.in / admin123</span>
          </p>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            <Link to="/" className="underline">Continue browsing</Link>
          </p>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="eyebrow mb-1.5 block">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full rounded-md border border-hairline bg-canvas px-3 py-2.5 text-sm focus:border-foreground focus:outline-none"
      />
    </label>
  );
}
