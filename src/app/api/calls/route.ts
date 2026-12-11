import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/auth/server";
import { effectiveMode, getCallMode, setCallMode, startCall } from "@/lib/voice/calls";

export const dynamic = "force-dynamic";

const body = z.object({
  referralId: z.string(),
  mode: z.enum(["telefon", "browser", "simulat"]).optional(),
  scenario: z.enum(["reprogramare", "escaladare", "fara_raspuns"]).optional(),
});

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Cerere invalidă" }, { status: 400 });
  try {
    const { call, note } = await startCall(parsed.data.referralId, parsed.data);
    const s = await getSession();
    audit({ actor: s?.n ?? "necunoscut", role: s?.r ?? "necunoscut", action: "apel.initiat", subject: call.patientId, purpose: "Reamintire trimitere / programare prin agent vocal AI", data: `Nume, telefon, specialitate, date trimitere · mod: ${call.mode}` });
    return NextResponse.json({ call, note });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
}

export function GET() {
  const requested = getCallMode();
  return NextResponse.json({ requested, effective: effectiveMode(requested) });
}

/** Schimbă modul implicit de apel (panoul demo): telefon | browser | simulat. */
export async function PUT(req: Request) {
  const parsed = z.object({ mode: z.enum(["telefon", "browser", "simulat"]) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Cerere invalidă" }, { status: 400 });
  setCallMode(parsed.data.mode);
  return NextResponse.json({ requested: parsed.data.mode, effective: effectiveMode(parsed.data.mode) });
}
