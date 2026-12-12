export const FHIR_BASE = (process.env.FHIR_BASE_URL ?? "http://localhost:8090/fhir").replace(/\/$/, "");

/**
 * Fără `FHIR_BASE_URL`, pe Vercel (sau cu `FHIR_INTERNAL=1`) folosim serverul FHIR integrat (Postgres, vezi store.ts / ruta /fhir);
 * altfel vorbim HTTP cu HAPI (Docker, local).
 */
export const fhirInternal = () => !process.env.FHIR_BASE_URL && (!!process.env.VERCEL || !!process.env.FHIR_INTERNAL);

export type FhirResource = { resourceType: string; id?: string; [k: string]: unknown };

async function fhirFetch(path: string, init: RequestInit = {}, timeoutMs = 8000) {
  const res = await fetch(`${FHIR_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/fhir+json", Accept: "application/fhir+json", ...init.headers },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  return res;
}

export async function fhirAvailable(): Promise<boolean> {
  if (fhirInternal()) return true; // în aceeași bază de date ca restul aplicației
  try {
    const res = await fhirFetch("/metadata?_summary=true", {}, 2500);
    return res.ok;
  } catch {
    return false;
  }
}

/** Trimite un Bundle de tip transaction. Aruncă la eroare HTTP. */
export async function fhirTransaction(entries: { resource?: FhirResource; method: "PUT" | "POST" | "DELETE"; url: string }[], timeoutMs = 20000) {
  if (fhirInternal()) {
    const { storeTransaction } = await import("./store");
    return storeTransaction(entries as import("./store").TxEntry[]);
  }
  const bundle = {
    resourceType: "Bundle",
    type: "transaction",
    entry: entries.map((e) => ({
      ...(e.resource ? { resource: e.resource } : {}),
      request: { method: e.method, url: e.url },
    })),
  };
  const res = await fhirFetch("/", { method: "POST", body: JSON.stringify(bundle) }, timeoutMs);
  if (!res.ok) throw new Error(`FHIR transaction ${res.status}: ${(await res.text()).slice(0, 500)}`);
  return res.json();
}

export async function fhirPut(resource: FhirResource) {
  if (fhirInternal()) { const { storePut } = await import("./store"); return (await storePut(resource)).resource; }
  const res = await fhirFetch(`/${resource.resourceType}/${resource.id}`, { method: "PUT", body: JSON.stringify(resource) });
  if (!res.ok) throw new Error(`FHIR PUT ${resource.resourceType}/${resource.id} ${res.status}`);
  return res.json();
}

export async function fhirRead(type: string, id: string) {
  if (fhirInternal()) { const { storeRead } = await import("./store"); return storeRead(type, id); }
  const res = await fhirFetch(`/${type}/${id}`);
  if (!res.ok) return null;
  return res.json();
}
