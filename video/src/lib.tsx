import { Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { C, FONT_BODY } from "./brand";

export type Kf = { t: number; cx: number; cy: number; s: number };

/** Zoom pe zona importantă: keyframe-uri (secunde în scenă, centru în pixelii clipului, scară). */
export const ZoomBox: React.FC<{ kf: Kf[]; children: React.ReactNode }> = ({ kf, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const times = kf.map((k) => k.t);
  const ease = Easing.bezier(0.45, 0.05, 0.25, 1);
  const opts = { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease } as const;
  const s = interpolate(t, times, kf.map((k) => k.s), opts);
  const cx = interpolate(t, times, kf.map((k) => k.cx), opts);
  const cy = interpolate(t, times, kf.map((k) => k.cy), opts);
  // centrul dorit în mijlocul cadrului, fără margini goale
  const tx = Math.min(0, Math.max(1920 - 1920 * s, 960 - cx * s));
  const ty = Math.min(0, Math.max(1080 - 1080 * s, 540 - cy * s));
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", translate: `${tx}px ${ty}px`, scale: s }}>{children}</div>
    </div>
  );
};

/** Clip înregistrat din aplicația reală, redat de la `from` (s) cu viteza `rate`. */
export const Clip: React.FC<{ name: string; from: number; rate?: number }> = ({ name, from, rate = 1 }) => {
  const { fps } = useVideoConfig();
  return <Video src={staticFile(`clips/${name}.mp4`)} trimBefore={Math.round(from * fps)} playbackRate={rate} muted style={{ width: 1920, height: 1080, objectFit: "cover" }} />;
};

/** Vignetă discretă peste clip, ca să se citească subtitrarea. */
export const Vignette: React.FC = () => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(4,18,22,0.45) 100%), linear-gradient(to top, rgba(4,18,22,0.55) 0%, rgba(4,18,22,0) 22%)" }} />
);

export type TlChunk = { show: string; start: number; end: number };

/** Subtitrări arse în imagine, sincronizate cu timpii reali ai vocii. */
export const Subtitles: React.FC<{ chunks: TlChunk[]; lead: number }> = ({ chunks, lead }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const active = chunks.find((c, i) => t >= c.start + lead - 0.05 && t < (chunks[i + 1] ? chunks[i + 1].start + lead - 0.05 : c.end + lead + 0.5));
  if (!active) return null;
  const a = active.start + lead - 0.05;
  const opacity = interpolate(t, [a, a + 0.18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const y = interpolate(t, [a, a + 0.22], [14, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 70, display: "flex", justifyContent: "center", opacity, translate: `0 ${y}px` }} data-subtitle>
      <div style={{ maxWidth: 1720, textAlign: "center", fontFamily: FONT_BODY, fontWeight: 500, fontSize: 46, lineHeight: 1.2, color: C.white, background: "rgba(7,26,32,0.84)", padding: "14px 34px", borderRadius: 18, boxShadow: "0 10px 40px rgba(0,0,0,0.35)" }}>
        {active.show}
      </div>
    </div>
  );
};
