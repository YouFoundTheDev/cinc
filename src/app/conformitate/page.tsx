import { count } from "drizzle-orm";
import { Bot, Database, FileCheck2, Fingerprint, Lock, ShieldCheck, Stethoscope, Workflow } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { verifyAuditChain } from "@/lib/audit";
import { isValidCnp } from "@/lib/cnp";
import { db, schema } from "@/lib/db";
import { getBoard } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

function Card({ icon: Icon, title, children, testid }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode; testid?: string }) {
  return (
    <section className="rounded-2xl border border-border bg-hartie p-6" data-testid={testid}>
      <h2 className="mb-3 flex items-center gap-2.5 text-lg font-bold text-ink"><span className="grid size-9 place-items-center rounded-lg bg-accent text-bucla"><Icon className="size-5" /></span>{title}</h2>
      <div className="space-y-2 text-[0.95rem] leading-relaxed text-ink/85">{children}</div>
    </section>
  );
}
const Li = ({ children }: { children: React.ReactNode }) => <li className="flex gap-2.5"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-bucla" /><span>{children}</span></li>;

export default async function ConformitatePage() {
  const [b, patients, [eventsRow], audit] = await Promise.all([
    getBoard(),
    db.select().from(schema.patients),
    db.select({ n: count() }).from(schema.events),
    verifyAuditChain(),
  ]);
  const validCnp = patients.filter((p) => isValidCnp(p.cnp)).length;
  const events = eventsRow.n;
  return (
    <PageShell title="Securitate și conformitate" now={b.now} clockOffsetDays={b.clockOffsetDays}
      subtitle="Ce protejează CINC, cum se poate verifica pe loc și ce lipsește încă pentru un cabinet real.">
      <div className="grid grid-cols-3 gap-4" data-testid="conf-facts">
        <div className="rounded-2xl bg-verde-soft p-5"><div className="font-heading text-4xl font-extrabold text-verde">{patients.length}</div><div className="font-medium text-ink">pacienți — toți sintetici</div><div className="text-sm text-ink/70">{validCnp === 0 ? "niciun CNP nu are cifră de control validă" : `${validCnp} CNP-uri valide (verifică!)`}</div></div>
        <div className={`rounded-2xl p-5 ${audit.ok ? "bg-verde-soft" : "bg-rosu-soft"}`}><div className={`font-heading text-4xl font-extrabold ${audit.ok ? "text-verde" : "text-rosu"}`}>{audit.count}</div><div className="font-medium text-ink">intrări în jurnalul de audit</div><div className="text-sm text-ink/70">{audit.ok ? "lanț de hash intact" : `rupt la #${audit.brokenAt}`}</div></div>
        <div className="rounded-2xl bg-accent p-5"><div className="font-heading text-4xl font-extrabold text-bucla">{events}</div><div className="font-medium text-ink">evenimente în fișele trimiterilor</div><div className="text-sm text-ink/70">apeluri, programări, mesaje HL7, validări</div></div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-6">
        <Card icon={Database} title="Date: doar sintetice, minimizate" testid="conf-date">
          <ul className="space-y-1.5">
            <Li>Toate cele 40 de persoane sunt inventate; CNP-urile poartă marcajul „SINTETIC” și cifră de control invalidă intenționat.</Li>
            <Li>Lista de pacienți nu arată CNP sau telefon; apar doar în fișă, iar deschiderea fișei este înregistrată.</Li>
            <Li>Jurnalul de audit păstrează identificatori (p-001) și categorii de date, niciodată CNP sau conținut clinic.</Li>
            <Li>Apelurile reale pornesc doar către numărul demo din lista permisă; ceilalți pacienți se apelează simulat.</Li>
          </ul>
        </Card>
        <Card icon={Fingerprint} title="Roluri și acces" testid="conf-roluri">
          <table className="w-full text-left text-[0.92rem]"><thead className="text-muted-foreground"><tr><th className="py-1 font-medium">Acțiune</th><th className="py-1 font-medium">Medic</th><th className="py-1 font-medium">Asistent(ă)</th></tr></thead>
            <tbody className="divide-y divide-border">
              {[["Vede panoul și fișele", "da", "da"], ["Sună pacientul, notează, emite trimitere", "da", "da"], ["Validează rezumatul HL7 / închide circuitul", "da", "nu"], ["Vede și verifică jurnalul de audit", "da", "nu"], ["Mută manual starea unei trimiteri", "da", "nu"]].map(([a, m, n]) => (
                <tr key={a}><td className="py-1.5">{a}</td><td className="py-1.5 font-semibold text-verde">{m}</td><td className={`py-1.5 font-semibold ${n === "da" ? "text-verde" : "text-rosu"}`}>{n}</td></tr>
              ))}
            </tbody></table>
          <p className="pt-1 text-sm text-muted-foreground">Autentificare cu sesiune semnată (cookie HttpOnly), limitare a încercărilor de login; rolul se verifică și în server, nu doar în interfață.</p>
        </Card>
        <Card icon={ShieldCheck} title="Jurnal de audit înlănțuit prin hash" testid="conf-audit">
          <ul className="space-y-1.5">
            <Li>Fiecare intrare conține hash-ul celei precedente (SHA-256): cine, când, ce date, în ce scop.</Li>
            <Li>Baza de date respinge UPDATE și DELETE pe jurnal; orice modificare ocolită se vede la verificare.</Li>
            <Li>„Verifică integritatea” recalculează tot lanțul și arată intrarea ruptă. Se loghează: fișe deschise, apeluri, mesaje HL7, validări, acțiunile agentului.</Li>
          </ul>
        </Card>
        <Card icon={Bot} title="Agentul vocal AI: limite clare" testid="conf-ai">
          <ul className="space-y-1.5">
            <Li>Se prezintă din prima frază ca asistent AI; răspunde sincer dacă e întrebat.</Li>
            <Li>Nu dă niciodată sfaturi medicale. Întrebările medicale sau despre costuri sunt notate și predate cabinetului.</Li>
            <Li>Simptome noi sau agravare: predare imediată către medic (apare în Inbox, alertă roșie), cu trimitere la 112 dacă e urgență.</Li>
            <Li>Poate face doar patru lucruri: caută locuri, programează, notează o barieră, predă medicului. Fiecare apel are transcript și rezumat salvate.</Li>
          </ul>
        </Card>
        <Card icon={Stethoscope} title="Medicul decide: validare umană" testid="conf-validare">
          <ul className="space-y-1.5">
            <Li>Rezumatul „Ce s-a schimbat” (Claude) este doar o propunere: medicul îl validează înainte să intre în fișă.</Li>
            <Li>Ce se aplică în fișă vine din calcul determinist din mesajul HL7, nu din textul liber al modelului; ecranul arată dacă cele două coincid.</Li>
            <Li>Mesajele cu nume sau dată de naștere diferite față de CNP sunt respinse; resursele create înainte de validare sunt marcate NEVALIDAT.</Li>
          </ul>
        </Card>
        <Card icon={Workflow} title="Standarde și integrare" testid="conf-standarde">
          <ul className="space-y-1.5">
            <Li>HL7 v2.5: ADT^A03 (externare), MDM^T02 și ORU^R01 (scrisoare); răspuns ACK (AA / AE).</Li>
            <Li>FHIR R4 (HAPI local sau server FHIR integrat pe Postgres): Patient, ServiceRequest, Task, Encounter, Condition, MedicationStatement, DocumentReference.</Li>
            <Li>Server tools și webhook-uri protejate cu secret partajat / semnătură HMAC; secretele stau doar în .env.</Li>
          </ul>
        </Card>
      </div>

      <section className="mt-6 rounded-2xl border border-galben/40 bg-galben-soft/50 p-6" data-testid="conf-lipsuri">
        <h2 className="mb-3 flex items-center gap-2.5 text-lg font-bold text-ink"><span className="grid size-9 place-items-center rounded-lg bg-galben-soft text-galben"><FileCheck2 className="size-5" /></span>Ce lipsește pentru un cabinet real (transparent)</h2>
        <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-[0.95rem] text-ink/85">
          <Li>Integrare cu PIAS/CNAS reală (acum: mesaje HL7 simulate cu aceleași structuri).</Li>
          <Li>Evaluare de impact (DPIA) și acorduri de prelucrare cu furnizorii (ElevenLabs, Twilio, OpenRouter).</Li>
          <Li>Consimțământul pacientului pentru apel automat și pentru consemnarea convorbirii.</Li>
          <Li>Găzduire și date în UE, politici de retenție pentru transcripturi.</Li>
          <Li>Autentificare cu parolă individuală / 2FA și gestionarea conturilor (acum: două conturi de demo).</Li>
          <Li>Audit extern și teste de penetrare înainte de utilizare clinică.</Li>
        </div>
        <p className="mt-3 flex items-center gap-2 text-sm text-ink/70"><Lock className="size-4" aria-hidden />Prototip de hackathon: demonstrează fluxul și controalele, nu înlocuiește o certificare.</p>
      </section>
    </PageShell>
  );
}
