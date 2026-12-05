"use client";

// Sign-in against /api/v1/auth. The session (with its access token) lives in sessionStorage (per tab)
// with localStorage as the fallback, so one browser can run the merchant side in one tab and the
// creator side in another; both talk to the same server data.

export type Role = "merchant" | "creator";

export interface Session {
  role: Role;
  name: string;
  email: string;
  storeName?: string;
  /** The creator this account belongs to (creator side only). */
  creatorHandle?: string;
  /** Bearer token from the server. */
  token?: string;
}

const KEY = "pop-session";

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function signIn(session: Session) {
  const raw = JSON.stringify(session);
  sessionStorage.setItem(KEY, raw);
  localStorage.setItem(KEY, raw);
}

export function signOut() {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
}

export const DEMO_MERCHANT: Session = {
  role: "merchant",
  name: "Amy Tan",
  email: "amy@sudutkopi.my",
  storeName: "Sudut Kopi",
};

/** The demo creator: Mia Teh, whose order co-1 is the first one on the merchant side. */
export const DEMO_CREATOR: Session = {
  role: "creator",
  name: "Mia Teh",
  email: "mia@creator.pop.my",
  creatorHandle: "mia.tandian",
};

/** Only allow in-app relative paths as a post-login destination. */
export function safeNext(next: string | null | undefined, fallback = "/app") {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  return next.replace(/^\/(en|zh|ms)(?=\/|$)/, "") || fallback;
}

/**
 * The two seeded test accounts (TEST-ACCOUNTS.md). The server holds the real credentials; these are
 * only here so the demo buttons can fill the login form.
 */
export const TEST_ACCOUNTS: { email: string; password: string; session: Session }[] = [
  { email: DEMO_MERCHANT.email, password: "pop12345", session: DEMO_MERCHANT },
  { email: DEMO_CREATOR.email, password: "pop12345", session: DEMO_CREATOR },
];

type AuthResult = { ok: true; session: Session } | { ok: false; code: string; message: string };

async function post(path: string, body: unknown): Promise<AuthResult> {
  try {
    const res = await fetch(`/api/v1/auth/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, code: data.code ?? "ERROR", message: data.message ?? res.statusText };
    return { ok: true, session: { ...data.session, token: data.token } };
  } catch {
    return { ok: false, code: "NETWORK", message: "Cannot reach the server" };
  }
}

/** Signs in on the server. On success the session (with token) is stored for this tab. */
export async function login(email: string, password: string): Promise<AuthResult> {
  const r = await post("login", { email: email.trim(), password });
  if (r.ok) signIn(r.session);
  return r;
}

export async function signup(input: { role: Role; email: string; password: string; name: string; storeName?: string }): Promise<AuthResult> {
  const r = await post("signup", input);
  if (r.ok) signIn(r.session);
  return r;
}
