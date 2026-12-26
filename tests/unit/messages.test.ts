import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

const load = (locale: string, file: string) => JSON.parse(readFileSync(path.resolve("messages", locale, file), "utf8"));
const flatten = (value: unknown, prefix = ""): [string, string][] =>
  typeof value === "object" && value !== null ? Object.entries(value).flatMap(([k, v]) => flatten(v, prefix ? `${prefix}.${k}` : k)) : [[prefix, String(value)]];
/** Argument and tag names, which must match between languages. */
const names = (text: string) => [...new Set([...text.matchAll(/\{(\w+)[,}]/g), ...text.matchAll(/<(\w+)>/g)].map((m) => m[1]))].filter((n) => !["Pro", "Business", "Free", "Gratuit"].includes(n!)).sort();

describe.each(readdirSync("messages/en"))("%s", (file) => {
  const en = flatten(load("en", file)), fr = Object.fromEntries(flatten(load("fr", file)));
  it("has the same keys in both languages", () => expect(Object.keys(fr).sort()).toEqual(en.map(([k]) => k).sort()));
  it("has no empty text and the same placeholders", () => {
    for (const [key, text] of en) {
      expect(fr[key]?.trim(), key).toBeTruthy();
      expect(names(fr[key]!), key).toEqual(names(text));
    }
  });
  it("is valid message syntax", () => {
    for (const locale of ["en", "fr"]) {
      const messages = load(locale, file);
      const problems: string[] = [];
      const t = createTranslator({ locale, messages, onError: (e) => { if (e.code === "INVALID_MESSAGE") problems.push(e.message); } });
      for (const [key] of en) (t.markup as (k: string, v: object) => string)(key, new Proxy({}, { get: () => 1, has: () => true, ownKeys: () => [] }));
      expect(problems).toEqual([]);
    }
  });
});

it("every database error has a message", () => {
  const sql = readdirSync("supabase/migrations").map((f) => readFileSync(path.resolve("supabase/migrations", f), "utf8")).join("\n");
  const codes = new Set([...sql.matchAll(/raise exception '([a-z_]+)'/g)].map((m) => m[1]!));
  const errors = load("en", "errors.json");
  expect([...codes].filter((c) => !(c in errors))).toEqual([]);
});
