import { createHmac, timingSafeEqual } from "node:crypto";

/** Secret partajat pentru server tools. Dacă nu e setat (dev local), acceptăm doar cereri fără tunel. */
export function toolsAuthorized(req: Request): boolean {
  const secret = process.env.TOOLS_SHARED_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  const got = req.headers.get("x-cinc-secret") ?? "";
  const a = Buffer.from(got), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}


/**
 * Verifică antetul ElevenLabs-Signature (`t=<unix>,v0=<hmac-sha256 hex>` peste `${t}.${corp}`),
 * cu toleranță de 30 de minute — aceeași schemă ca `webhooks.constructEvent` din SDK, dar fără să
 * ceară o cheie API doar pentru verificare.
 */
export function verifyElevenLabsSignature(rawBody: string, header: string, secret: string, now = Date.now()): boolean {
  const parts = header.split(",");
  const t = parts.find((p) => p.startsWith("t="))?.slice(2);
  const v0 = parts.find((p) => p.startsWith("v0="));
  if (!t || !v0 || !secret) return false;
  if (Number(t) * 1000 < now - 30 * 60_000) return false;
  const expected = "v0=" + createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const a = Buffer.from(v0), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
