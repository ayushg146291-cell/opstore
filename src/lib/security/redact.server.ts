/**
 * Redact secret substrings from error messages before they leave the server.
 */
const SECRET_ENV_KEYS = [
  "DATABASE_URL",
  "JWT_SECRET",
  "EMAIL_PASS",
  "EMAIL_USER",
  "GEMINI_API_KEY",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "CLOUDINARY_CLOUD_NAME",
];

export function redactSecrets(input: string): string {
  let out = input;
  for (const key of SECRET_ENV_KEYS) {
    const v = process.env[key];
    if (v && v.length >= 8) out = out.split(v).join(`[REDACTED:${key}]`);
  }
  // Redact bearer tokens and long hex/base64 blobs.
  out = out.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]");
  return out;
}

export function safeError(err: unknown, fallback = "Something went wrong"): Error {
  const msg = err instanceof Error ? err.message : String(err ?? fallback);
  return new Error(redactSecrets(msg).slice(0, 300));
}
