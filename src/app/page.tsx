import { count } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { fhirAvailable } from "@/lib/fhir/client";
import { Wordmark } from "@/components/loop-mark";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [patients] = db.select({ n: count() }).from(schema.patients).all();
  const [referrals] = db.select({ n: count() }).from(schema.referrals).all();
  const fhir = await fhirAvailable();
  const stats = [
    { label: "Pacienți sintetici", value: patients.n },
    { label: "Trimiteri în circuit", value: referrals.n },
    { label: "HAPI FHIR R4", value: fhir ? "conectat" : "indisponibil" },
  ];
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-12 px-10 py-16">
      <Wordmark tagline />
      <div>
        <h1 className="max-w-3xl text-5xl font-bold leading-[1.1] text-ink">
          Trimiterea pleacă de la medicul de familie și trebuie să se întoarcă.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
          Faza 0 — schelet, bază de date și date sintetice pregătite. Panoul cabinetului urmează în Faza 1.
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-5">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-hartie p-6">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="mt-2 font-heading text-4xl font-bold text-ink">{s.value}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
