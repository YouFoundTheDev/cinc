import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";
import { capabilityStatement, storeDelete, storePut, storeRead, storeSearch, storeTransaction, type Res, type TxEntry } from "@/lib/fhir/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const JSON_FHIR = { "Content-Type": "application/fhir+json; charset=utf-8" };
const out = (body: unknown, status = 200) => new NextResponse(JSON.stringify(body), { status, headers: JSON_FHIR });
const outcome = (status: number, text: string) => out({ resourceType: "OperationOutcome", issue: [{ severity: "error", code: status === 404 ? "not-found" : "invalid", diagnostics: text }] }, status);

/** /fhir/metadata e public (ca la orice server FHIR); restul cere sesiune sau secretul partajat. */
function authorized(req: NextRequest) {
  if (verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value)) return true;
  const sec = process.env.TOOLS_SHARED_SECRET;
  return !!sec && req.headers.get("x-cinc-secret") === sec;
}

async function handle(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  const parts = (await ctx.params).path ?? [];
  if (req.method === "GET" && parts[0] === "metadata") return out(capabilityStatement());
  if (!authorized(req)) return outcome(401, "Autentificare necesară (sesiune sau x-cinc-secret)");
  try {
    if (parts.length === 0) {
      if (req.method !== "POST") return outcome(405, "Doar POST (Bundle transaction) pe rădăcină");
      const b = (await req.json()) as { resourceType?: string; type?: string; entry?: { resource?: Res; request: { method: TxEntry["method"]; url: string } }[] };
      if (b.resourceType !== "Bundle" || b.type !== "transaction") return outcome(400, "Se așteaptă un Bundle de tip transaction");
      return out(await storeTransaction((b.entry ?? []).map((e) => ({ resource: e.resource, method: e.request.method, url: e.request.url }))));
    }
    const [type, id] = parts;
    if (req.method === "GET" && !id) return out(await storeSearch(type, req.nextUrl.searchParams));
    if (req.method === "GET") { const r = await storeRead(type, id); return r ? out(r) : outcome(404, `${type}/${id} nu există`); }
    if (req.method === "PUT" && id) {
      const body = (await req.json()) as Res;
      const { resource, created } = await storePut({ ...body, resourceType: type, id });
      return out(resource, created ? 201 : 200);
    }
    if (req.method === "DELETE" && id) { await storeDelete(type, id); return new NextResponse(null, { status: 204 }); }
    return outcome(405, "Operație neacceptată");
  } catch (e) {
    return outcome(400, (e as Error).message.slice(0, 300));
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
