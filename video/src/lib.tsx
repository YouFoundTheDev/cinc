import { createContext, useContext } from "react";
import { Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { C, FONT_BODY, FONT_HEAD } from "./brand";
import { LEAD } from "./timing";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const out = Easing.out(Easing.cubic);
export const fade = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: out });

/** Fundalul scenei: ton închis cu două lumini lente. */
export const Stage: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const x1 = 22 + Math.sin(t * 0.35) * 6, y1 = 12 + Math.cos(t * 0.3) * 5;
  const x2 = 82 + Math.cos(t * 0.28) * 6, y2 = 96 + Math.sin(t * 0.33) * 4;
  return (
    <div style={{ position: "absolute", inset: 0, background: `radial-gradient(1200px 760px at ${x1}% ${y1}%, rgba(95,208,196,0.17), transparent 70%), radial-gradient(1000px 640px at ${x2}% ${y2}%, rgba(14,107,102,0.30), transparent 70%), #061A20` }}>{children}</div>
  );
};

// ───────────── fereastra aplicației (spațiul clipului: 1920×1080) ─────────────
export const WIN = { x: 330, y: 40, w: 1540, h: 866 };
const K = WIN.w / 1920;

/** Fereastra cu aplicația reală: colțuri rotunjite, umbră adâncă, ușoară înclinare 3D care „respiră”. `enterAt` = secunda intrării (altfel e deja acolo). */
export const Win: React.FC<{ children: React.ReactNode; enterAt?: number }> = ({ children, enterAt }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const e = enterAt === undefined ? 1 : fade(t, enterAt, enterAt + 1.0);
  const ry = -2.2 + Math.sin(t * 0.55) * 0.7 + (1 - e) * -16;
  const rx = 0.9 + Math.cos(t * 0.45) * 0.35 + (1 - e) * 6;
  return (
    <div style={{ position: "absolute", left: WIN.x, top: WIN.y, width: WIN.w, height: WIN.h, perspective: 2600, opacity: enterAt === undefined ? 1 : fade(t, enterAt, enterAt + 0.5) }}>
      <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - e) * 90}px) scale(${0.9 + e * 0.1}) rotateY(${ry}deg) rotateX(${rx}deg)`, transformOrigin: "50% 60%", borderRadius: 26, overflow: "hidden", background: "#0C2229", boxShadow: "0 0 0 1px rgba(255,255,255,0.14), 0 70px 130px -30px rgba(0,0,0,0.7), 0 40px 160px -50px rgba(95,208,196,0.30)" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", scale: K }}>{children}</div>
      </div>
    </div>
  );
};

// ───────────── cameră (zoom pe zonă) ─────────────
export type Kf = { t: number; cx: number; cy: number; s: number };
const CamCtx = createContext(1);

export const ZoomBox: React.FC<{ kf: Kf[]; children: React.ReactNode }> = ({ kf, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const times = kf.map((k) => k.t);
  const opts = { ...clamp, easing: Easing.bezier(0.45, 0.05, 0.25, 1) } as const;
  const s = interpolate(t, times, kf.map((k) => k.s), opts);
  const cx = interpolate(t, times, kf.map((k) => k.cx), opts);
  const cy = interpolate(t, times, kf.map((k) => k.cy), opts);
  const tx = Math.min(0, Math.max(1920 - 1920 * s, 960 - cx * s));
  const ty = Math.min(0, Math.max(1080 - 1080 * s, 540 - cy * s));
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", translate: `${tx}px ${ty}px`, scale: s }}>
        <CamCtx.Provider value={s}>{children}</CamCtx.Provider>
      </div>
    </div>
  );
};

export const Clip: React.FC<{ name: string; from: number; rate?: number }> = ({ name, from, rate = 1 }) => {
  const { fps } = useVideoConfig();
  return <Video src={staticFile(`clips/${name}.mp4`)} trimBefore={Math.round(from * fps)} playbackRate={rate} muted style={{ width: 1920, height: 1080, objectFit: "cover" }} />;
};

// ───────────── etichete pe ecran ─────────────
const TONES = { teal: C.teal, rosu: C.rosu, galben: C.galben, verde: C.verde } as const;

/** Etichetă ancorată pe un punct din aplicație (coordonatele clipului); rămâne la mărime constantă când camera face zoom. */
export const Callout: React.FC<{ x: number; y: number; dx: number; dy: number; at: number; until?: number; text: string; tone?: keyof typeof TONES; width?: number }> = ({ x, y, dx, dy, at, until = 1e9, text, tone = "teal", width = 560 }) => {
  const s = useContext(CamCtx);
  const frame = useCurrentFrame();
  const t = frame / 30;
  const inn = fade(t, at, at + 0.4);
  const outv = 1 - fade(t, until, until + 0.35);
  const o = Math.min(inn, outv);
  if (o <= 0.001) return null;
  const col = TONES[tone];
  const pulse = (t - at) % 1.6 / 1.6;
  // punctul de legătură pe latura etichetei cea mai apropiată de ancoră
  const lx = dx, ly = dy;
  const h = 96;
  const ax = lx > 0 ? lx : lx + width; // legăm de latura etichetei cea mai apropiată de ancoră
  const ay = ly + h / 2;
  return (
    <div style={{ position: "absolute", left: x, top: y, transformOrigin: "0 0", scale: 1 / s, opacity: o, pointerEvents: "none" }}>
      <svg width="1" height="1" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <line x1={0} y1={0} x2={ax} y2={ay} stroke={col} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 0" opacity={0.95} style={{ filter: `drop-shadow(0 0 8px ${col})` }} />
        <circle cx={0} cy={0} r={12 + pulse * 30} fill="none" stroke={col} strokeWidth={4} opacity={1 - pulse} />
        <circle cx={0} cy={0} r={9} fill={col} />
      </svg>
      <div style={{ position: "absolute", left: lx, top: ly, width, minHeight: h, boxSizing: "border-box", display: "flex", alignItems: "center", padding: "18px 30px", borderRadius: 22, background: "rgba(6,26,32,0.94)", border: `3px solid ${col}`, boxShadow: `0 20px 60px rgba(0,0,0,0.5), 0 0 0 6px ${col}22`, fontFamily: FONT_BODY, fontWeight: 600, fontSize: 52, lineHeight: 1.15, color: C.white, translate: `0 ${(1 - inn) * 16}px` }}>
        {text}
      </div>
    </div>
  );
};

export type TlChunk = { show: string; start: number; end: number };

/** Subtitrări arse în imagine, sincronizate cu timpii reali ai vocii. */
export const Subtitles: React.FC<{ chunks: TlChunk[]; centerX?: number; maxWidth?: number }> = ({ chunks, centerX = 960, maxWidth = 1700 }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const lead = LEAD;
  const active = chunks.find((c, i) => t >= c.start + lead - 0.05 && t < (chunks[i + 1] ? chunks[i + 1].start + lead - 0.05 : c.end + lead + 0.5));
  if (!active) return null;
  const a = active.start + lead - 0.05;
  const opacity = interpolate(t, [a, a + 0.18], [0, 1], clamp);
  const y = interpolate(t, [a, a + 0.22], [14, 0], { ...clamp, easing: out });
  return (
    <div style={{ position: "absolute", left: centerX - maxWidth / 2, width: maxWidth, bottom: 62, display: "flex", justifyContent: "center", opacity, translate: `0 ${y}px` }} data-subtitle>
      <div style={{ textAlign: "center", fontFamily: FONT_BODY, fontWeight: 500, fontSize: 54, lineHeight: 1.2, color: C.white, textShadow: "0 3px 24px rgba(0,0,0,0.75)" }}>{active.show}</div>
    </div>
  );
};

export { FONT_HEAD };
