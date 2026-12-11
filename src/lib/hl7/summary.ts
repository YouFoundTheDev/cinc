import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { MedicationEntry } from "../db/schema";
import type { MedLine, Parsed } from "./parser";

/** Modelul cerut de proiect pentru rezumatul „Ce s-a schimbat”. */
export const SUMMARY_MODEL = "claude-sonnet-5-5";

// ——— Calcul determinist al schimbărilor (sursa de adevăr pentru ce se aplică în fișă) ———
export type MedChange = { medicament: string; schimbare: "inceput" | "oprit" | "modificat"; detalii: string; in_lista_cabinetului: boolean; vechi?: string; nou?: string };
export type DxChange = { cod: string; denumire: string; nou: boolean };
export type Changes = { diagnostice: DxChange[]; medicatie: MedChange[]; neschimbate: string[] };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const sameDrug = (a: string, b: string) => norm(a) === norm(b) || norm(a).split(" ")[0] === norm(b).split(" ")[0];

export function computeChanges(parsed: Parsed, cabinetMeds: MedicationEntry[], cabinetConditions: string[]): Changes {
  const diagnostice = parsed.diagnoses.map((d) => ({
    cod: d.code, denumire: d.text,
    nou: !cabinetConditions.some((c) => norm(c).includes(norm(d.text)) || (d.code && c.includes(d.code))),
  }));
  const medicatie: MedChange[] = [];
  const touched = new Set<string>();
  for (const m of parsed.letter?.meds ?? ([] as MedLine[])) {
    const existing = cabinetMeds.find((c) => sameDrug(c.name, m.name));
    if (existing) touched.add(existing.name);
    if (m.action === "STOP") {
      medicatie.push({ medicament: m.name, schimbare: "oprit", detalii: m.schedule || "oprit", in_lista_cabinetului: !!existing, vechi: existing ? `${existing.name} ${existing.dose}` : undefined });
    } else if (m.action === "START") {
      // „început” pentru un medicament deja prezent în cabinet = modificare, nu început
      if (existing) medicatie.push({ medicament: m.name, schimbare: "modificat", detalii: `${m.dose} — ${m.schedule}`, in_lista_cabinetului: true, vechi: `${existing.dose}`, nou: m.dose });
      else medicatie.push({ medicament: m.name, schimbare: "inceput", detalii: `${m.dose} — ${m.schedule}`, in_lista_cabinetului: false, nou: m.dose });
    } else {
      medicatie.push({ medicament: m.name, schimbare: "modificat", detalii: `${m.dose} — ${m.schedule}`, in_lista_cabinetului: !!existing, vechi: existing?.dose ?? m.previous, nou: m.dose });
    }
  }
  return { diagnostice, medicatie, neschimbate: cabinetMeds.filter((c) => !touched.has(c.name)).map((c) => `${c.name} ${c.dose}`) };
}

// ——— Rezumatul structurat (JSON) ———
export const SummarySchema = z.object({
  rezumat_scurt: z.string().describe("1-2 propoziții în română: ce s-a întâmplat la specialist și ce se schimbă în fișă"),
  diagnostic_nou: z.object({
    exista: z.boolean(),
    denumire: z.string(),
    cod_icd10: z.string(),
    observatii: z.string(),
  }),
  medicatie: z.array(z.object({
    medicament: z.string(),
    schimbare: z.enum(["inceput", "oprit", "modificat"]),
    detalii: z.string(),
    in_lista_cabinetului: z.boolean(),
  })),
  recomandari_din_scrisoare: z.array(z.string()).describe("Doar ce scrie în scrisoare, fără completări"),
  de_verificat: z.array(z.string()).describe("Neclarități sau lipsuri din scrisoare; listă goală dacă nu există"),
});
export type Summary = z.infer<typeof SummarySchema>;

export type SummaryResult = {
  source: "claude" | "local";
  model: string | null;
  note?: string;
  summary: Summary;
  changes: Changes;
  /** compară ce a scris modelul cu calculul determinist */
  consistency: { ok: boolean; problems: string[] };
};

function localSummary(parsed: Parsed, ch: Changes): Summary {
  const nou = ch.diagnostice.find((d) => d.nou);
  const verbe = { inceput: "început", oprit: "oprit", modificat: "modificat" } as const;
  const med = ch.medicatie.map((m) => `${m.medicament} ${verbe[m.schimbare]}`).join(", ");
  return {
    rezumat_scurt: `${nou ? `Diagnostic nou: ${nou.denumire}${nou.cod ? ` (${nou.cod})` : ""}. ` : "Fără diagnostic nou. "}${med ? `Medicație: ${med}.` : "Fără modificări de medicație."}`,
    diagnostic_nou: { exista: !!nou, denumire: nou?.denumire ?? "", cod_icd10: nou?.cod ?? "", observatii: nou ? "Din segmentul DG1 al mesajului de externare." : "" },
    medicatie: ch.medicatie.map(({ medicament, schimbare, detalii, in_lista_cabinetului }) => ({ medicament, schimbare, detalii, in_lista_cabinetului })),
    recomandari_din_scrisoare: (parsed.letter?.lines ?? []).filter((l) => l.code === "REC").map((l) => l.text),
    de_verificat: ch.medicatie.filter((m) => m.schimbare === "oprit" && !m.in_lista_cabinetului).map((m) => `${m.medicament}: oprit, dar nu figura în lista cabinetului.`),
  };
}

function checkConsistency(s: Summary, ch: Changes): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  const key = (m: { medicament: string; schimbare: string }) => `${norm(m.medicament).split(" ")[0]}:${m.schimbare}`;
  const got = new Set(s.medicatie.map(key)), want = new Set(ch.medicatie.map(key));
  for (const w of want) if (!got.has(w)) problems.push(`Rezumatul nu menționează modificarea „${w.replace(":", " → ")}” din scrisoare.`);
  for (const g of got) if (!want.has(g)) problems.push(`Rezumatul conține „${g.replace(":", " → ")}”, care nu apare în scrisoare.`);
  if (ch.diagnostice.some((d) => d.nou) !== s.diagnostic_nou.exista) problems.push("Diagnosticul nou din rezumat diferă de cel din mesajul HL7.");
  return { ok: problems.length === 0, problems };
}

const SYSTEM = `Ești un asistent care pregătește pentru medicul de familie un rezumat „Ce s-a schimbat” după o scrisoare medicală primită de la un specialist.
Reguli stricte:
- Scrii în limba română, scurt și precis.
- Raportezi DOAR ce se află în scrisoarea și în mesajul primite. Nu interpretezi, nu completezi, nu dai sfaturi medicale și nu propui tratamente.
- Compari cu lista de medicație și afecțiunile din cabinet, furnizate în cerere.
- Dacă ceva este neclar sau lipsește, notează în „de_verificat”.
- Datele sunt sintetice (demo).`;

export async function summarize(parsed: Parsed, ctx: { age: number; sex: "F" | "M"; specialty: string; reason: string; cabinetMeds: MedicationEntry[]; cabinetConditions: string[] }): Promise<SummaryResult> {
  const changes = computeChanges(parsed, ctx.cabinetMeds, ctx.cabinetConditions);
  const local = (note: string): SummaryResult => {
    const summary = localSummary(parsed, changes);
    return { source: "local", model: null, note, summary, changes, consistency: checkConsistency(summary, changes) };
  };
  if (!process.env.ANTHROPIC_API_KEY) return local("Rezumat calculat local: lipsește ANTHROPIC_API_KEY");

  const user = JSON.stringify({
    pacient: { varsta: ctx.age, sex: ctx.sex === "F" ? "feminin" : "masculin" },
    trimitere: { specialitate: ctx.specialty, motiv: ctx.reason },
    lista_cabinet: { medicatie: ctx.cabinetMeds.map((m) => `${m.name} ${m.dose} — ${m.schedule}`), afectiuni: ctx.cabinetConditions },
    mesaj_hl7: {
      diagnostice_DG1: parsed.diagnoses.map((d) => `${d.code} ${d.text}`),
      scrisoare: parsed.letter?.lines.filter((l) => l.code !== "MED").map((l) => l.text) ?? [],
      medicatie_la_externare: (parsed.letter?.meds ?? []).map((m) => ({ actiune: m.action, medicament: m.name, doza: m.dose, schema: m.schedule, doza_anterioara: m.previous })),
    },
    verificare_locala: changes,
  }, null, 2);

  try {
    const client = new Anthropic({ maxRetries: 1, timeout: 30_000 });
    const res = await client.messages.parse({
      model: SUMMARY_MODEL,
      max_tokens: 4000,
      system: SYSTEM,
      messages: [{ role: "user", content: `Pregătește rezumatul „Ce s-a schimbat” pentru datele de mai jos.\n\n${user}` }],
      output_config: { effort: "low", format: zodOutputFormat(SummarySchema) },
    });
    if (res.stop_reason === "refusal") return local("Claude a refuzat cererea; rezumat calculat local");
    if (!res.parsed_output) return local("Răspuns Claude neconform schemei; rezumat calculat local");
    return { source: "claude", model: SUMMARY_MODEL, summary: res.parsed_output, changes, consistency: checkConsistency(res.parsed_output, changes) };
  } catch (e) {
    return local(`Apel Claude eșuat (${(e as Error).message.slice(0, 120)}); rezumat calculat local`);
  }
}
