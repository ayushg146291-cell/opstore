import { createServerFn } from "@tanstack/react-start";
import { setCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import {
  emailSchema,
  passwordSchema,
  otpSchema as codeSchema,
  nameSchema,
} from "@/lib/security/validation";

const OTP_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;

function setSessionCookie(token: string) {
  setCookie("opstore_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

const requestSignupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
});

export const requestSignupOtpFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => requestSignupSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { throttleAuth, requireSameOrigin } = await import("@/lib/security/rate-limit.server");
    requireSameOrigin();
    // 3 signup-OTP requests per email per 10min → 30min lockout.
    await throttleAuth("otp-signup-req", data.email, { limit: 3, windowSec: 10 * 60, lockoutSec: 30 * 60 });

    const { getDb } = await import("@/db/client.server");
    const { users } = await import("@/db/schema");
    const { ensureOtpTable, insertOtp, generateOtpCode, otpEmailHtml } = await import("./otp.server");
    const { sendEmail } = await import("@/lib/email/mailer.server");
    const bcrypt = (await import("bcryptjs")).default;

    const db = getDb();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, data.email))
      .limit(1);
    if (existing.length) throw new Error("An account with this email already exists.");

    await ensureOtpTable();
    const code = generateOtpCode();
    const codeHash = await bcrypt.hash(code, 8);
    const passwordHash = await bcrypt.hash(data.password, 10);
    await insertOtp({
      email: data.email,
      codeHash,
      purpose: "signup",
      payload: { name: data.name, passwordHash },
      expiresAt: new Date(Date.now() + OTP_TTL_MIN * 60_000),
    });

    await sendEmail({
      to: data.email,
      subject: `Your OPstore verification code: ${code}`,
      html: otpEmailHtml(code, "signup"),
    });

    return { ok: true };
  });

const verifySignupSchema = z.object({ email: emailSchema, code: codeSchema });

export const verifySignupOtpFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => verifySignupSchema.parse(d))
  .handler(async ({ data }) => {
    const { throttleAuth, requireSameOrigin } = await import("@/lib/security/rate-limit.server");
    requireSameOrigin();
    // 10 verify attempts per email per 10min → 30min lockout (protects against brute-force).
    await throttleAuth("otp-signup-verify", data.email, { limit: 10, windowSec: 10 * 60, lockoutSec: 30 * 60 });

    const { getDb } = await import("@/db/client.server");
    const { users } = await import("@/db/schema");
    const { ensureOtpTable, fetchLatestOtp, incrementAttempts, consumeOtp } = await import("./otp.server");
    const { signSessionJWT } = await import("./jwt.server");
    const bcrypt = (await import("bcryptjs")).default;

    await ensureOtpTable();
    const otp = await fetchLatestOtp(data.email, "signup");
    if (!otp) throw new Error("No verification code found. Please request a new one.");
    if (new Date(otp.expires_at).getTime() < Date.now()) throw new Error("Code expired. Please request a new one.");
    if (otp.attempts >= MAX_ATTEMPTS) throw new Error("Too many incorrect attempts. Please request a new code.");

    const ok = await bcrypt.compare(data.code, otp.code_hash);
    if (!ok) {
      await incrementAttempts(otp.id);
      throw new Error("Invalid verification code.");
    }
    await consumeOtp(otp.id);

    const payload = otp.payload as { name: string; passwordHash: string };
    const db = getDb();

    // Re-check in case account was created in the meantime
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, data.email))
      .limit(1);
    if (existing.length) throw new Error("An account with this email already exists.");

    const [created] = await db
      .insert(users)
      .values({
        email: data.email,
        passwordHash: payload.passwordHash,
        name: payload.name,
        isAdmin: false,
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        isAdmin: users.isAdmin,
      });

    const token = await signSessionJWT({
      sub: created.id,
      email: created.email,
      isAdmin: created.isAdmin,
    });
    setSessionCookie(token);
    return { user: created };
  });

const requestResetSchema = z.object({ email: emailSchema });

export const requestPasswordResetFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => requestResetSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { throttleAuth, requireSameOrigin } = await import("@/lib/security/rate-limit.server");
    requireSameOrigin();
    await throttleAuth("otp-reset-req", data.email, { limit: 3, windowSec: 10 * 60, lockoutSec: 30 * 60 });

    const { getDb } = await import("@/db/client.server");
    const { users } = await import("@/db/schema");
    const { ensureOtpTable, insertOtp, generateOtpCode, otpEmailHtml } = await import("./otp.server");
    const { sendEmail } = await import("@/lib/email/mailer.server");
    const bcrypt = (await import("bcryptjs")).default;

    const db = getDb();
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, data.email))
      .limit(1);

    // Always return ok to prevent email enumeration
    if (!user) return { ok: true };

    await ensureOtpTable();
    const code = generateOtpCode();
    const codeHash = await bcrypt.hash(code, 8);
    await insertOtp({
      email: data.email,
      codeHash,
      purpose: "reset",
      payload: {},
      expiresAt: new Date(Date.now() + OTP_TTL_MIN * 60_000),
    });

    await sendEmail({
      to: data.email,
      subject: `Your OPstore password reset code: ${code}`,
      html: otpEmailHtml(code, "reset"),
    });

    return { ok: true };
  });

const resetPasswordSchema = z.object({
  email: emailSchema,
  code: codeSchema,
  newPassword: passwordSchema,
});

export const resetPasswordFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => resetPasswordSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { throttleAuth, requireSameOrigin } = await import("@/lib/security/rate-limit.server");
    requireSameOrigin();
    await throttleAuth("otp-reset-verify", data.email, { limit: 10, windowSec: 10 * 60, lockoutSec: 30 * 60 });

    const { getDb } = await import("@/db/client.server");
    const { users } = await import("@/db/schema");
    const { ensureOtpTable, fetchLatestOtp, incrementAttempts, consumeOtp } = await import("./otp.server");
    const bcrypt = (await import("bcryptjs")).default;

    await ensureOtpTable();
    const otp = await fetchLatestOtp(data.email, "reset");
    if (!otp) throw new Error("No reset code found. Please request a new one.");
    if (new Date(otp.expires_at).getTime() < Date.now()) throw new Error("Code expired. Please request a new one.");
    if (otp.attempts >= MAX_ATTEMPTS) throw new Error("Too many incorrect attempts. Please request a new code.");

    const ok = await bcrypt.compare(data.code, otp.code_hash);
    if (!ok) {
      await incrementAttempts(otp.id);
      throw new Error("Invalid reset code.");
    }
    await consumeOtp(otp.id);

    const db = getDb();
    const passwordHash = await bcrypt.hash(data.newPassword, 10);
    const result = await db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.email, data.email))
      .returning({ id: users.id });
    if (!result.length) throw new Error("Account not found.");

    return { ok: true };
  });
