/**
 * Server FHIR R4 integrat (subset), pe Postgres. Pe Vercel (unde nu rulează HAPI) ține locul HAPI-ului:
 * aceleași resurse (Patient, ServiceRequest, Task, Encounter, Condition, MedicationStatement, DocumentReference),
 * aceleași operații pe care le folosește aplicația (transaction Bundle, PUT, read) + search simplu, expuse pe /fhir.
 */
import { and, eq, sql } from "drizzle-orm";
import { db, ready, schema } from "../db";

export type Res = { resourceType: string; id?: string; [k: string]: unknown };
const T = schema.fhirResources;
const now = () => new Date().toISOString();

export async function storePut(resource: Res): Promise<{ resource: Res; created: boolean }> {
  await ready;
  if (!resource.resourceType || !resource.id) throw new Error("Resursa trebuie să aibă resourceType și id");
  const id = String(resource.id);
  const stored: Res = { ...resource, id, meta: { ...(resource.meta as object | undefined), lastUpdated: now() } };
  const existed = await db.select({ id: T.id }).from(T).where(and(eq(T.resourceType, resource.resourceType), eq(T.id, id)));
  await db.insert(T).values({ resourceType: resource.resourceType, id, resource: stored, updatedAt: now() })
    .onConflictDoUpdate({ target: [T.resourceType, T.id], set: { resource: stored, updatedAt: now() } });
  return { resource: stored, created: existed.length === 0 };
}

export async function storeRead(type: string, id: string): Promise<Res | null> {
  await ready;
  const [r] = await db.select().from(T).where(and(eq(T.resourceType, type), eq(T.id, id)));
  return (r?.resource as Res) ?? null;
}

export async function storeDelete(type: string, id: string): Promise<boolean> {
  await ready;
  const rows = await db.delete(T).where(and(eq(T.resourceType, type), eq(T.id, id))).returning({ id: T.id });
  return rows.length > 0;
}

/** Căutare simplă: `_id`, `patient` / `subject` (referința către Patient), `_count`, `_summary=count`. */
export async function storeSearch(type: string, params: URLSearchParams) {
  await ready;
  const conds = [eq(T.resourceType, type)];
  const ref = params.get("patient") ?? params.get("subject");
  if (ref) {
    const r = ref.includes("/") ? ref : `Patient/${ref}`;
    conds.push(sql`(${T.resource}->'subject'->>'reference' = ${r} OR ${T.resource}->'patient'->>'reference' = ${r} OR ${T.resource}->'for'->>'reference' = ${r} OR ${T.resource}->>'id' = ${r.replace("Patient/", "")} AND ${type} = 'Patient')`);
  }
  const id = params.get("_id");
  if (id) conds.push(eq(T.id, id));
  const rows = await db.select({ resource: T.resource }).from(T).where(and(...conds)).orderBy(T.id).limit(Math.min(Number(params.get("_count") ?? 50) || 50, 200));
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(T).where(and(...conds));
  return {
    resourceType: "Bundle", type: "searchset", total: n,
    entry: params.get("_summary") === "count" ? [] : rows.map((r) => ({ fullUrl: `${type}/${(r.resource as Res).id}`, resource: r.resource, search: { mode: "match" } })),
  };
}

export type TxEntry = { resource?: Res; method: "PUT" | "POST" | "DELETE"; url: string };

/** Bundle transaction: atomic; DELETE → POST → PUT (ordinea din specificația FHIR). */
export async function storeTransaction(entries: TxEntry[]) {
  await ready;
  const order = { DELETE: 0, POST: 1, PUT: 2 } as const;
  const sorted = [...entries].sort((a, b) => order[a.method] - order[b.method]);
  const out: { response: { status: string; location?: string } }[] = [];
  await db.transaction(async (tx) => {
    for (const e of sorted) {
      const [type, id] = e.url.split("/");
      if (e.method === "DELETE") {
        await tx.delete(T).where(and(eq(T.resourceType, type), eq(T.id, id)));
        out.push({ response: { status: "204 No Content" } });
        continue;
      }
      if (!e.resource) throw new Error(`Lipsește resursa pentru ${e.method} ${e.url}`);
      const rid = e.method === "POST" ? String(e.resource.id ?? `${type.toLowerCase()}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`) : id || String(e.resource.id);
      const stored: Res = { ...e.resource, resourceType: e.resource.resourceType || type, id: rid, meta: { ...(e.resource.meta as object | undefined), lastUpdated: now() } };
      await tx.insert(T).values({ resourceType: stored.resourceType, id: rid, resource: stored, updatedAt: now() })
        .onConflictDoUpdate({ target: [T.resourceType, T.id], set: { resource: stored, updatedAt: now() } });
      out.push({ response: { status: "200 OK", location: `${stored.resourceType}/${rid}` } });
    }
  });
  return { resourceType: "Bundle", type: "transaction-response", entry: out };
}

export async function storeCounts(): Promise<Record<string, number>> {
  await ready;
  const rows = await db.select({ t: T.resourceType, n: sql<number>`count(*)::int` }).from(T).groupBy(T.resourceType);
  return Object.fromEntries(rows.map((r) => [r.t, r.n]));
}

export function capabilityStatement() {
  const types = ["Patient", "ServiceRequest", "Task", "Encounter", "Condition", "MedicationStatement", "DocumentReference"];
  return {
    resourceType: "CapabilityStatement", status: "active", date: "2026-12-01", kind: "instance", fhirVersion: "4.0.1",
    format: ["json"], software: { name: "CINC FHIR (server integrat, Postgres)", version: "1.0" },
    rest: [{
      mode: "server",
      interaction: [{ code: "transaction" }],
      resource: types.map((type) => ({ type, interaction: [{ code: "read" }, { code: "update" }, { code: "delete" }, { code: "search-type" }], searchParam: [{ name: "_id", type: "token" }, { name: "patient", type: "reference" }, { name: "subject", type: "reference" }] })),
    }],
  };
}
