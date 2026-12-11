import timeline from "./timeline.json";

export const FPS = 30;
export const LEAD = 0.25; // pauză înainte de voce, în scenă
export const GAP = 0.45; // respirație după voce
const MIN_SECONDS: Record<string, number> = { "s7-validare": 8.4 }; // lasă să se vadă panoul verde după animație
const END_HOLD = 2.3;

export type SceneTl = (typeof timeline)[number];

/** Durata scenei, potrivită după voce (nu invers). */
export const sceneSeconds = (s: SceneTl) =>
  s.id === "s9-final" ? LEAD + s.duration + END_HOLD : Math.max(LEAD + s.duration + GAP, MIN_SECONDS[s.id] ?? 0);

export const scenes = timeline.map((s) => ({ ...s, frames: Math.ceil(sceneSeconds(s) * FPS) }));
export const sceneStarts = scenes.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + scenes[i - 1].frames], []);
export const TOTAL_FRAMES = scenes.reduce((a, s) => a + s.frames, 0);
