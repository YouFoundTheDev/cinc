import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/auth/server";
import { runAlertTick } from "@/lib/alerts-engine";
import { publish } from "@/lib/events/bus";
import { getClockOffsetDays, setClockOffsetDays } from "@/lib/time";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.union([z.object({ addDays: z.number().int().min(1).max(120) }), z.object({ setDays: z.number().int().min(0).max(365) })]);

/** Ceasul demo: +1 / +7 / +14 zile. Apoi rulează motorul de alerte (alerte live + expirări). */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Cerere invalidă" }, { status: 400 });
  const next = "addDays" in parsed.data ? (await getClockOffsetDays()) + parsed.data.addDays : parsed.data.setDays;
  await setClockOffsetDays(next);
  await publish({ kind: "clock.changed", data: { offsetDays: next } });
  const result = await runAlertTick();
  const s = await getSession();
  await audit({ actor: s?.n ?? "necunoscut", role: s?.r ?? "necunoscut", action: "demo.ceas", purpose: "Mutare ceas demo", data: `Ziua +${next}` });
  return NextResponse.json({ offsetDays: next, ...result });
}
