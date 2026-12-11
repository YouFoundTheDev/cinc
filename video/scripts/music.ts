/** Muzică de fundal instrumentală (ElevenLabs Music), discretă, ~95 s. Rulează: pnpm tsx video/scripts/music.ts */
import "dotenv/config";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import fs from "node:fs";
import path from "node:path";

async function main() {
  const client = new ElevenLabsClient();
  const audio = await client.music.compose({
    prompt: "Calm, warm, modern instrumental underscore for a healthcare technology demo video: soft felt piano, gentle airy pads, subtle pulsing low synth, minimal and hopeful, steady slow tempo around 84 BPM, no drums crashes, no vocals, no melody that competes with a voice-over, ends with a soft resolved chord.",
    musicLengthMs: 95_000,
    modelId: "music_v2_5",
    forceInstrumental: true,
  } as never);
  const chunks: Buffer[] = [];
  for await (const c of audio as unknown as AsyncIterable<Uint8Array>) chunks.push(Buffer.from(c));
  const out = path.resolve("video/public/music/fundal.mp3");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.concat(chunks));
  console.log(`✔ muzică: ${out} (${(Buffer.concat(chunks).length / 1e6).toFixed(1)} MB)`);
}
main().catch((e) => { console.error((e as Error).message?.slice(0, 500) ?? e); process.exit(1); });
