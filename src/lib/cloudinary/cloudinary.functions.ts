import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface CloudinarySignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
}

export const signCloudinaryUploadFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ folder: z.string().min(1).max(120).optional() }).optional().parse(d),
  )
  .handler(async ({ data }): Promise<CloudinarySignature> => {
    const { requireAdmin } = await import("../auth/session.server");
    await requireAdmin();
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error("Cloudinary is not configured");
    }
    const folder = data?.folder ?? "opstore/products";
    const timestamp = Math.floor(Date.now() / 1000);
    // Signature = sha1 of sorted params (excluding file, api_key, signature) + secret
    const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const { createHash } = await import("crypto");
    const signature = createHash("sha1").update(toSign).digest("hex");
    return { cloudName, apiKey, timestamp, signature, folder };
  });
