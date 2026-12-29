// Creates three demo logins on a LOCAL Supabase: a creator, a brand with a complimentary Business plan,
// and an administrator. Refuses to run against anything that is not localhost.
import { randomInt } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) process.env[match[1]] ??= match[2].replace(/^"|"$/g, "");
  }
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const secret = process.env.SUPABASE_SECRET_KEY ?? "";
if (!url || !secret || !["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  console.error("Stopped: demo logins can only be created on a local Supabase (npm run db:start, npm run env:local).");
  process.exit(1);
}

const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
const password = () => `${Array.from({ length: 14 }, () => alphabet[randomInt(alphabet.length)]).join("")}-aB7`;
const must = ({ data, error }) => { if (error) throw error; return data; };

const accounts = [
  { email: "creator@demo.localhost", type: "creator", first: "Camille", last: "Demo", country: "FR" },
  { email: "brand@demo.localhost", type: "brand", first: "Robin", last: "Demo", country: "GB" },
  { email: "admin@demo.localhost", type: "brand", first: "Alex", last: "Demo", country: "US" },
];

const { users } = must(await db.auth.admin.listUsers({ perPage: 1000 }));
for (const account of accounts) {
  const existing = users.find((u) => u.email === account.email);
  if (existing) must(await db.auth.admin.deleteUser(existing.id));
  const secretWord = password();
  const ticket = must(await db.rpc("open_signup", { p_email: account.email }));
  const { user } = must(await db.auth.admin.createUser({
    email: account.email, password: secretWord, email_confirm: true,
    user_metadata: { account_type: account.type, first_name: account.first, last_name: account.last, country: account.country, date_of_birth: "1992-03-04", terms_accepted: "true", locale: "en", signup_ticket: ticket },
  }));
  if (account.email.startsWith("brand")) {
    must(await db.from("brand_profiles").update({ company_name: "Demo Outdoor Co.", industry: "retail" }).eq("user_id", user.id));
    must(await db.from("subscriptions").upsert({ user_id: user.id, plan: "business", status: "active", source: "manual" }));
  }
  if (account.email.startsWith("admin")) must(await db.from("admin_users").insert({ user_id: user.id }));
  console.log(`${account.email.padEnd(26)} ${secretWord}`);
}
console.log("\nThese logins exist only on this computer. Run the script again for new passwords.");
