import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import {
  emailSchema,
  passwordSchema,
  loginPasswordSchema,
  nameSchema,
} from "@/lib/security/validation";

const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
});

const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
}

function setSessionCookie(token: string) {
  setCookie("opstore_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export const signupFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => signupSchema.parse(d))
  .handler(async ({ data }): Promise<{ user: SessionUser }> => {
    const { throttleAuth, requireSameOrigin } = await import("@/lib/security/rate-limit.server");
    requireSameOrigin();
    await throttleAuth("signup", data.email, { limit: 5, windowSec: 15 * 60, lockoutSec: 30 * 60 });

    const { getDb } = await import("@/db/client.server");
    const { users } = await import("@/db/schema");
    const { signSessionJWT } = await import("./jwt.server");
    const bcrypt = (await import("bcryptjs")).default;

    const db = getDb();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, data.email.toLowerCase()))
      .limit(1);
    if (existing.length) throw new Error("An account with this email already exists.");

    const passwordHash = await bcrypt.hash(data.password, 10);
    const [created] = await db
      .insert(users)
      .values({
        email: data.email.toLowerCase(),
        passwordHash,
        name: data.name,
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

export const loginFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => loginSchema.parse(d))
  .handler(async ({ data }): Promise<{ user: SessionUser }> => {
    const { throttleAuth, requireSameOrigin, rateLimitReset } = await import(
      "@/lib/security/rate-limit.server"
    );
    requireSameOrigin();
    // 5 failed logins per email per 15min → 30min lockout.
    await throttleAuth("login", data.email, { limit: 5, windowSec: 15 * 60, lockoutSec: 30 * 60 });

    const { getDb } = await import("@/db/client.server");
    const { users } = await import("@/db/schema");
    const { signSessionJWT } = await import("./jwt.server");
    const bcrypt = (await import("bcryptjs")).default;

    const db = getDb();
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.email, data.email.toLowerCase()))
      .limit(1);
    if (!row) throw new Error("Invalid email or password.");

    const ok = await bcrypt.compare(data.password, row.passwordHash);
    if (!ok) throw new Error("Invalid email or password.");

    // Clear the throttle on successful auth so honest users aren't penalised.
    await rateLimitReset(`login:e:${data.email.toLowerCase()}`);

    const token = await signSessionJWT({
      sub: row.id,
      email: row.email,
      isAdmin: row.isAdmin,
    });
    setSessionCookie(token);

    return {
      user: { id: row.id, email: row.email, name: row.name, isAdmin: row.isAdmin },
    };
  });

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
  const { requireSameOrigin } = await import("@/lib/security/rate-limit.server");
  requireSameOrigin();
  deleteCookie("opstore_session", { path: "/" });
  return { ok: true };
});

export const getMeFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ user: SessionUser | null }> => {
    const token = getCookie("opstore_session");
    if (!token) return { user: null };

    const { verifySessionJWT } = await import("./jwt.server");
    const payload = await verifySessionJWT(token);
    if (!payload) return { user: null };

    const { getDb } = await import("@/db/client.server");
    const { users } = await import("@/db/schema");
    const db = getDb();
    const [row] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        isAdmin: users.isAdmin,
      })
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);
    return { user: row ?? null };
  },
);

