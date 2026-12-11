import { NextResponse } from "next/server";
import { validateLetter } from "@/lib/hl7/ingest";
import { CABINET } from "@/lib/seed/data";

export const dynamic = "force-dynamic";

/** Validarea medicului. Rolurile (doar medicul poate valida) se impun în faza 5. */
export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    return NextResponse.json({ ok: true, ...(await validateLetter(id, { name: CABINET.doctorName })) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 });
  }
}
