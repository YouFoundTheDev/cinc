import { NextResponse } from "next/server";
import { restoreTamper, tamperForDemo } from "@/lib/audit";
import { requireSession } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

/** DEMO: alterează o intrare din jurnal (ocolind protecția) ca să se vadă că verificarea o detectează. */
export async function POST() {
  const g = await requireSession("medic");
  if ("error" in g) return g.error;
  const r = await tamperForDemo();
  return r ? NextResponse.json({ ok: true, ...r }) : NextResponse.json({ error: "Jurnal gol" }, { status: 409 });
}

export async function DELETE() {
  const g = await requireSession("medic");
  if ("error" in g) return g.error;
  return NextResponse.json({ ok: await restoreTamper() });
}
