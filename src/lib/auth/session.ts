import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "cinc_session";
export const SESSION_TTL_SECS = 12 * 3600;

export type Role = "medic" | "asistent";
export type Session = { u: string; n: string; r: Role; exp: number };

const secret = () => process.env.SESSION_SECRET || "cinc-dev-secret-schimba-in-env";

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function createSessionToken(s: Omit<Session, "exp">, now = Date.now()): string {
  const payload = b64(JSON.stringify({ ...s, exp: Math.floor(now / 1000) + SESSION_TTL_SECS }));
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined | null, now = Date.now()): Session | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Session;
    if (!s.u || (s.r !== "medic" && s.r !== "asistent") || s.exp * 1000 < now) return null;
    return s;
  } catch { return null; }
}

export function readCookie(header: string | null, name: string): string | undefined {
  return header?.split(/;\s*/).map((p) => p.split("=")).find(([k]) => k === name)?.[1];
}
