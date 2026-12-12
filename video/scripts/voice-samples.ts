/** Mostre de voce (aceeași propoziție) ca să compari: pnpm tsx video/scripts/voice-samples.ts → video/.cache/voice-samples/*.mp3 */
import "dotenv/config";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve("video/.cache/voice-samples");
const TEXT = "Cinc închide circuitul, de la biletul de trimitere până la scrisoarea medicală. Fiecare trimitere devine un punct pe buclă, iar medicul vede imediat unde trebuie să acționeze.";

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const c = new ElevenLabsClient();
  const shared = (await c.voices.getShared({ language: "ro", gender: "female", pageSize: 60 } as never)) as unknown as { voices: Record<string, string>[] };
  const want = ["Mira", "Bibi", "Andrea", "Madalina", "Alexa", "Liliana Pop"];
  for (const name of want) {
    const v = shared.voices.find((x) => x.name.startsWith(name));
    if (!v) { console.log("lipsă:", name); continue; }
    try { await c.voices.share(v.publicOwnerId, v.voiceId, { newName: `${v.name} (CINC video)` } as never); } catch { /* deja adăugată */ }
    for (const model of ["eleven_v4", "eleven_multilingual_v2"]) {
      try {
        const audio = await c.textToSpeech.convert(v.voiceId, { text: TEXT, modelId: model, languageCode: model === "eleven_v4" ? "ro" : undefined, voiceSettings: { stability: 0.5, similarityBoost: 0.8 } } as never);
        const chunks: Buffer[] = [];
        for await (const ch of audio as unknown as AsyncIterable<Uint8Array>) chunks.push(Buffer.from(ch));
        const buf = Buffer.concat(chunks);
        const file = path.join(OUT, `${name.split(" ")[0]}-${model === "eleven_v4" ? "v4" : "v2"}-${v.voiceId}.mp3`);
        fs.writeFileSync(file, buf);
        const stt = await c.speechToText.convert({ file: { data: buf, filename: "s.mp3", contentType: "audio/mpeg" }, modelId: "scribe_v1", languageCode: "ron" } as never);
        console.log(`${name} / ${model}: ${(stt as unknown as { text: string }).text.slice(0, 75)}…  (${v.age}, ${v.accent})`);
      } catch (e) { console.log(`${name} / ${model}: ERR ${(e as Error).message.slice(0, 90)}`); }
    }
  }
}
main();
