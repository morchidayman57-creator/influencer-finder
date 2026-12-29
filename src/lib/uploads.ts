import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { detectImage, MAX_IMAGE_BYTES } from "@/lib/security/image";
import type { Bucket } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Checks the real file type, then re-encodes the picture. Re-encoding removes location data and
 * anything hidden in the file, and caps its size. Only this server may add files, so none skips these checks.
 * Callers pass the id of the signed-in account, which is also the name of its folder.
 */
export async function storeImage(bucket: Bucket, userId: string, value: FormDataEntryValue | null, width = 1200):
  Promise<{ path: string; error?: undefined } | { path?: undefined; error: string }> {
  if (!(value instanceof File) || value.size === 0) return { error: "file_required" };
  if (value.size > MAX_IMAGE_BYTES) return { error: "file_too_large" };
  const bytes = new Uint8Array(await value.arrayBuffer());
  if (!detectImage(bytes)) return { error: "file_type" };
  let output: Buffer;
  try {
    output = await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize({ width, height: width, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    return { error: "file_type" };
  }
  const path = `${userId}/${randomUUID()}.webp`;
  const admin = createAdminClient();
  if (!admin) return { error: "service_unavailable" };
  const { error } = await admin.storage.from(bucket).upload(path, output, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) {
    console.error("upload failed", error.message);
    return { error: "upload_failed" };
  }
  return { path };
}

export async function removeImage(bucket: Bucket, path: string | null | undefined) {
  if (path) await (await createClient()).storage.from(bucket).remove([path]);
}
