import { neon } from "@neondatabase/serverless";
import { randomInt } from "node:crypto";

let _ensured = false;

function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured");
  return neon(url);
}

/** Lazily create the email_otps table on first use (idempotent). */
export async function ensureOtpTable() {
  if (_ensured) return;
  const s = sql();
  await s`CREATE TABLE IF NOT EXISTS email_otps (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL,
    code_hash text NOT NULL,
    purpose text NOT NULL,
    payload jsonb,
    expires_at timestamptz NOT NULL,
    attempts integer NOT NULL DEFAULT 0,
    consumed boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await s`CREATE INDEX IF NOT EXISTS email_otps_email_purpose_idx ON email_otps(email, purpose)`;
  _ensured = true;
}

export interface OtpRow {
  id: string;
  email: string;
  code_hash: string;
  purpose: string;
  payload: unknown;
  expires_at: string;
  attempts: number;
  consumed: boolean;
}

export async function insertOtp(input: {
  email: string;
  codeHash: string;
  purpose: "signup" | "reset";
  payload: unknown;
  expiresAt: Date;
}) {
  const s = sql();
  // Invalidate any prior unconsumed OTPs of same purpose for this email
  await s`UPDATE email_otps SET consumed = true
          WHERE email = ${input.email} AND purpose = ${input.purpose} AND consumed = false`;
  await s`INSERT INTO email_otps (email, code_hash, purpose, payload, expires_at)
          VALUES (${input.email}, ${input.codeHash}, ${input.purpose},
                  ${JSON.stringify(input.payload)}::jsonb, ${input.expiresAt.toISOString()})`;
}

export async function fetchLatestOtp(email: string, purpose: "signup" | "reset"): Promise<OtpRow | null> {
  const s = sql();
  const rows = (await s`SELECT * FROM email_otps
                         WHERE email = ${email} AND purpose = ${purpose} AND consumed = false
                         ORDER BY created_at DESC LIMIT 1`) as unknown as OtpRow[];
  return rows[0] ?? null;
}

export async function incrementAttempts(id: string) {
  const s = sql();
  await s`UPDATE email_otps SET attempts = attempts + 1 WHERE id = ${id}`;
}

export async function consumeOtp(id: string) {
  const s = sql();
  await s`UPDATE email_otps SET consumed = true WHERE id = ${id}`;
}

export function generateOtpCode(): string {
  // 6-digit code from a cryptographically secure PRNG (not Math.random).
  const { randomInt } = require("crypto") as typeof import("crypto");
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function otpEmailHtml(code: string, purpose: "signup" | "reset") {
  const title = purpose === "signup" ? "Verify your email" : "Reset your password";
  const intro =
    purpose === "signup"
      ? "Use the code below to finish creating your OPstore account."
      : "Use the code below to reset your OPstore password.";
  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;color:#111;padding:24px">
    <h1 style="font-weight:600;letter-spacing:-0.02em;margin:0 0 12px">${title}</h1>
    <p style="color:#555;margin:0 0 24px">${intro}</p>
    <div style="font-size:34px;font-weight:700;letter-spacing:10px;background:#f5f5f5;padding:18px 24px;border-radius:10px;text-align:center">${code}</div>
    <p style="color:#888;font-size:12px;margin-top:24px">This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.</p>
    <p style="color:#888;font-size:12px;margin-top:8px">— OPstore</p>
  </div>`;
}
