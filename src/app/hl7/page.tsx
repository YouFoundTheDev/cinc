import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { Wordmark } from "@/components/loop-mark";

export const dynamic = "force-dynamic";

export default function Hl7Index() {
  const rows = db.select().from(schema.hl7Messages).orderBy(desc(schema.hl7Messages.receivedAt)).all();
  return (
    <main className="mx-auto w-full max-w-4xl px-10 py-10">
      <Link href="/" aria-label="CINC"><Wordmark /></Link>
      <h1 className="mt-8 text-3xl font-bold text-ink">Mesaje HL7 primite</h1>
      <ul className="mt-6 divide-y divide-border rounded-2xl border border-border bg-hartie">
        {rows.map((m) => (
          <li key={m.id}><Link href={`/hl7/${m.id}`} className="flex items-center justify-between px-5 py-4 hover:bg-secondary/50"><span className="font-mono font-medium text-ink">{m.messageType}</span><span className="text-sm text-muted-foreground">{m.status} · {fmtDateTime(m.receivedAt)}</span></Link></li>
        ))}
        {rows.length === 0 && <li className="px-5 py-8 text-center text-muted-foreground">Niciun mesaj primit încă. POST pe /api/hl7 sau tasta D → „Trimite mesajul HL7”.</li>}
      </ul>
    </main>
  );
}
