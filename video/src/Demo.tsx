import { Audio } from "@remotion/media";
import { AbsoluteFill, Easing, Freeze, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT_BODY, FONT_HEAD, LoopMark } from "./brand";
import { Clip, Subtitles, Vignette, ZoomBox, type Kf } from "./lib";
import { FPS, GAP, LEAD, scenes, sceneStarts, TOTAL_FRAMES } from "./timing";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const out = Easing.out(Easing.cubic);
const fade = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: out });

/** Scenă generică: clip cu zoom + subtitrări + voce. */
const Shell: React.FC<{ idx: number; children: React.ReactNode; subtitles?: boolean }> = ({ idx, children, subtitles = true }) => {
  const sc = scenes[idx];
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const t = frame / fps;
  const total = sc.frames / fps;
  const edge = interpolate(t, [0, 0.35, total - 0.35, total], [0, 1, 1, 0], clamp); // fade scurt între scene
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <AbsoluteFill style={{ opacity: edge }}>{children}</AbsoluteFill>
      {subtitles && <Subtitles chunks={sc.chunks} lead={LEAD} />}
      <Audio src={staticFile(sc.file)} from={Math.round(LEAD * fps)} />
    </AbsoluteFill>
  );
};

const Dark: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: "radial-gradient(1100px 700px at 20% 10%, rgba(95,208,196,0.14), transparent 70%), radial-gradient(900px 600px at 85% 100%, rgba(95,208,196,0.08), transparent 70%), #0C2229" }}>{children}</AbsoluteFill>
);

// ─────────────── 1. Problema ───────────────
const Problema: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const tl = scenes[0].chunks;
  const B = tl[1].start + LEAD, Cc = tl[2].start + LEAD;
  const ringP = interpolate(t, [0, 3, 12], [0.1, 0.82, 0.86], { ...clamp, easing: out });
  const drift = Math.sin(t * 1.1) * 6;
  const questions = ["A ajuns pacientul la specialist?", "S-a întors scrisoarea medicală?", "Mai este valabil biletul? (30 de zile)"];
  return (
    <Dark>
      <div style={{ position: "absolute", left: 130, top: 180, translate: `0 ${drift}px`, opacity: fade(t, 0.2, 1.2) }}>
        <LoopMark size={520} progress={ringP} stroke={1.6} />
      </div>
      <div style={{ position: "absolute", left: 800, top: 170, right: 120, fontFamily: FONT_HEAD, color: C.white }}>
        <div style={{ opacity: fade(t, 0.35, 1.0) * (1 - fade(t, B - 0.35, B)), translate: `0 ${interpolate(t, [0.35, 1.0], [30, 0], { ...clamp, easing: out })}px`, position: "absolute", width: 1000 }}>
          <div style={{ fontSize: 150, fontWeight: 800, lineHeight: 1 }}>1 ianuarie 2027</div>
          <div style={{ marginTop: 28, fontFamily: FONT_BODY, fontSize: 48, fontWeight: 400, color: "rgba(255,255,255,0.78)", lineHeight: 1.25 }}>Biletele de trimitere și scrisorile medicale devin electronice în PIAS.</div>
        </div>
        <div style={{ opacity: fade(t, B, B + 0.5) * (1 - fade(t, Cc - 0.3, Cc)), translate: `0 ${interpolate(t, [B, B + 0.5], [30, 0], { ...clamp, easing: out })}px`, position: "absolute", width: 1000, top: 40 }}>
          <div style={{ fontSize: 132, fontWeight: 800, lineHeight: 1.02 }}>Electronic<br /><span style={{ color: C.teal }}>nu înseamnă</span><br />urmărit.</div>
        </div>
        <div style={{ position: "absolute", top: 30, width: 1000 }}>
          {questions.map((q, i) => {
            const at = Cc + i * 0.95;
            return (
              <div key={q} style={{ opacity: fade(t, at, at + 0.4), translate: `${interpolate(t, [at, at + 0.4], [60, 0], { ...clamp, easing: out })}px 0`, marginBottom: 26, display: "flex", alignItems: "center", gap: 26, background: "rgba(255,255,255,0.07)", border: "1.5px solid rgba(255,107,94,0.55)", borderRadius: 22, padding: "26px 34px" }}>
                <div style={{ width: 62, height: 62, borderRadius: 31, background: "rgba(255,107,94,0.2)", color: "#FF9A90", display: "grid", placeItems: "center", fontSize: 40, fontWeight: 800 }}>?</div>
                <div style={{ fontFamily: FONT_BODY, fontSize: 50, fontWeight: 500 }}>{q}</div>
              </div>
            );
          })}
        </div>
      </div>
    </Dark>
  );
};

// ─────────────── 2. Soluția ───────────────
const Solutia: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const prog = interpolate(t, [0.2, 2.4], [0.12, 1], { ...clamp, easing: Easing.bezier(0.5, 0, 0.2, 1) });
  const introOp = 1 - fade(t, 2.7, 3.4);
  const clipOp = fade(t, 2.9, 3.6);
  const kf: Kf[] = [{ t: 2.9, cx: 960, cy: 300, s: 1.0 }, { t: 5.2, cx: 840, cy: 215, s: 1.4 }, { t: 9.2, cx: 960, cy: 620, s: 1.12 }];
  return (
    <>
      <Dark>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", opacity: introOp }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 34 }}>
            <LoopMark size={380} progress={prog} stroke={3.2} />
            <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 150, letterSpacing: "0.05em", color: C.white, lineHeight: 1 }}>CINC</div>
            <div style={{ fontFamily: FONT_BODY, fontSize: 48, color: "rgba(255,255,255,0.72)", opacity: fade(t, 1.6, 2.3) }}>Electronic nu înseamnă urmărit</div>
          </div>
        </div>
      </Dark>
      <AbsoluteFill style={{ opacity: clipOp }}>
        <ZoomBox kf={kf}><Clip name="c1-panou" from={0.6} rate={0.75} /></ZoomBox>
        <Vignette />
      </AbsoluteFill>
    </>
  );
};

// ─────────────── 3. Alerta roșie ───────────────
const Rosu: React.FC = () => {
  const { fps } = useVideoConfig();
  const holdSec = scenes[2].chunks[2].start + LEAD - 0.9; // roșul apare chiar înainte de „Aplicația o marchează roșu”
  const holdFrames = Math.round(holdSec * fps);
  const flip = holdSec + 0.8; // în clip, alerta apare la ~0,8 s după pornirea redării
  const kf: Kf[] = [{ t: 0, cx: 960, cy: 540, s: 1.0 }, { t: 3.0, cx: 330, cy: 700, s: 1.55 }, { t: flip - 0.8, cx: 330, cy: 700, s: 1.6 }, { t: flip + 0.5, cx: 760, cy: 230, s: 1.4 }, { t: flip + 3, cx: 700, cy: 330, s: 1.3 }];
  return (
    <>
      <ZoomBox kf={kf}>
        <Sequence durationInFrames={holdFrames} premountFor={fps}>
          <Freeze frame={0}><Clip name="c2-rosu" from={1.7} /></Freeze>
        </Sequence>
        <Sequence from={holdFrames}>
          <Clip name="c2-rosu" from={1.7} />
        </Sequence>
      </ZoomBox>
      <Vignette />
    </>
  );
};

// ─────────────── 4. Apelul AI ───────────────
const Apel: React.FC = () => {
  // ancore: apăsarea butonului (clip 3,13 s) ↔ ~1,3 s în scenă; programarea făcută de agent (clip 18,1 s) ↔ „îi găsește un loc” + ~1,2 s
  const tProg = scenes[3].chunks[3].start + LEAD + 1.2;
  const rate = (18.1 - 3.13) / (tProg - 1.3);
  const from = 3.13 - 1.3 * rate;
  const kf: Kf[] = [{ t: 0, cx: 640, cy: 600, s: 1.25 }, { t: 1.6, cx: 1500, cy: 560, s: 1.5 }, { t: 14, cx: 1500, cy: 560, s: 1.5 }];
  return (
    <>
      <ZoomBox kf={kf}><Clip name="c3-apel" from={Math.max(0, from)} rate={rate} /></ZoomBox>
      <Vignette />
    </>
  );
};

// ─────────────── 5. Programată ───────────────
const Programata: React.FC = () => {
  const kf: Kf[] = [{ t: 0, cx: 960, cy: 520, s: 1.05 }, { t: 1.6, cx: 740, cy: 600, s: 1.4 }, { t: 5.4, cx: 740, cy: 600, s: 1.45 }];
  return (
    <>
      <ZoomBox kf={kf}><Clip name="c4-programata" from={2.0} /></ZoomBox>
      <Vignette />
    </>
  );
};

// ─────────────── 6. HL7 → FHIR → rezumat ───────────────
const Hl7: React.FC = () => {
  const { fps } = useVideoConfig();
  const splitSec = scenes[5].chunks[2].start + LEAD; // dialogul cu rezumatul apare când vocea ajunge la „rezumat”
  const split = Math.round(splitSec * fps);
  const kf: Kf[] = [{ t: 0, cx: 960, cy: 560, s: 1.08 }, { t: splitSec - 0.6, cx: 980, cy: 570, s: 1.14 }, { t: splitSec + 0.3, cx: 960, cy: 520, s: 1.1 }, { t: 11, cx: 960, cy: 520, s: 1.12 }];
  return (
    <>
      <ZoomBox kf={kf}>
        <Sequence durationInFrames={split}><Clip name="c5-hl7" from={0.9} /></Sequence>
        <Sequence from={split}><Clip name="c6-validare" from={3.3} /></Sequence>
      </ZoomBox>
      <Vignette />
    </>
  );
};

// ─────────────── 7. Validare → circuit închis ───────────────
const Validare: React.FC = () => {
  const kf: Kf[] = [{ t: 0, cx: 960, cy: 560, s: 1.3 }, { t: 1.7, cx: 960, cy: 540, s: 1.0 }, { t: 6.2, cx: 960, cy: 540, s: 1.0 }, { t: 7.4, cx: 1650, cy: 560, s: 1.35 }];
  return (
    <>
      <ZoomBox kf={kf}><Clip name="c6-validare" from={7.0} /></ZoomBox>
      <Vignette />
    </>
  );
};

// ─────────────── 8. Audit ───────────────
const Audit: React.FC = () => {
  const kf: Kf[] = [{ t: 0, cx: 960, cy: 420, s: 1.02 }, { t: 1.8, cx: 1000, cy: 350, s: 1.2 }];
  return (
    <>
      <ZoomBox kf={kf}><Clip name="c7-audit" from={1.8} /></ZoomBox>
      <Vignette />
    </>
  );
};

// ─────────────── 9. Carton final ───────────────
const Final: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const prog = interpolate(t, [0.1, 2.0], [0.2, 1], { ...clamp, easing: Easing.bezier(0.5, 0, 0.2, 1) });
  const pulse = interpolate(t, [2.0, 3.2], [0, 1], { ...clamp });
  return (
    <>
      <Dark>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ position: "relative" }}>
              <div style={{ position: "absolute", inset: -40, borderRadius: "50%", border: `3px solid ${C.teal}`, opacity: (1 - pulse) * (pulse > 0 ? 0.6 : 0), scale: 1 + pulse * 0.45 }} />
              <LoopMark size={330} progress={prog} stroke={3.2} />
            </div>
            <div style={{ marginTop: 26, fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 168, letterSpacing: "0.05em", color: C.white, lineHeight: 1, opacity: fade(t, 0.5, 1.3) }}>CINC</div>
            <div style={{ marginTop: 22, fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 70, color: C.teal, opacity: fade(t, 1.6, 2.4), translate: `0 ${interpolate(t, [1.6, 2.4], [24, 0], { ...clamp, easing: out })}px` }}>Circuit închis pentru fiecare trimitere</div>
            <div style={{ marginTop: 30, fontFamily: FONT_BODY, fontWeight: 600, fontSize: 44, letterSpacing: "0.12em", color: "rgba(255,255,255,0.72)", opacity: fade(t, 2.3, 3.0) }}>PH_27_CINC</div>
          </div>
        </div>
        <div style={{ position: "absolute", right: 48, bottom: 36, fontFamily: FONT_BODY, fontSize: 26, color: "rgba(255,255,255,0.5)", opacity: fade(t, 0.8, 1.4) }}>Voce generată cu AI</div>
      </Dark>
    </>
  );
};

const SCENES: React.FC[] = [Problema, Solutia, Rosu, Apel, Programata, Hl7, Validare, Audit, Final];

/** Muzica scade sub voce (ducking) și revine în pauze; intră și iese lin. */
const musicVolume = (f: number) => {
  const t = f / FPS;
  const base = 0.12, under = 0.045;
  const pts: [number, number][] = [[0, 0], [1.2, base]];
  scenes.forEach((s, i) => {
    const a = sceneStarts[i] / FPS + LEAD, b = a + s.duration;
    pts.push([a - 0.3, i === 0 ? base : base], [a + 0.15, under], [b - 0.1, under], [b + 0.45, base]);
  });
  const end = TOTAL_FRAMES / FPS;
  pts.push([end - 2.4, base], [end, 0]);
  pts.sort((x, y) => x[0] - y[0]);
  const xs: number[] = [], ys: number[] = [];
  for (const [x, y] of pts) { if (!xs.length || x > xs[xs.length - 1]) { xs.push(x); ys.push(y); } }
  return interpolate(t, xs, ys, clamp);
};

export const CincDemo: React.FC = () => (
  <AbsoluteFill style={{ background: C.ink }}>
    {scenes.map((s, i) => {
      const Scene = SCENES[i];
      return (
        <Sequence key={s.id} name={s.id} from={sceneStarts[i]} durationInFrames={s.frames} premountFor={FPS}>
          <Shell idx={i} subtitles={s.id !== "s9-final"}><Scene /></Shell>
        </Sequence>
      );
    })}
    <Audio src={staticFile("music/fundal.mp3")} volume={musicVolume} />
  </AbsoluteFill>
);

void GAP;
