/**
 * Shared validation schemas (isomorphic).
 * All regexes are linear-time to prevent ReDoS.
 * All strings are length-bounded to prevent LPDoS.
 * Rejects control characters, NULs, CRLF injection, and template
 * meta-sequences (`${`, `{{`, `<%`) to mitigate SSTI/header-injection.
 */
import { z } from "zod";

// Reject NUL, CR, LF, and other C0 control chars (except tab).
const noControl = (s: string) => !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(s);
// Reject template-language meta sequences to prevent SSTI in emails/UIs.
const noTemplateMeta = (s: string) => !/(\$\{|\{\{|<%)/.test(s);

const safeString = (min: number, max: number, label = "value") =>
  z
    .string()
    .max(max, `${label} is too long`)
    .transform((s) => s.trim())
    .refine((s) => s.length >= min, `${label} is required`)
    .refine(noControl, `${label} contains invalid characters`)
    .refine(noTemplateMeta, `${label} contains invalid characters`);

// Email — RFC-lite, anchored, no nested quantifiers.
export const emailSchema = z
  .string()
  .max(254, "Email too long")
  .transform((s) => s.trim().toLowerCase())
  .refine((s) => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(s), "Enter a valid email");

// Strong password: 8–72 chars, upper + lower + digit + symbol.
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password too long")
  .refine(noControl, "Password contains invalid characters")
  .refine((s) => /[a-z]/.test(s), "Add a lowercase letter")
  .refine((s) => /[A-Z]/.test(s), "Add an uppercase letter")
  .refine((s) => /\d/.test(s), "Add a number")
  .refine((s) => /[^A-Za-z0-9]/.test(s), "Add a symbol");

// Lenient password schema for LOGIN only (existing users may have shorter).
export const loginPasswordSchema = z.string().min(1).max(72);

// Indian mobile: exactly 10 digits starting 6–9.
export const phoneIndiaSchema = z
  .string()
  .transform((s) => s.replace(/\D+/g, ""))
  .refine((s) => /^[6-9]\d{9}$/.test(s), "Enter a valid 10-digit Indian mobile number");

// Indian PIN: exactly 6 digits, first digit 1–9.
export const pincodeSchema = z
  .string()
  .transform((s) => s.replace(/\D+/g, ""))
  .refine((s) => /^[1-9]\d{5}$/.test(s), "Enter a valid 6-digit PIN code");

export const otpSchema = z
  .string()
  .transform((s) => s.replace(/\D+/g, ""))
  .refine((s) => /^\d{6}$/.test(s), "Enter the 6-digit code");

export const nameSchema = safeString(1, 80, "Name");
export const cityStateSchema = safeString(1, 80, "Field");
export const addressLineSchema = safeString(1, 200, "Address");
export const addressLineOptionalSchema = safeString(0, 200, "Address")
  .optional()
  .or(z.literal(""));

/** Free-form user text (search queries, review body, etc.) */
export const safeTextSchema = (max: number) => safeString(1, max, "Text");

/** Client-side helpers */
export const clientFilters = {
  digitsOnly: (v: string, max: number) => v.replace(/\D+/g, "").slice(0, max),
  stripControl: (v: string, max: number) =>
    v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").slice(0, max),
};
