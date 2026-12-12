import { waitUntil } from "@vercel/functions";

/**
 * Pornește o continuare în fundal (apel simulat, interogare ElevenLabs). Pe Vercel, `waitUntil` ține funcția vie după ce
 * răspunsul a plecat (până la maxDuration); local / în teste nu există context de cerere și promisiunea rulează oricum.
 * Nu aruncă niciodată; întoarce promisiunea, ca testele să o poată aștepta.
 */
export function background(p: Promise<unknown>): Promise<void> {
  const safe = p.then(() => undefined, (e) => { console.warn("[fundal]", (e as Error).message); });
  try { waitUntil(safe); } catch { /* fără context de cerere */ }
  return safe;
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
