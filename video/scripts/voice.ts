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
const VOICE_ID = process.env.NARRATOR_VOICE_ID ?? "gbLy9ep70G3JW53cTzFC"; // Corina Ioana — Clear, Friendly and Calm (nativă românească)
const OWNER = process.env.NARRATOR_OWNER_ID ?? "904cbc35745f1aa1a39403dacca27ef73f844adeb671223cebc7d30b4caf4ced";
// multilingual_v2 pronunță corect „Cinc” și așază accentele mai bine în română decât v4 (testat cu speech-to-text)
const MODEL = process.env.TTS_MODEL ?? "eleven_multilingual_v2";
// viteză naturală: nicio accelerare artificială (atempo) — durata o dă vocea
const TEMPO = 1;

async function transcribe(buf: Buffer): Promise<string> {
  const form = new FormData();
  form.append("model_id", "scribe_v1"); form.append("language_code", "ron");
  form.append("file", new Blob([new Uint8Array(buf)], { type: "audio/mpeg" }), "x.mp3");
  const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY! }, body: form });
  return ((await r.json()) as { text?: string }).text ?? "";
}

function duration(file: string): number {
  const out = execSync(`npx remotion ffprobe -v error -show_entries format=duration -of csv=p=0 "${file}"`, { cwd: path.resolve("video") }).toString().trim();
  return parseFloat(out);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const client = new ElevenLabsClient();
  try { await client.voices.share(OWNER, VOICE_ID, { newName: "Corina Ioana (CINC)" } as never); } catch { /* deja în bibliotecă */ }

  const timeline = [];
  for (let i = 0; i < SCENES.length; i++) {
    const sc = SCENES[i];
    const text = sc.chunks.map((c) => c.say).join(" ");
    // până la 4 variante; o respingem dacă transcrierea automată arată bâlbâieli sau cuvinte repetate
    let res: Awaited<ReturnType<typeof client.textToSpeech.convertWithTimestamps>> | null = null;
    for (let take = 0; take < 4; take++) {
      const r = await client.textToSpeech.convertWithTimestamps(VOICE_ID, {
        text, modelId: MODEL, outputFormat: "mp3_44100_128", seed: 1000 + i * 17 + take,
        ...(MODEL === "eleven_v4" ? { languageCode: "ro", voiceSettings: { stability: 0.5, similarityBoost: 0.8 } } : { voiceSettings: { stability: 0.62, similarityBoost: 0.8, style: 0.1, useSpeakerBoost: true, speed: Number(process.env.TTS_SPEED ?? 0.97) } }),
        previousText: SCENES[i - 1]?.chunks.map((c) => c.say).join(" "),
        nextText: SCENES[i + 1]?.chunks.map((c) => c.say).join(" "),
      } as never);
      res = r;
      const heard = await transcribe(Buffer.from(r.audioBase64, "base64"));
      const words = heard.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter(Boolean);
      const stutter = /--/.test(heard) || words.some((w, k) => k > 0 && w === words[k - 1] && w.length > 2);
      const lenOk = Math.abs(words.length - text.split(/\s+/).length) <= Math.max(3, text.split(/\s+/).length * 0.3);
      if (!stutter && lenOk) { console.log(`  ${sc.id}: varianta ${take + 1} curată`); break; }
      console.log(`  ${sc.id}: varianta ${take + 1} respinsă (${stutter ? "bâlbâieli" : "lungime"}): ${heard.slice(0, 90)}`);
    }
    if (!res) throw new Error("fără audio");
    const file = path.join(OUT, `${sc.id}.mp3`);
    const raw = path.join(OUT, `${sc.id}.raw.mp3`);
    fs.writeFileSync(raw, Buffer.from(res.audioBase64, "base64"));
    execSync(`npx remotion ffmpeg -y -loglevel error -i "${raw}" -b:a 192k "${file}"`, { cwd: path.resolve("video") });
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
