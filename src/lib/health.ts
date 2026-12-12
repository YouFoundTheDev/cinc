import { count, inArray } from "drizzle-orm";
import { verifyAuditChain } from "./audit";
import { db, schema } from "./db";
import { fhirAvailable, fhirInternal } from "./fhir/client";
import { getCallMode, effectiveMode } from "./voice/calls";
import { realContactAllowed } from "./voice/context";
import { getClient, phoneConfigured } from "./voice/elevenlabs";

export type Check = { id: string; label: string; status: "ok" | "warn" | "fail"; detail: string };
const t = (ms = 7000) => AbortSignal.timeout(ms);

async function run(id: string, label: string, fn: () => Promise<Omit<Check, "id" | "label">>): Promise<Check> {
  try { return { id, label, ...(await fn()) }; } catch (e) { return { id, label, status: "fail", detail: (e as Error).message.slice(0, 140) }; }
}

/** Verificare înainte de prezentare: tot ce trebuie să funcționeze pentru demo, cu mesaje clare. */
export async function runHealthChecks(): Promise<Check[]> {
  const url = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
  const checks = await Promise.all([
    run("db", "Baza de date (Postgres)", async () => {
      const [[pc], [rc]] = await Promise.all([db.select({ n: count() }).from(schema.patients), db.select({ n: count() }).from(schema.referrals)]);
      const p = pc.n, r = rc.n;
      const driver = process.env.DATABASE_URL ? "Supabase (Postgres)" : "PGlite local";
      return { status: p >= 40 ? "ok" : "warn", detail: `${driver} · ${p} pacienți sintetici, ${r} trimiteri` };
    }),
    run("fhir", "Server FHIR R4", async () => {
      if (fhirInternal()) {
        const { storeCounts } = await import("./fhir/store");
        const c = await storeCounts();
        const n = Object.values(c).reduce((a, b) => a + b, 0);
        return { status: (c.Task ?? 0) >= 30 ? "ok" : "warn", detail: `server FHIR integrat (Postgres) · ${n} resurse, ${c.Task ?? 0} Task · /fhir/metadata` };
      }
      if (!(await fhirAvailable())) return { status: "fail", detail: "HAPI nu răspunde. Pornește: colima start && docker compose up -d" };
      const base = process.env.FHIR_BASE_URL ?? "http://localhost:8090/fhir";
      const j = (await (await fetch(`${base}/Task?_summary=count`, { signal: t() })).json()) as { total?: number };
      return { status: (j.total ?? 0) >= 30 ? "ok" : "warn", detail: `conectat, ${j.total ?? 0} resurse Task` };
    }),
    run("tunel", "Tunel public + unelte agent", async () => {
      if (!url) return { status: "fail", detail: "PUBLIC_BASE_URL lipsește. Rulează: pnpm tunnel" };
      const res = await fetch(`${url}/api/tools/cauta_locuri_disponibile`, { method: "POST", headers: { "content-type": "application/json", "x-cinc-secret": process.env.TOOLS_SHARED_SECRET ?? "" }, body: JSON.stringify({ referral_id: "r-001" }), signal: t(9000) });
      if (!res.ok) return { status: "fail", detail: `Tunelul răspunde ${res.status}. Rulează: pnpm tunnel (apoi agentul se actualizează singur)` };
      const j = (await res.json()) as { succes?: boolean };
      return { status: j.succes ? "ok" : "warn", detail: `${url.replace("https://", "")} — uneltele răspund` };
    }),
    run("agent", "Agent ElevenLabs", async () => {
      if (!process.env.ELEVENLABS_API_KEY || !process.env.ELEVENLABS_AGENT_ID) return { status: "warn", detail: "Fără chei ElevenLabs: apelurile rulează simulat" };
      const a = await getClient().conversationalAi.agents.get(process.env.ELEVENLABS_AGENT_ID);
      return { status: "ok", detail: `${a.name} · ${a.agentId.slice(0, 14)}…` };
    }),
    run("telefon", "Telefonie (Twilio → ElevenLabs)", async () => {
      const sid = process.env.TWILIO_ACCOUNT_SID; const user = process.env.TWILIO_API_KEY_SID || sid; const secret = process.env.TWILIO_API_KEY_SECRET || process.env.TWILIO_AUTH_TOKEN;
      if (!sid || !secret) return { status: "warn", detail: "Fără chei Twilio" };
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}.json`, { headers: { Authorization: `Basic ${Buffer.from(`${user}:${secret}`).toString("base64")}` }, signal: t() });
      const j = (await res.json()) as { status?: string; message?: string };
      if (!res.ok || j.status !== "active") return { status: "fail", detail: `Cont Twilio: ${j.status ?? j.message ?? res.status}` };
      return { status: phoneConfigured() ? "ok" : "warn", detail: phoneConfigured() ? "cont activ, număr importat în ElevenLabs" : "cont activ, dar lipsește numărul importat (ELEVENLABS_AGENT_PHONE_NUMBER_ID)" };
    }),
    run("ai", "AI pentru rezumat HL7 (OpenRouter)", async () => {
      const key = process.env.OPENROUTER_API_KEY;
      if (!key) return { status: process.env.ANTHROPIC_API_KEY ? "ok" : "warn", detail: process.env.ANTHROPIC_API_KEY ? "folosește API-ul Anthropic direct" : "Fără cheie: rezumat calculat local" };
      const res = await fetch("https://openrouter.ai/api/v1/auth/key", { headers: { Authorization: `Bearer ${key}` }, signal: t() });
      return res.ok ? { status: "ok", detail: `cheie validă · model ${process.env.OPENROUTER_MODEL || "anthropic/claude-sonnet-5.5"}` } : { status: "fail", detail: `OpenRouter ${res.status}: cheie respinsă` };
    }),
    run("mod", "Mod apel „Sună pacientul”", async () => {
      const req = await getCallMode(); const eff = effectiveMode(req);
      return { status: eff.mode === "telefon" ? "ok" : "warn", detail: `cerut: ${req} · efectiv: ${eff.mode}${eff.reason ? ` (${eff.reason})` : ""}` };
    }),
    run("sig", "Siguranță apeluri", async () => {
      const phones = [process.env.DEMO_PATIENT_PHONE, process.env.DEMO_PATIENT_PHONE_2].filter((x): x is string => !!x);
      const ph = phones.map((x) => `${x.slice(0, 5)}…${x.slice(-3)}`).join(" și ");
      // verificare efectivă, pe pacienții din baza de date: cine sună REAL și cine e simulat
      const rows = await db.select({ id: schema.patients.id, first: schema.patients.firstName, last: schema.patients.lastName, phone: schema.patients.phone }).from(schema.patients).where(inArray(schema.patients.id, ["p-001", "p-012"]));
      const who = rows.map((r) => `${r.first} ${r.last}: ${realContactAllowed(r.phone) ? "REAL" : "simulat"}`).join(" · ");
      return phones.length ? { status: "ok", detail: `apelurile reale merg doar către ${ph} (${who}); ceilalți pacienți: simulat` } : { status: "warn", detail: "DEMO_PATIENT_PHONE lipsește: nicio convorbire reală nu poate porni" };
    }),
    run("secrete", "Secrete și conturi", async () => {
      const missing = ["SESSION_SECRET", "TOOLS_SHARED_SECRET", "DEMO_MEDIC_PASSWORD", "DEMO_ASISTENT_PASSWORD"].filter((k) => !process.env[k]);
      return missing.length ? { status: "warn", detail: `lipsesc din .env: ${missing.join(", ")} (se folosesc valori de dezvoltare)` } : { status: "ok", detail: "secrete și parole setate în .env" };
    }),
    run("audit", "Jurnal de audit (lanț de hash)", async () => {
      const v = await verifyAuditChain();
      return v.ok ? { status: "ok", detail: `lanț intact, ${v.count} intrări` } : { status: "fail", detail: `integritate compromisă la #${v.brokenAt}: ${v.reason}` };
    }),
  ]);
  return checks;
}
