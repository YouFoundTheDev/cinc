import "dotenv/config";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { execSync } from "node:child_process";
import fs from "node:fs";
import { SCENES } from "./narration";
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
async function stt(buf: Buffer) {
  const f = new FormData(); f.append("model_id", "scribe_v1"); f.append("language_code", "ron");
  f.append("file", new Blob([new Uint8Array(buf)], { type: "audio/mpeg" }), "x.mp3");
  const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY! }, body: f });
  return ((await r.json()) as { text?: string }).text ?? "";
}
async function main() {
  const sc = SCENES[0]; const text = sc.chunks.map((c) => c.say).join(" ");
  const tl = JSON.parse(fs.readFileSync("video/src/timeline.json", "utf8")); const oldDur: number = tl[0].duration;
  const client = new ElevenLabsClient();
  const expected = norm("Dar electronic nu înseamnă urmărit: medicul nu află dacă pacientul a ajuns la specialist, nici dacă s-a întors scrisoarea.");
  const takes = await Promise.all([0, 1, 2, 3, 4, 5].map(async (k) => {
    const r = await client.textToSpeech.convertWithTimestamps("gbLy9ep70G3JW53cTzFC", { text, modelId: "eleven_multilingual_v2", outputFormat: "mp3_44100_128", seed: 7000 + k * 31,
      voiceSettings: { stability: 0.7, similarityBoost: 0.8, style: 0.05, useSpeakerBoost: true, speed: 0.97 } } as never);
    const heard = norm(await stt(Buffer.from(r.audioBase64, "base64")));
    return { r, heard, ok: heard.includes(norm("medicul nu afla dupa pacientul").slice(0, 0) + "medicul nu afla daca pacientul a ajuns la specialist nici daca s a intors scrisoarea") };
  }));
  void expected;
  const pick = takes.find((t) => t.ok) ?? takes[0];
  console.log(takes.map((t) => (t.ok ? "OK " : "-- ") + t.heard.slice(0, 120)).join("\n"));
  const res = pick.r;
  fs.writeFileSync("video/public/audio/s1.raw.mp3", Buffer.from(res.audioBase64, "base64"));
  const rawDur = parseFloat(execSync(`npx remotion ffprobe -v error -show_entries format=duration -of csv=p=0 public/audio/s1.raw.mp3`, { cwd: "video" }).toString());
  const tempo = Math.min(1.15, Math.max(0.9, rawDur / oldDur));
  execSync(`npx remotion ffmpeg -y -loglevel error -i public/audio/s1.raw.mp3 -filter:a "atempo=${tempo},apad=whole_dur=${oldDur}" -t ${oldDur} -b:a 192k public/audio/s1-problema.mp3`, { cwd: "video" });
  fs.rmSync("video/public/audio/s1.raw.mp3");
  const al = (res.alignment ?? res.normalizedAlignment) as { characterStartTimesSeconds: number[]; characterEndTimesSeconds: number[] };
  let pos = 0;
  tl[0].chunks = sc.chunks.map((c) => { const start = al.characterStartTimesSeconds[pos]; const end = al.characterEndTimesSeconds[Math.min(pos + c.say.length - 1, al.characterEndTimesSeconds.length - 1)]; pos += c.say.length + 1; return { show: c.show, start: start / tempo, end: end / tempo }; });
  fs.writeFileSync("video/src/timeline.json", JSON.stringify(tl, null, 2));
  console.log("tempo", tempo.toFixed(3), "ok:", takes.filter((t) => t.ok).length);
}
main().catch((e) => { console.error(e); process.exit(1); });
