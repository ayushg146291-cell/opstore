import { getCookie } from "@tanstack/react-start/server";
import { verifySessionJWT } from "./jwt.server";

export interface SessionUserServer {
  id: string;
  email: string;
  isAdmin: boolean;
}

export async function requireUser(): Promise<SessionUserServer> {
  const token = getCookie("opstore_session");
  if (!token) throw new Error("Not authenticated");
  const payload = await verifySessionJWT(token);
  if (!payload) throw new Error("Not authenticated");
  return { id: payload.sub, email: payload.email, isAdmin: payload.isAdmin };
}

export async function requireAdmin(): Promise<SessionUserServer> {
  const u = await requireUser();
  if (!u.isAdmin) throw new Error("Forbidden");
  return u;
}
