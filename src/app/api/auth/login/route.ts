import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { checkCredentials } from "@/lib/auth/users";
import { createSessionToken, SESSION_COOKIE, SESSION_TTL_SECS } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

// limitare simplă a încercărilor (în memorie): 6 eșecuri / minut / IP
const g = globalThis as unknown as { __cincLogin?: Map<string, number[]> };
const attempts: Map<string, number[]> = (g.__cincLogin ??= new Map<string, number[]>());

export async function POST(req: Request) {
  const parsed = z.object({ username: z.string().min(1).max(40), password: z.string().min(1).max(200) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Completați utilizatorul și parola" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const now = Date.now();
  const recent = (attempts.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 6) return NextResponse.json({ error: "Prea multe încercări. Reîncercați peste un minut." }, { status: 429 });

  const acc = checkCredentials(parsed.data.username, parsed.data.password);
  if (!acc) {
    attempts.set(ip, [...recent, now]);
    await audit({ actor: parsed.data.username.slice(0, 40), role: "necunoscut", action: "auth.login_esuat", purpose: "Încercare de autentificare eșuată", data: "Utilizator/parolă" });
    return NextResponse.json({ error: "Utilizator sau parolă incorecte" }, { status: 401 });
  }
  attempts.delete(ip);
  await audit({ actor: acc.name, role: acc.role, action: "auth.login", purpose: "Autentificare în aplicație", data: "Sesiune nouă" });
  const res = NextResponse.json({ ok: true, name: acc.name, role: acc.role });
  res.cookies.set(SESSION_COOKIE, createSessionToken({ u: acc.username, n: acc.name, r: acc.role }), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_TTL_SECS,
  });
  return res;
}
