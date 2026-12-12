/**
 * Plasă de siguranță: uneori modelul scrie apelarea unei unelte ca TEXT în loc să o execute (ex. când pacientul întrerupe
 * agentul tocmai în timp ce acesta închide apelul): `<call:default_api:noteaza_intrebare{intrebare:…,urgenta:normala}`.
 * Detectăm astfel de replici în transcript, le scoatem din text și recuperăm efectul pentru uneltele „sigure”
 * (note, reapelare, escaladare). Programarea NU se recuperează automat: doar semnalăm cabinetului.
 */
import type { TranscriptLine } from "../db/schema";

const LEAK = /<call:(?:[\w.]+:)?(\w+)\s*\{([^}]*)\}?/g;
const KEYS = ["referral_id", "conversation_id", "intrebare", "urgenta", "interval", "tip", "detalii", "motiv", "slot_id"];
export const RECOVERABLE = ["noteaza_intrebare", "solicita_reapelare", "noteaza_bariera", "escaladeaza_la_medic"];

export type LeakedCall = { name: string; args: Record<string, string> };

/** `{intrebare:Pacienta întreabă…,urgenta:normala}` → { intrebare: "…", urgenta: "normala" } */
export function parseLeakedArgs(body: string): Record<string, string> {
  const re = new RegExp(`(?:^|,)\\s*(${KEYS.join("|")})\\s*:`, "g");
  const marks: { key: string; start: number; valueStart: number }[] = [];
  for (let m = re.exec(body); m; m = re.exec(body)) marks.push({ key: m[1], start: m.index, valueStart: m.index + m[0].length });
  const out: Record<string, string> = {};
  marks.forEach((mk, i) => { out[mk.key] = body.slice(mk.valueStart, marks[i + 1]?.start ?? body.length).trim().replace(/^["']|["']$/g, ""); });
  return out;
}

/** Scoate apelările scrise ca text din transcript și le întoarce separat. */
export function extractLeakedCalls(lines: TranscriptLine[]): { lines: TranscriptLine[]; leaked: LeakedCall[] } {
  const leaked: LeakedCall[] = [];
  const cleaned: TranscriptLine[] = [];
  for (const l of lines) {
    if (l.role !== "agent" || !l.text.includes("<call:")) { cleaned.push(l); continue; }
    for (const m of l.text.matchAll(LEAK)) leaked.push({ name: m[1], args: parseLeakedArgs(m[2]) });
    const text = l.text.replace(LEAK, "").replace(/\s{2,}/g, " ").trim();
    if (text) cleaned.push({ ...l, text });
  }
  return { lines: cleaned, leaked };
}
