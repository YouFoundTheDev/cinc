import timeline from "./timeline.json";

export const FPS = 30;
export const LEAD = 0.55; // pauză înainte de voce, în scenă
export const TAIL = 0.45; // respirație după voce
export const TRANS = 12; // cadre de tranziție (fade) între scene
const MIN_SECONDS: Record<string, number> = { "s7-validare": 8.0, "s8-extra": 7.0 }; // lasă să se vadă animația și panoul verde
const FINAL_HOLD = 3.0;

export type SceneTl = (typeof timeline)[number];

export const sceneSeconds = (s: SceneTl) =>
  s.id === "s9-final" ? LEAD + s.duration + FINAL_HOLD : Math.max(LEAD + s.duration + TAIL, MIN_SECONDS[s.id] ?? 0);

export const scenes = timeline.map((s) => ({ ...s, frames: Math.ceil(sceneSeconds(s) * FPS) }));
/** Între oricare două scene există o tranziție fade (suprapunere de TRANS cadre). */
export const overlapBefore = (i: number) => (i >= 1 ? TRANS : 0);
export const sceneStarts = scenes.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + scenes[i - 1].frames - overlapBefore(i)], []);
export const TOTAL_FRAMES = sceneStarts[scenes.length - 1] + scenes[scenes.length - 1].frames;
/** Momentul (s, în scenă) la care începe fiecare bucată de voce. */
export const chunkAt = (scene: number, chunk: number) => scenes[scene].chunks[chunk].start + LEAD;
