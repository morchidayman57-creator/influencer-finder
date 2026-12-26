import "server-only";
import type { Platform } from "@/lib/constants";
import { instagram } from "./instagram";
import { tiktok } from "./tiktok";
import type { SocialProvider } from "./types";
import { youtube } from "./youtube";

const PROVIDERS: Record<Platform, SocialProvider> = { tiktok, instagram, youtube };

/** Connecting needs the platform's credentials and a key to encrypt the tokens with. */
export function getProvider(platform: Platform): SocialProvider | null {
  const provider = PROVIDERS[platform];
  const canEncrypt = Buffer.from(process.env.TOKEN_ENCRYPTION_KEY ?? "", "base64").length === 32;
  return provider.isConfigured() && canEncrypt && process.env.SUPABASE_SECRET_KEY ? provider : null;
}
