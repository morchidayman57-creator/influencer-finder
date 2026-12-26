// Writes .env.local from the running local Supabase stack. Existing values are kept.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const parse = (text) => Object.fromEntries(text.split("\n").map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const status = parse(execFileSync("npx", ["supabase", "status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
const current = existsSync(".env.local") ? parse(readFileSync(".env.local", "utf8")) : {};
const values = {
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
  ...current,
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
};
writeFileSync(".env.local", Object.entries(values).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");
console.log("Wrote .env.local for the local Supabase stack.");
