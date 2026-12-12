import { NextResponse } from "next/server";
import { getBoard } from "@/lib/referrals/queries";
import { db, schema } from "@/lib/db";
import { ageOn } from "@/lib/format";
import { nowDemo } from "@/lib/time";

export const dynamic = "force-dynamic";

export type PatientRow = {
  id: string; name: string; age: number; sex: "F" | "M"; city: string;
  openReferrals: number; level: "rosu" | "galben" | "verde" | "none"; conditions: string[]; lastUpdate: string | null;
};

/** Lista pacienților cu starea trimiterilor (fără CNP/telefon: acestea se văd doar în fișă, care e auditată). */
export function listPatients(): PatientRow[] {
  const board = getBoard();
  const now = nowDemo();
  const rank = { rosu: 0, galben: 1, none: 2, verde: 3 } as const;
  return db.select().from(schema.patients).all().map((p) => {
    const refs = board.items.filter((i) => i.patientId === p.id);
    const open = refs.filter((r) => ["emisa", "programata", "efectuata"].includes(r.status));
    const worst = [...refs].sort((a, b) => rank[a.alert.level] - rank[b.alert.level])[0]?.alert.level ?? "none";
    return {
      id: p.id, name: `${p.firstName} ${p.lastName}`, age: ageOn(p.birthDate, now), sex: p.sex, city: p.city,
      openReferrals: open.length, level: open.length ? worst : refs.length ? "verde" : "none", conditions: p.conditions,
      lastUpdate: refs.map((r) => r.updatedAt).sort().pop() ?? null,
    };
  }).sort((a, b) => rank[a.level] - rank[b.level] || a.name.localeCompare(b.name, "ro"));
}

export function GET() {
  return NextResponse.json({ patients: listPatients() }, { headers: { "Cache-Control": "no-store" } });
}
