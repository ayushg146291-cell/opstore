import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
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
import { clientFilters } from "@/lib/security/validation";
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
            <TabsHeader tab={step.kind} onChange={(t) => setStep({ kind: t })} />
          )}

          {step.kind === "login" && (
            <LoginForm login={login} onForgot={() => setStep({ kind: "forgot_email" })} />
          )}
          {step.kind === "signup" && (
            <SignupForm onSent={(email) => setStep({ kind: "signup_otp", email })} />
          )}
          {step.kind === "signup_otp" && (
            <SignupOtpForm email={step.email} onBack={() => setStep({ kind: "signup" })} />
          )}
          {step.kind === "forgot_email" && (
            <ForgotEmailForm
              onSent={(email) => setStep({ kind: "forgot_reset", email })}
              onBack={() => setStep({ kind: "login" })}
            />
          )}
          {step.kind === "forgot_reset" && (
            <ForgotResetForm email={step.email} onDone={() => setStep({ kind: "login" })} />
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

function TabsHeader({ tab, onChange }: { tab: "login" | "signup"; onChange: (t: "login" | "signup") => void }) {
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
    <form onSubmit={onSubmit} className="mt-6 space-y-4" autoComplete="on">
      <Field label="Email" type="email" value={email} onChange={setEmail} required autoComplete="email" maxLength={254} />
      <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
      <div className="text-right">
        <button type="button" onClick={onForgot} className="text-xs text-muted-foreground underline hover:text-foreground">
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

  const strength = usePasswordChecks(password);
  const canSubmit = strength.every((c) => c.ok) && name.trim().length > 0 && email.trim().length > 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) { toast.error("Please satisfy all password requirements"); return; }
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
    <form onSubmit={onSubmit} className="mt-6 space-y-4" autoComplete="on">
      <Field label="Name" value={name} onChange={(v) => setName(clientFilters.stripControl(v, 80))} required autoComplete="name" maxLength={80} />
      <Field label="Email" type="email" value={email} onChange={setEmail} required autoComplete="email" maxLength={254} />
      <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="new-password" />
      <ul className="text-[11px] space-y-0.5">
        {strength.map((c) => (
          <li key={c.label} className={c.ok ? "text-green-700" : "text-muted-foreground"}>
            {c.ok ? "✓" : "○"} {c.label}
          </li>
        ))}
      </ul>
      <SubmitButton busy={busy} disabled={!canSubmit}>Send verification code</SubmitButton>
    </form>
  );
}

function SignupOtpForm({ email, onBack }: { email: string; onBack: () => void }) {
  const setUser = useAuth((s) => s._setUser);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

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
          onChange={(v) => setCode(clientFilters.digitsOnly(v, 6))}
          required
          inputMode="numeric"
          maxLength={6}
          pattern="\d{6}"
          autoFocus
          autoComplete="one-time-code"
        />
        <SubmitButton busy={busy}>Verify & create account</SubmitButton>
      </form>
      <div className="mt-3 flex justify-between text-xs text-muted-foreground">
        <button type="button" onClick={onBack} className="underline hover:text-foreground">← Back</button>
      </div>
    </>
  );
}

function ForgotEmailForm({ onSent, onBack }: { onSent: (email: string) => void; onBack: () => void }) {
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
      <p className="mt-2 text-sm text-muted-foreground">Enter your email and we'll send you a 6-digit code.</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <Field label="Email" type="email" value={email} onChange={setEmail} required autoComplete="email" maxLength={254} />
        <SubmitButton busy={busy}>Send reset code</SubmitButton>
      </form>
      <div className="mt-3 text-xs text-muted-foreground">
        <button type="button" onClick={onBack} className="underline hover:text-foreground">← Back to sign in</button>
      </div>
    </>
  );
}

function ForgotResetForm({ email, onDone }: { email: string; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const strength = usePasswordChecks(newPassword);
  const canSubmit = strength.every((c) => c.ok) && code.length === 6;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) { toast.error("Please satisfy password requirements"); return; }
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
          onChange={(v) => setCode(clientFilters.digitsOnly(v, 6))}
          required
          inputMode="numeric"
          maxLength={6}
          pattern="\d{6}"
          autoFocus
          autoComplete="one-time-code"
        />
        <PasswordField label="New password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
        <ul className="text-[11px] space-y-0.5">
          {strength.map((c) => (
            <li key={c.label} className={c.ok ? "text-green-700" : "text-muted-foreground"}>
              {c.ok ? "✓" : "○"} {c.label}
            </li>
          ))}
        </ul>
        <SubmitButton busy={busy} disabled={!canSubmit}>Update password</SubmitButton>
      </form>
    </>
  );
}

function SubmitButton({ busy, children, disabled }: { busy: boolean; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      className="w-full rounded-full bg-foreground py-3.5 text-[13px] font-semibold uppercase tracking-widest text-canvas hover:bg-foreground/90 disabled:opacity-60"
    >
      {busy ? "Please wait…" : children}
    </button>
  );
}

function Field({
  label, value, onChange, type = "text", required, inputMode, autoFocus, autoComplete, maxLength, pattern,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  inputMode?: "numeric" | "text" | "email" | "tel" | "url" | "search" | "decimal";
  autoFocus?: boolean;
  autoComplete?: string;
  maxLength?: number;
  pattern?: string;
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
        autoComplete={autoComplete}
        maxLength={maxLength}
        pattern={pattern}
        spellCheck={type === "password" ? false : undefined}
        className="w-full rounded-md border border-hairline bg-canvas px-3 py-2.5 text-sm focus:border-foreground focus:outline-none"
      />
    </label>
  );
}

function PasswordField({
  label, value, onChange, autoComplete,
}: { label: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  const [pasteWarn, setPasteWarn] = useState(false);
  return (
    <label className="block">
      <span className="eyebrow mb-1.5 block">{label}</span>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(clientFilters.stripControl(e.target.value, 72))}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (pasted.length > 72 || /[\u0000-\u001f\u007f]/.test(pasted)) {
              e.preventDefault();
              setPasteWarn(true);
              toast.error("Pasted value rejected");
            } else {
              setPasteWarn(true);
              setTimeout(() => setPasteWarn(false), 3500);
            }
          }}
          required
          autoComplete={autoComplete}
          maxLength={72}
          spellCheck={false}
          className="w-full rounded-md border border-hairline bg-canvas px-3 py-2.5 pr-14 text-sm focus:border-foreground focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {pasteWarn && <p className="mt-1 text-[10px] text-muted-foreground">Paste detected — verify the value.</p>}
    </label>
  );
}

function usePasswordChecks(pw: string) {
  return useMemo(
    () => [
      { label: "At least 8 characters", ok: pw.length >= 8 && pw.length <= 72 },
      { label: "One uppercase letter", ok: /[A-Z]/.test(pw) },
      { label: "One lowercase letter", ok: /[a-z]/.test(pw) },
      { label: "One number", ok: /\d/.test(pw) },
      { label: "One symbol", ok: /[^A-Za-z0-9]/.test(pw) },
    ],
    [pw],
  );
}
