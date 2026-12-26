import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decrypt, encrypt, safeEqual } from "@/lib/security/crypto";
import { detectImage } from "@/lib/security/image";
import { safePath } from "@/lib/security/safe-redirect";

describe("safePath", () => {
  it("keeps paths on this site", () => expect(safePath("/dashboard?a=1", "/")).toBe("/dashboard?a=1"));
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "/\tevil", "javascript:alert(1)", "", null, ["/a"], `/${"a".repeat(600)}`])("refuses %j", (value) => {
    expect(safePath(value, "/home")).toBe("/home");
  });
});

describe("detectImage", () => {
  const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(20).fill(0)]);
  it("reads the real type", () => {
    expect(detectImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.type).toBe("image/png");
    expect(detectImage(bytes(0xff, 0xd8, 0xff))?.type).toBe("image/jpeg");
    expect(detectImage(new TextEncoder().encode("RIFF1234WEBPVP8 "))?.type).toBe("image/webp");
  });
  it.each(["<svg onload=alert(1)>", "<html>", "GIF89a", ""])("refuses %j", (text) => expect(detectImage(new TextEncoder().encode(text))).toBeNull());
});

describe("token encryption", () => {
  const secret = randomBytes(32).toString("base64");
  it("round-trips and never repeats", () => {
    expect(decrypt(encrypt("tökên", secret), secret)).toBe("tökên");
    expect(encrypt("x", secret)).not.toBe(encrypt("x", secret));
  });
  it("detects tampering and wrong keys", () => {
    const parts = encrypt("secret", secret).split(".");
    parts[3] = Buffer.from("forged").toString("base64url");
    expect(() => decrypt(parts.join("."), secret)).toThrow();
    expect(() => decrypt(encrypt("secret", secret), randomBytes(32).toString("base64"))).toThrow();
    expect(() => encrypt("x", "too-short")).toThrow();
  });
  it("compares safely", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
