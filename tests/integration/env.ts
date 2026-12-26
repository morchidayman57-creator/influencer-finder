import { existsSync, readFileSync } from "node:fs";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (match) process.env[match[1]!] ??= match[2]!;
  }
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!url) throw new Error("Start the local database first: npm run db:start && npm run env:local");
// These tests create and delete accounts, so they must never touch a hosted project.
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error(`Refusing to run integration tests against ${url}`);
