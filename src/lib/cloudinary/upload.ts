import { signCloudinaryUploadFn } from "./cloudinary.functions";

export async function uploadImageToCloudinary(file: File, folder?: string): Promise<string> {
  const sig = await signCloudinaryUploadFn({ data: folder ? { folder } : undefined });
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", String(sig.timestamp));
  form.append("signature", sig.signature);
  form.append("folder", sig.folder);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Cloudinary upload failed: ${text}`);
  }
  const json = (await res.json()) as { secure_url: string };
  return json.secure_url;
}
