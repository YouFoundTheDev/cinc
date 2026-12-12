import { NextResponse } from "next/server";
import { audit, listAudit, verifyAuditChain } from "@/lib/audit";
import { requireSession } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const g = await requireSession("medic");
  if ("error" in g) return g.error;
  return NextResponse.json({ rows: await listAudit(300) }, { headers: { "Cache-Control": "no-store" } });
}

/** „Verifică integritatea jurnalului”: recalculează lanțul de hash-uri. */
export async function POST() {
  const g = await requireSession("medic");
  if ("error" in g) return g.error;
  const v = await verifyAuditChain();
  await audit({ actor: g.session.n, role: g.session.r, action: "audit.verificare", purpose: "Verificare integritate jurnal de audit", data: v.ok ? `Lanț intact (${v.count} intrări)` : `LANȚ RUPT la #${v.brokenAt}` });
  return NextResponse.json(v);
}
