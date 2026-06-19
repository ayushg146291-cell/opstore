import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { useAuth } from "@/lib/api/auth";
import {
  requestSignupOtpFn,
  verifySignupOtpFn,
  requestPasswordResetFn,
  resetPasswordFn,
} from "@/lib/auth/otp.functions";
import { toast } from "sonner";

const search = z.object({
  redirect: z.string().optional(),
  mode: z.enum(["login", "signup"]).optional(),
});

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

type Step =
  | { kind: "login" }
  | { kind: "signup" }
  | { kind: "signup_otp"; email: string }
  | { kind: "forgot_email" }
  | { kind: "forgot_reset"; email: string };

function AuthPage() {
  const { redirect, mode } = Route.useSearch();
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const login = useAuth((s) => s.login);

  const [step, setStep] = useState<Step>(
    mode === "signup" ? { kind: "signup" } : { kind: "login" },
  );

  useEffect(() => {
    if (user) navigate({ to: redirect ?? "/account", replace: true });
  }, [user, redirect, navigate]);

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <StoreHeader />
      <main className="flex-1 grid place-items-center px-6 py-16">
        <div className="w-full max-w-sm rounded-lg border border-hairline bg-surface p-8">
          {(step.kind === "login" || step.kind === "signup") && (
            <TabsHeader
              tab={step.kind}
              onChange={(t) => setStep({ kind: t })}
            />
          )}

          {step.kind === "login" && (
            <LoginForm
              login={login}
              onForgot={() => setStep({ kind: "forgot_email" })}
            />
          )}

          {step.kind === "signup" && (
            <SignupForm onSent={(email) => setStep({ kind: "signup_otp", email })} />
          )}

          {step.kind === "signup_otp" && (
            <SignupOtpForm
              email={step.email}
              onBack={() => setStep({ kind: "signup" })}
            />
          )}

          {step.kind === "forgot_email" && (
            <ForgotEmailForm
              onSent={(email) => setStep({ kind: "forgot_reset", email })}
              onBack={() => setStep({ kind: "login" })}
            />
          )}

          {step.kind === "forgot_reset" && (
            <ForgotResetForm
              email={step.email}
              onDone={() => setStep({ kind: "login" })}
            />
          )}

          <p className="mt-3 text-center text-xs text-muted-foreground">
            <Link to="/" className="underline">Continue browsing</Link>
          </p>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}

function TabsHeader({
  tab,
  onChange,
}: {
  tab: "login" | "signup";
  onChange: (t: "login" | "signup") => void;
}) {
  return (
    <>
      <span className="eyebrow text-accent">Account</span>
      <h1 className="mt-2 text-3xl font-semibold tracking-tighter">
        {tab === "login" ? "Welcome back" : "Create account"}
      </h1>
      <div className="mt-6 flex gap-1 rounded-full border border-hairline p-1 text-xs">
        {(["login", "signup"] as const).map((t) => (
          <button
            key={t}
            onClick={() => onChange(t)}
            className={`flex-1 rounded-full py-2 font-medium transition-colors ${
              tab === t ? "bg-foreground text-canvas" : "text-muted-foreground"
            }`}
          >
            {t === "login" ? "Sign in" : "Sign up"}
          </button>
        ))}
      </div>
    </>
  );
}

function LoginForm({
  login,
  onForgot,
}: {
  login: (i: { email: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
  onForgot: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await login({ email, password });
    setBusy(false);
    if (!res.ok) toast.error(res.error ?? "Something went wrong");
    else toast.success("Welcome back");
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <Field label="Email" type="email" value={email} onChange={setEmail} required />
      <Field label="Password" type="password" value={password} onChange={setPassword} required />
      <div className="text-right">
        <button
          type="button"
          onClick={onForgot}
          className="text-xs text-muted-foreground underline hover:text-foreground"
        >
          Forgot password?
        </button>
      </div>
      <SubmitButton busy={busy}>Sign in</SubmitButton>
    </form>
  );
}

function SignupForm({ onSent }: { onSent: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await requestSignupOtpFn({ data: { email, password, name } });
      toast.success("We sent a 6-digit code to your email");
      onSent(email);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <Field label="Name" value={name} onChange={setName} required />
      <Field label="Email" type="email" value={email} onChange={setEmail} required />
      <Field label="Password" type="password" value={password} onChange={setPassword} required />
      <SubmitButton busy={busy}>Send verification code</SubmitButton>
    </form>
  );
}

function SignupOtpForm({ email, onBack }: { email: string; onBack: () => void }) {
  const setUser = useAuth((s) => s._setUser);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await verifySignupOtpFn({ data: { email, code } });
      setUser(res.user);
      toast.success("Account verified");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setResending(true);
    try {
      // Re-send by asking the user to go back and resubmit — we don't store password client-side.
      toast.info("Go back to re-enter your details and request a new code.");
    } finally {
      setResending(false);
    }
  }

  return (
    <>
      <span className="eyebrow text-accent">Verify email</span>
      <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Enter your code</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        We sent a 6-digit code to <span className="text-foreground">{email}</span>.
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Field
          label="Verification code"
          value={code}
          onChange={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
          required
          inputMode="numeric"
          autoFocus
        />
        <SubmitButton busy={busy}>Verify & create account</SubmitButton>
      </form>
      <div className="mt-3 flex justify-between text-xs text-muted-foreground">
        <button type="button" onClick={onBack} className="underline hover:text-foreground">
          ← Back
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={resending}
          className="underline hover:text-foreground"
        >
          Didn't get it?
        </button>
      </div>
    </>
  );
}

function ForgotEmailForm({
  onSent,
  onBack,
}: {
  onSent: (email: string) => void;
  onBack: () => void;
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await requestPasswordResetFn({ data: { email } });
      toast.success("If that email is registered, we sent a reset code.");
      onSent(email);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <span className="eyebrow text-accent">Reset password</span>
      <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Forgot password</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Enter your email and we'll send you a 6-digit code.
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Field label="Email" type="email" value={email} onChange={setEmail} required />
        <SubmitButton busy={busy}>Send reset code</SubmitButton>
      </form>
      <div className="mt-3 text-xs text-muted-foreground">
        <button type="button" onClick={onBack} className="underline hover:text-foreground">
          ← Back to sign in
        </button>
      </div>
    </>
  );
}

function ForgotResetForm({ email, onDone }: { email: string; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await resetPasswordFn({ data: { email, code, newPassword } });
      toast.success("Password updated. Please sign in.");
      onDone();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <span className="eyebrow text-accent">Reset password</span>
      <h1 className="mt-2 text-3xl font-semibold tracking-tighter">Enter new password</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        We sent a code to <span className="text-foreground">{email}</span>.
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Field
          label="Verification code"
          value={code}
          onChange={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
          required
          inputMode="numeric"
          autoFocus
        />
        <Field
          label="New password"
          type="password"
          value={newPassword}
          onChange={setNewPassword}
          required
        />
        <SubmitButton busy={busy}>Update password</SubmitButton>
      </form>
    </>
  );
}

function SubmitButton({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full rounded-full bg-foreground py-3.5 text-[13px] font-semibold uppercase tracking-widest text-canvas hover:bg-foreground/90 disabled:opacity-60"
    >
      {busy ? "Please wait…" : children}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
  inputMode,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  inputMode?: "numeric" | "text" | "email" | "tel" | "url" | "search" | "decimal";
  autoFocus?: boolean;
}) {
  return (
    <label className="block">
      <span className="eyebrow mb-1.5 block">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        inputMode={inputMode}
        autoFocus={autoFocus}
        className="w-full rounded-md border border-hairline bg-canvas px-3 py-2.5 text-sm focus:border-foreground focus:outline-none"
      />
    </label>
  );
}
