import { SUPABASE_URL } from "@/lib/env";

export type Bucket = "avatars" | "logos" | "portfolio";

export const publicImage = (bucket: Bucket, path: string | null | undefined) =>
  path ? `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}` : null;
