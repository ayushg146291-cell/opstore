import { getCookie } from "@tanstack/react-start/server";
import { eq } from "drizzle-orm";
import { verifySessionJWT } from "./jwt.server";

export interface SessionUserServer {
  id: string;
  email: string;
  isAdmin: boolean;
}

/**
 * Verifies the session JWT AND re-reads `isAdmin` (and email) from the
 * database on every call, so revoked admin privileges take effect
 * immediately rather than waiting for the 30-day JWT to expire.
 */
export async function requireUser(): Promise<SessionUserServer> {
  const token = getCookie("opstore_session");
  if (!token) throw new Error("Not authenticated");
  const payload = await verifySessionJWT(token);
  if (!payload) throw new Error("Not authenticated");

  const { getDb } = await import("@/db/client.server");
  const { users } = await import("@/db/schema");
  const [row] = await getDb()
    .select({ id: users.id, email: users.email, isAdmin: users.isAdmin })
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);
  if (!row) throw new Error("Not authenticated");
  return { id: row.id, email: row.email, isAdmin: row.isAdmin };
}

export async function requireAdmin(): Promise<SessionUserServer> {
  const u = await requireUser();
  if (!u.isAdmin) throw new Error("Forbidden");
  return u;
}
