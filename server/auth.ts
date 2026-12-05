// Passwords: scrypt (Node built-in, no native module to install on Windows).
// Tokens: HS256 JWTs signed with a secret kept in the database file (or POP_AUTH_SECRET).
// The token travels as a Bearer header, not a cookie, because the demo runs the merchant and the
// creator in two tabs of one browser, and a cookie would be shared between them.

import crypto from "node:crypto";

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 32);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64url");
  const got = crypto.scryptSync(password, Buffer.from(salt, "base64url"), want.length);
  return crypto.timingSafeEqual(want, got);
}

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
const TTL = 7 * 24 * 3600;

export interface TokenClaims {
  sub: string;
  role: "merchant" | "creator";
  exp: number;
}

export function signToken(claims: Omit<TokenClaims, "exp">, secret: string) {
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ ...claims, exp: Math.floor(Date.now() / 1000) + TTL })}`;
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token: string, secret: string): TokenClaims | null {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const want = crypto.createHmac("sha256", secret).update(`${h}.${p}`).digest();
  const got = Buffer.from(s, "base64url");
  if (got.length !== want.length || !crypto.timingSafeEqual(want, got)) return null;
  try {
    const claims = JSON.parse(Buffer.from(p, "base64url").toString()) as TokenClaims;
    return claims.exp > Date.now() / 1000 ? claims : null;
  } catch {
    return null;
  }
}
