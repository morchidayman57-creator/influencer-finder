import { expect, it } from "vitest";
import { z } from "zod";
import { databaseFailure, parseForm } from "@/lib/action";

const form = (fields: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.append(k, v); return f; };

it("drops characters that disguise a name, and keeps every language, line breaks and passwords intact", () => {
  const schema = z.object({ name: z.string(), text: z.string(), password: z.string() });
  const { data } = parseForm(schema, form({ name: "Nike\u202Egpj.exe\u0000\u0007", text: "Un\nDeux\tمحمد 👩‍👩‍👧 é", password: "a\u202Eb\u0007c" }));
  expect(data).toEqual({ name: "Nikegpj.exe", text: "Un\nDeux\tمحمد 👩‍👩‍👧 é", password: "a\u202Eb\u0007c" });
});

it("keeps only the fields a form asks for", () => {
  const { data } = parseForm(z.object({ name: z.string() }), form({ name: "x", account_type: "admin", status: "active", plan: "business", verification_status: "verified" }));
  expect(data).toEqual({ name: "x" });
});

it("answers an altered identifier plainly", () => {
  expect(databaseFailure({ code: "22P02", message: 'invalid input syntax for type uuid: "1 or 1=1"' }).error).toBe("not_found");
});
