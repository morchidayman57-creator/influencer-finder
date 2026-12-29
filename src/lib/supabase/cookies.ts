import { SITE_URL } from "@/lib/env";

/** The session never reaches JavaScript in the page, so a malicious script cannot copy it. */
export const SESSION_COOKIE = { httpOnly: true, secure: SITE_URL.startsWith("https://"), sameSite: "lax" as const, path: "/" };
/** Holds the id of the account created in this browser, until its email is confirmed. */
export const SIGNUP_COOKIE = "signup";

/** Lets the auth server record which browser a session belongs to, instead of our own server. */
export const forwardAgent = (agent: string | null) => (agent ? { headers: { "user-agent": agent.slice(0, 400) } } : undefined);
