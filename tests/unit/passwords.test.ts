import { afterEach, describe, expect, it, vi } from "vitest";
import { isBreached, refuseNewPassword } from "@/lib/security/breached";
import { contentSecurityPolicy } from "@/lib/security/csp";
import { deviceName } from "@/lib/security/device";
import { checkPassword, passwordProblem } from "@/lib/security/password";
import { hashCode, newCode } from "@/lib/security/recovery-codes";
import { totp } from "../totp";

describe("password rules", () => {
  it.each([
    ["", "password_short"], ["Ab1!Ab1!Ab1", "password_short"],
    ["quiet-river-of-58", "password_weak"], ["QUIET-RIVER-OF-58", "password_weak"], ["Quiet-river-of-tin", "password_weak"], ["QuietRiverOf5812", "password_weak"],
    ["Password-12345!", "password_common"], ["P@ssw0rd-2026!!", "password_common"], ["Azertyuiop123!", "password_common"], ["Motdepasse1234!", "password_common"],
    ["Aaaaaaaaaaaa1!", "password_common"], ["Aa1!Aa1!Aa1!Aa1!", "password_common"], ["Abcdefghijkl1!", "password_common"], ["Influencer-Finder-1!", "password_common"],
    [`Quiet-river-58${"é".repeat(40)}`, "too_long"],
  ])("refuses %j", (value, problem) => expect(passwordProblem(value)).toBe(problem));

  it.each(["Quiet-river-58", "Tr0ubadour&3x", "Le chat boit 7 cafés !", "correct Horse battery 9?", "xK9#mQ2$vL7!", "Marmotte*Violette42"])("accepts %j", (value) => {
    expect(passwordProblem(value, ["Ana", "Silva", "ana.silva@example.com"])).toBeNull();
  });

  it("does not count the person's own name or email", () => {
    const personal = ["Aurélie", "Kowalczyk", "studio.zephyr@example.com"];
    for (const value of ["Aurelie-Kowalczyk-7", "Kowalczyk*7421", "Studio.Zephyr-7!"]) {
      expect(passwordProblem(value)).toBeNull();
      expect(passwordProblem(value, personal), value).toBe("password_common");
    }
  });

  it("answers quickly, whatever is typed", () => {
    const start = performance.now();
    checkPassword("a".repeat(200), ["a".repeat(200), "x@".repeat(100)]);
    expect(performance.now() - start).toBeLessThan(200);
  });
});

describe("leaked passwords", () => {
  afterEach(() => vi.unstubAllGlobals());
  // SHA-1 of "Quiet-river-58", computed separately so that the test does not repeat the code it checks.
  const hash = "25DCDF6E5598F619515EDF0B37F1F27AA937DB31";
  const answer = (body: string, status = 200) => { const f = vi.fn(async () => new Response(body, { status })); vi.stubGlobal("fetch", f); return f; };

  it("sends five characters of the hash and nothing else", async () => {
    const fetched = answer(`${"0".repeat(35)}:3\r\n${hash.slice(5)}:12\r\n`);
    expect(await isBreached("Quiet-river-58")).toBe(true);
    const [url, init] = fetched.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`);
    expect(JSON.stringify(init)).not.toContain(hash.slice(5));
    expect(init.body).toBeUndefined();
  });
  it("ignores padding lines and other hashes", async () => {
    answer(`${hash.slice(5)}:0\r\n${"A".repeat(35)}:9`);
    expect(await isBreached("Quiet-river-58")).toBe(false);
  });
  it("lets people register when the service is down", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    answer("busy", 503);
    expect(await isBreached("Quiet-river-58")).toBe(false);
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    expect(await isBreached("Quiet-river-58")).toBe(false);
  });
  it("reports the first reason to refuse", async () => {
    answer(`${hash.slice(5)}:12`);
    expect(await refuseNewPassword("Quiet-river-58", [])).toBe("password_breached");
    expect(await refuseNewPassword("short", [])).toBe("password_short");
  });
});

describe("recovery codes", () => {
  it("are long, readable and never repeat", () => {
    const codes = Array.from({ length: 200 }, newCode);
    for (const c of codes) expect(c).toMatch(/^([A-HJ-NP-Z2-9]{4}-){3}[A-HJ-NP-Z2-9]{4}$/);
    expect(new Set(codes).size).toBe(200);
  });
  it("match however they are typed", () => expect(hashCode(" abcd efgh-jklm npqr ")).toBe(hashCode("ABCD-EFGH-JKLM-NPQR")));
});

describe("content security policy", () => {
  it("runs only scripts that carry this request's nonce", () => {
    const scripts = contentSecurityPolicy("abc").split("; ").find((d) => d.startsWith("script-src"))!;
    expect(scripts).toContain("'nonce-abc'");
    expect(scripts).not.toContain("unsafe");
  });
});

describe("device names", () => {
  it.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1", "Safari, iPhone"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0", "Edge, Windows"],
    ["Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", "Chrome, Android"],
    ["curl/8", null], [null, null],
  ])("%s", (agent, name) => expect(deviceName(agent)).toBe(name));
});

it("the test authenticator follows RFC 6238", () => {
  expect(totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000)).toBe("287082");
  expect(totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 1_111_111_109_000)).toBe("081804");
});
