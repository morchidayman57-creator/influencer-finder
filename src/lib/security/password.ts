/**
 * Password rules, shared by the live checklist in the browser and by the server, which decides.
 * The same length and character rules belong in the Supabase settings (see "Security" in the README).
 */
export const PASSWORD_MIN = 12;
const MAX_BYTES = 72; // bcrypt ignores anything after this
const SYMBOL = /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/; // the set Supabase accepts

export const PASSWORD_RULES = ["length", "case", "digit", "symbol", "unpredictable"] as const;
export type PasswordRule = (typeof PASSWORD_RULES)[number];

/** Words that attackers try first. They may appear in a password, but they do not count towards its length. */
const COMMON = ["password", "passwort", "passe", "motdepasse", "secret", "azerty", "qwerty", "qwertz", "admin", "administrateur", "welcome", "bienvenue",
  "bonjour", "hello", "letmein", "login", "connexion", "iloveyou", "jetaime", "loulou", "doudou", "chouchou", "soleil", "sunshine", "princess", "princesse",
  "monkey", "dragon", "football", "baseball", "marseille", "paris", "france", "superman", "batman", "starwars", "pokemon", "master", "shadow", "freedom",
  "influencer", "influenceur", "finder", "instagram", "youtube", "tiktok", "google", "facebook", "janvier", "fevrier", "january", "february", "summer", "winter", "test", "user"];
const ROWS = ["abcdefghijklmnopqrstuvwxyz", "azertyuiop", "qsdfghjklm", "wxcvbn", "qwertyuiop", "asdfghjkl", "zxcvbnm", "01234567890"];
const RUNS = ROWS.flatMap((row) => [row, [...row].reverse().join("")]);
const LOOKALIKES: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Characters left once known words, keyboard runs, repetitions, years and the person's own details are ignored. */
function unpredictable(password: string, personal: string[]): boolean {
  const text = plain(password);
  const read = [text, [...text].map((c) => LOOKALIKES[c] ?? c).join("")];
  const ignored = new Set<number>();
  const ignore = (from: number, length: number) => { for (let i = from; i < from + length; i++) ignored.add(i); };

  const own = personal.flatMap((p) => plain(p.split("@")[0] ?? "").split(/[^a-z0-9]+/)).filter((w) => w.length >= 3);
  for (const word of [...COMMON, ...own]) {
    for (const version of read) for (let at = version.indexOf(word); at >= 0; at = version.indexOf(word, at + 1)) ignore(at, word.length);
  }
  for (let i = 0; i < text.length; i++) {
    let end = i + 3;
    if (end <= text.length && RUNS.some((run) => run.includes(text.slice(i, end)))) {
      while (end < text.length && RUNS.some((run) => run.includes(text.slice(i, end + 1)))) end++;
      ignore(i, end - i);
    }
    if (i > 1 && text[i] === text[i - 1] && text[i] === text[i - 2]) ignore(i, 1);
  }
  for (const year of text.matchAll(/(19|20)\d\d/g)) ignore(year.index, 4);

  const left = [...text].filter((_, i) => !ignored.has(i));
  return left.length >= 8 && new Set(left).size >= 5;
}

export const checkPassword = (password: string, personal: string[] = []): Record<PasswordRule, boolean> => ({
  length: password.length >= PASSWORD_MIN,
  case: /[a-z]/.test(password) && /[A-Z]/.test(password),
  digit: /\d/.test(password),
  symbol: SYMBOL.test(password),
  unpredictable: unpredictable(password, personal),
});

/** The first problem, as a key under "errors" in the message files, or null. */
export function passwordProblem(password: string, personal: string[] = []): "password_short" | "password_weak" | "password_common" | "too_long" | null {
  const ok = checkPassword(password, personal);
  if (!ok.length) return "password_short";
  if (new TextEncoder().encode(password).length > MAX_BYTES) return "too_long";
  if (!ok.case || !ok.digit || !ok.symbol) return "password_weak";
  return ok.unpredictable ? null : "password_common";
}
