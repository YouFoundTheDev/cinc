import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { fmtDate } from "../format";
import { CABINET } from "../seed/data";
import { sleep } from "./background";
import { adresare, getCallContext } from "./context";
import { cautaLocuriDisponibile, escaladeazaLaMedic, noteazaBariera, programeaza } from "./tools";

/**
 * Apel simulat: același flux ca agentul real (transcript + aceleași server tools),
 * folosit când lipsesc cheile ElevenLabs/Twilio sau când telefonia pică în fața juriului.
 */
export type Scenario = "reprogramare" | "escaladare" | "fara_raspuns";

type Step = { wait: number; run: () => void | Promise<void> };
/** Anulare locală (best-effort): corectitudinea vine din verificarea din baza de date dinaintea fiecărui pas. */
const cancelled = ((globalThis as unknown as { __cincSimCancel?: Set<string> }).__cincSimCancel ??= new Set<string>());
const running = ((globalThis as unknown as { __cincSimRunning?: Set<string> }).__cincSimRunning ??= new Set<string>());

export function stopAllSimulations() {
  for (const id of [...running]) stopSimulation(id);
}

export function stopSimulation(callId: string) {
  if (running.has(callId)) cancelled.add(callId);
}

/**
 * Rulează simularea ca O SINGURĂ promisiune (pașii cu pauze între ei). Chemantul o pune în `waitUntil`, ca pe Vercel
 * funcția să nu fie înghețată după răspuns. Înaintea fiecărui pas apelul e recitit din baza de date: dacă a dispărut
 * (reset demo, chiar pe altă instanță) sau a fost încheiat, simularea se oprește.
 */
export async function startSimulation(callId: string, scenario: Scenario): Promise<void> {
  // import dinamic: evităm dependența circulară calls ↔ simulated
  const calls = await import("./calls");
  const call = await calls.getCall(callId);
  if (!call) return;
  const ctx = await getCallContext(call.referralId);
  if (!ctx) return;
  const { referral: r, patient: p } = ctx;
  const speed = Number(process.env.SIM_SPEED ?? 1);
  const say = (role: "agent" | "pacient", text: string) => () => calls.appendTranscript(callId, [{ role, text }]);
  const tool = (fn: (i: Record<string, unknown>) => Promise<Record<string, unknown>>, input: Record<string, unknown>, keep?: (o: Record<string, unknown>) => void) => async () => {
    const out = await fn({ referral_id: r.id, conversation_id: call.conversationId ?? undefined, ...input });
    keep?.(out);
  };
  let slotId = "";
  const ad = adresare(p);
  const Ad = ad[0].toUpperCase() + ad.slice(1);

  const intro: Step[] = [
    { wait: 1500, run: async () => { await calls.updateCall(callId, { status: "in_curs" }); } },
    { wait: 600, run: say("agent", `Bună ziua, ${ad}! Sunt asistentul AI al cabinetului ${CABINET.doctorName}. Vă sun în legătură cu trimiterea dumneavoastră la ${r.specialty.toLowerCase()}. Aveți un minut?`) },
    { wait: 4200, run: say("pacient", "Da, spuneți.") },
  ];

  const reprogramare: Step[] = [
    { wait: 2500, run: say("agent", `Văd că trimiterea emisă pe ${fmtDate(r.issuedAt)} nu are încă o programare și expiră pe ${fmtDate(r.expiresAt)}. Ați reușit să vă programați?`) },
    { wait: 5200, run: say("pacient", "Am sunat, dar mi-au dat loc abia peste trei luni. E prea departe.") },
    { wait: 2200, run: tool(noteazaBariera, { tip: "listă de așteptare", detalii: "I s-a dat loc peste 3 luni la prima programare încercată" }) },
    { wait: 1800, run: say("agent", "Înțeleg, și vă mulțumesc că mi-ați spus. Nu dau sfaturi medicale, dar mă ocup de organizare. Caut acum un loc mai devreme.") },
    { wait: 2600, run: tool(cautaLocuriDisponibile, {}, (o) => { slotId = String(((o.locuri as { slot_id: string; descriere: string }[]) ?? [])[0]?.slot_id ?? ""); }) },
    { wait: 2800, run: async () => { const [s] = await db.select().from(schema.slots).where(eq(schema.slots.id, slotId)); await calls.appendTranscript(callId, [{ role: "agent", text: s ? `Am găsit un loc mai devreme: ${fmtDateLong(s.startsAt)}, la ${s.place}, cu ${s.doctor}. Vă convine?` : "Din păcate nu am găsit locuri libere acum." }]); } },
    { wait: 4600, run: say("pacient", "Da, mi se potrivește foarte bine. Mulțumesc!") },
    { wait: 1800, run: tool(programeaza, { get slot_id() { return slotId; } }) },
    { wait: 2600, run: say("agent", `Gata, ${ad}, v-am programat. Programarea a intrat în fișa dumneavoastră de la cabinet. Aveți vreo întrebare legată de organizare, de transport sau de acte?`) },
    { wait: 4800, run: say("pacient", "Nu, e totul clar. Vă mulțumesc.") },
    { wait: 2000, run: say("agent", "Cu plăcere. Vă doresc o zi bună și sănătate!") },
  ];

  const escaladare: Step[] = [
    { wait: 2500, run: say("agent", `Văd că trimiterea emisă pe ${fmtDate(r.issuedAt)} nu are încă o programare. Cum merg lucrurile cu programarea?`) },
    { wait: 5000, run: say("pacient", "Să vă spun drept, nu m-am mai dus, că mă simt mai rău în ultimele zile. Am dureri mari și am slăbit.") },
    { wait: 2400, run: tool(escaladeazaLaMedic, { motiv: "Pacientul raportează agravare: dureri mari și scădere în greutate în ultimele zile." }) },
    { wait: 1800, run: say("agent", `${Ad}, vă mulțumesc că mi-ați spus. Nu pot să vă dau sfaturi medicale, dar anunț chiar acum medicul de familie, iar cabinetul vă va contacta cât mai repede. Dacă simțiți că este o urgență, sunați la 112.`) },
    { wait: 5200, run: say("pacient", "Bine, vă mulțumesc.") },
    { wait: 1800, run: say("agent", "Cu plăcere. Aveți grijă de dumneavoastră, la revedere.") },
  ];

  let steps: Step[];
  if (scenario === "fara_raspuns") {
    steps = [{ wait: 9000, run: () => calls.finishCall(callId, { noAnswer: true, outcome: "no-answer", summary: "Pacientul nu a răspuns la apel; s-a trimis SMS." }) }];
  } else {
    const summary = scenario === "reprogramare"
      ? `Pacienta a raportat bariera „listă de așteptare” (loc peste 3 luni). Agentul a găsit și a programat un loc mai devreme; trimiterea este programată. Nu au fost date sfaturi medicale.`
      : `Pacientul a raportat agravare a stării. Cazul a fost predat imediat medicului de familie; nu au fost date sfaturi medicale.`;
    steps = [
      ...intro, ...(scenario === "reprogramare" ? reprogramare : escaladare),
      { wait: 2000, run: () => calls.finishCall(callId, { summary, outcome: scenario === "reprogramare" ? "programat" : "escaladat" }) },
    ];
  }

  running.add(callId);
  cancelled.delete(callId);
  try {
    for (const s of steps) {
      if (speed !== 0) await sleep(s.wait / (speed || 1));
      if (cancelled.has(callId)) return;
      const c = await calls.getCall(callId);
      if (!c || (c.status !== "initiat" && c.status !== "in_curs")) return; // apel dispărut (reset demo) sau încheiat: nu atingem starea nouă
      try { await s.run(); } catch (e) { console.warn("[simulare]", e); }
    }
  } finally {
    running.delete(callId);
    cancelled.delete(callId);
  }
}

const fmtDateLong = (iso: string) =>
  new Intl.DateTimeFormat("ro-RO", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" }).format(new Date(iso));
