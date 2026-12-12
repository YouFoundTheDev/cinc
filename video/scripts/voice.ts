/**
 * Generează vocea (ElevenLabs text-to-speech, română) — un fișier audio pe scenă — cu timpii reali pe caractere,
 * apoi măsoară durata fiecărui fișier și scrie video/src/timeline.json (scenele se potrivesc după voce).
 * Rulează din rădăcina repo-ului:  pnpm tsx video/scripts/voice.ts
 */
import "dotenv/config";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { SCENES } from "./narration";

const OUT = path.resolve("video/public/audio");
// Alexa — voce românească naturală, plăcută, accent standard (din biblioteca ElevenLabs)
const VOICE_ID = process.env.NARRATOR_VOICE_ID ?? "SiPrAOfj9lsJNCulPAR3"; // Amalia (preferata la ascultare)
const OWNER = process.env.NARRATOR_OWNER_ID ?? "49afe1b6661c824e5afc2aa64002d61aeea1e93421486e2feff7e86135127fbc";
// multilingual_v2 pronunță corect „Cinc” și așază accentele mai bine în română decât v4 (testat cu speech-to-text)
const MODEL = process.env.TTS_MODEL ?? "eleven_v4";
// vocea v4 vorbește calm și rar; o accelerăm puțin (păstrând tonul) ca videoul să încapă în ~85 s
const TEMPO = Number(process.env.TTS_TEMPO ?? 1.12);

function duration(file: string): number {
  const out = execSync(`npx remotion ffprobe -v error -show_entries format=duration -of csv=p=0 "${file}"`, { cwd: path.resolve("video") }).toString().trim();
  return parseFloat(out);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const client = new ElevenLabsClient();
  try { await client.voices.share(OWNER, VOICE_ID, { newName: "Amalia (narațiune CINC)" } as never); } catch { /* deja în bibliotecă */ }

  const timeline = [];
  for (let i = 0; i < SCENES.length; i++) {
    const sc = SCENES[i];
    const text = sc.chunks.map((c) => c.say).join(" ");
    const res = await client.textToSpeech.convertWithTimestamps(VOICE_ID, {
      text, modelId: MODEL, outputFormat: "mp3_44100_128",
      ...(MODEL === "eleven_v4" ? { languageCode: "ro", voiceSettings: { stability: 0.5, similarityBoost: 0.8 } } : { voiceSettings: { stability: 0.45, similarityBoost: 0.8, style: 0.15, useSpeakerBoost: true, speed: Number(process.env.TTS_SPEED ?? 1.08) } }),
      previousText: SCENES[i - 1]?.chunks.map((c) => c.say).join(" "),
      nextText: SCENES[i + 1]?.chunks.map((c) => c.say).join(" "),
    } as never);
    const file = path.join(OUT, `${sc.id}.mp3`);
    const raw = path.join(OUT, `${sc.id}.raw.mp3`);
    fs.writeFileSync(raw, Buffer.from(res.audioBase64, "base64"));
    execSync(`npx remotion ffmpeg -y -loglevel error -i "${raw}" -filter:a "atempo=${TEMPO}" -b:a 192k "${file}"`, { cwd: path.resolve("video") });
    fs.rmSync(raw);
    const al = (res.alignment ?? res.normalizedAlignment) as { characterStartTimesSeconds: number[]; characterEndTimesSeconds: number[] };
    // timpii fiecărei bucăți din subtitrare, după poziția caracterelor în text
    let pos = 0;
    const chunks = sc.chunks.map((c) => {
      const start = al.characterStartTimesSeconds[pos];
      const end = al.characterEndTimesSeconds[Math.min(pos + c.say.length - 1, al.characterEndTimesSeconds.length - 1)];
      pos += c.say.length + 1;
      return { show: c.show, start: start / TEMPO, end: end / TEMPO };
    });
    const d = duration(file);
    timeline.push({ id: sc.id, file: `audio/${sc.id}.mp3`, duration: d, chunks: chunks });
    console.log(`✔ ${sc.id}: ${d.toFixed(2)} s (${chunks.length} subtitrări)`);
  }
  fs.writeFileSync(path.resolve("video/src/timeline.json"), JSON.stringify(timeline, null, 2));
  console.log(`Total voce: ${timeline.reduce((a, s) => a + s.duration, 0).toFixed(1)} s`);
}
main().catch((e) => { console.error((e as Error).message?.slice(0, 400) ?? e); process.exit(1); });
