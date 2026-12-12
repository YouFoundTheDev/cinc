import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { FileCode2 } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { db, schema } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { getBoard } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

const STATUS = { in_asteptare: ["Așteaptă validarea", "bg-galben-soft text-galben"], validat: ["Procesat", "bg-verde-soft text-verde"], respins: ["Respins", "bg-rosu-soft text-rosu"] } as const;

export default async function Hl7Index() {
  const b = await getBoard();
  const rows = await db.select({ m: schema.hl7Messages, p: schema.patients }).from(schema.hl7Messages)
    .leftJoin(schema.referrals, eq(schema.hl7Messages.referralId, schema.referrals.id))
    .leftJoin(schema.patients, eq(schema.referrals.patientId, schema.patients.id))
    .orderBy(desc(schema.hl7Messages.receivedAt));
  return (
    <PageShell title="Mesaje HL7" now={b.now} clockOffsetDays={b.clockOffsetDays}
      subtitle="Mesaje primite de la spitale (ADT^A03 externare, MDM^T02 scrisoare medicală). Endpoint: POST /api/hl7, răspuns ACK HL7.">
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-hartie" data-testid="hl7-list">
        {rows.map(({ m, p }) => {
          const st = STATUS[m.status];
          return (
            <li key={m.id}>
              <Link href={`/hl7/${m.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-secondary/50">
                <FileCode2 className="size-6 text-bucla" aria-hidden />
                <span className="w-28 font-mono font-semibold text-ink">{m.messageType}</span>
                <span className="flex-1 text-ink/85">{p ? `${p.firstName} ${p.lastName}` : "Pacient neidentificat"}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${st[1]}`}>{st[0]}</span>
                <span className="w-40 text-right text-sm text-muted-foreground">{fmtDateTime(m.receivedAt)}</span>
              </Link>
            </li>
          );
        })}
        {rows.length === 0 && <li className="px-5 py-14 text-center text-muted-foreground">Niciun mesaj primit încă. Tasta D → „Trimite mesajul HL7 de externare” sau POST pe /api/hl7.</li>}
      </ul>
    </PageShell>
  );
}
