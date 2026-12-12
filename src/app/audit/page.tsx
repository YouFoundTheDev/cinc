import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AuditView } from "@/components/audit-view";
import { audit, listAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const s = await getSession();
  if (s?.r !== "medic") {
    return (
      <main className="mx-auto max-w-xl px-10 py-24 text-center">
        <ShieldAlert className="mx-auto size-12 text-rosu" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold text-ink">Acces permis doar medicului</h1>
        <p className="mt-2 text-muted-foreground">Jurnalul de audit poate fi consultat și verificat doar de utilizatorii cu rol de medic.</p>
        <Link href="/" className="mt-6 inline-block font-medium text-bucla hover:underline">Înapoi la panou</Link>
      </main>
    );
  }
  await audit({ actor: s.n, role: s.r, action: "audit.vizualizare", purpose: "Consultare jurnal de audit", data: "Intrări de audit (fără date clinice)" });
  return <AuditView initial={await listAudit(300)} />;
}
