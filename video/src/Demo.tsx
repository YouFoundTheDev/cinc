import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade as fadePresentation } from "@remotion/transitions/fade";
import { Underline } from "@remotion/rough-notation";
import { AbsoluteFill, Easing, Freeze, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT_BODY, FONT_HEAD, LoopMark } from "./brand";
import clips from "./clips.json";
import { Callout, Clip, clamp, fade, out, Stage, Subtitles, Win, WIN, ZoomBox, type Kf } from "./lib";
import { chunkAt, FPS, LEAD, overlapBefore, scenes, sceneStarts, TOTAL_FRAMES, TRANS } from "./timing";

const mark = (clip: string, key: string) => (clips.find((c) => c.name === clip)!.marks as Record<string, number>)[key];

/** Scenă: fundal + voce + subtitrări. `win` = subtitrările se centrează sub fereastra aplicației. */
const Shell: React.FC<{ idx: number; win?: boolean; children: React.ReactNode }> = ({ idx, win = true, children }) => {
  const sc = scenes[idx];
  const { fps } = useVideoConfig();
  return (
    <Stage>
      {children}
      <Subtitles chunks={sc.chunks} centerX={win ? WIN.x + WIN.w / 2 : 960} maxWidth={win ? WIN.w : 1700} />
      <Audio src={staticFile(sc.file)} from={Math.round(LEAD * fps)} />
    </Stage>
  );
};

const Sfx: React.FC<{ file: string; at: number; volume?: number }> = ({ file, at, volume = 0.5 }) => (
  <Sequence from={Math.round(at * FPS)} durationInFrames={FPS * 4} layout="none"><Audio src={staticFile(`sfx/${file}.wav`)} volume={volume} /></Sequence>
);

// ─────────────── 1. Problema ───────────────
const Problema: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const c1 = chunkAt(0, 1), c2 = chunkAt(0, 2);
  const p = interpolate(t, [0.4, c1 + 1.2, c2], [0.05, 0.8, 0.86], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const R = (14 / 32) * 560, cx = 500, cy = 560;
  const a = -Math.PI / 2 + p * 2 * Math.PI;
  const chipOp = fade(t, 0.5, 1.0) * (1 - fade(t, c2 + 0.2, c2 + 0.8));
  const questions = ["A ajuns la specialist?", "S-a întors scrisoarea?", "Mai e valabil biletul?"];
  return (
    <Shell idx={0} win={false}>
      <div style={{ position: "absolute", left: cx - 280, top: cy - 280, opacity: fade(t, 0.1, 0.9) }}><LoopMark size={560} progress={p} stroke={1.5} /></div>
      <div style={{ position: "absolute", left: cx + R * Math.cos(a) - 190, top: cy + R * Math.sin(a) - 36, width: 380, height: 72, whiteSpace: "nowrap", borderRadius: 18, background: "#EAF6F4", color: C.ink, fontFamily: FONT_BODY, fontWeight: 600, fontSize: 29, display: "flex", alignItems: "center", justifyContent: "center", opacity: chipOp, boxShadow: "0 14px 40px rgba(0,0,0,0.45)", rotate: `${Math.sin(t * 2) * 2}deg` }}>Bilet · Gastroenterologie</div>
      <div style={{ position: "absolute", left: cx + R * Math.cos(a) - 40, top: cy + R * Math.sin(a) - 80, width: 80, textAlign: "center", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 110, color: C.rosu, opacity: fade(t, c2 + 0.5, c2 + 1.0) }}>?</div>

      <div style={{ position: "absolute", left: 900, top: 230, width: 980, fontFamily: FONT_HEAD, color: C.white }}>
        <div style={{ position: "absolute", width: 980, opacity: fade(t, 0.4, 1.1) * (1 - fade(t, c1 - 0.45, c1 - 0.1)), translate: `0 ${interpolate(t, [0.4, 1.1], [34, 0], { ...clamp, easing: out })}px` }}>
          <div style={{ fontSize: 150, fontWeight: 800, lineHeight: 1 }}>1 ianuarie 2027</div>
          <div style={{ marginTop: 30, fontFamily: FONT_BODY, fontSize: 60, fontWeight: 400, color: "rgba(255,255,255,0.82)", lineHeight: 1.22 }}>Biletele de trimitere devin electronice, în PIAS.</div>
        </div>
        <div style={{ position: "absolute", width: 980, opacity: fade(t, c1 - 0.05, c1 + 0.5) * (1 - fade(t, c2 - 0.5, c2 - 0.15)), translate: `0 ${interpolate(t, [c1, c1 + 0.55], [34, 0], { ...clamp, easing: out })}px` }}>
          <div style={{ fontSize: 142, fontWeight: 800, lineHeight: 1.04 }}>Electronic<br />nu înseamnă<br />
            <Underline color={C.rosu} strokeWidth={9} progress={interpolate(t, [c1 + 1.3, c1 + 2.1], [0, 1], clamp)}>urmărit.</Underline>
          </div>
        </div>
        <div style={{ position: "absolute", width: 980, top: 20 }}>
          {questions.map((q, i) => {
            const at = c2 + i * 0.9;
            return (
              <div key={q} style={{ opacity: fade(t, at, at + 0.4), translate: `${interpolate(t, [at, at + 0.4], [70, 0], { ...clamp, easing: out })}px 0`, marginBottom: 28, display: "flex", alignItems: "center", gap: 28, background: "rgba(255,255,255,0.07)", border: "2px solid rgba(255,107,94,0.6)", borderRadius: 26, padding: "26px 36px" }}>
                <div style={{ width: 70, height: 70, borderRadius: 35, background: "rgba(255,107,94,0.22)", color: "#FF9A90", display: "grid", placeItems: "center", fontSize: 46, fontWeight: 800 }}>?</div>
                <div style={{ fontFamily: FONT_BODY, fontSize: 56, fontWeight: 500 }}>{q}</div>
              </div>
            );
          })}
        </div>
      </div>
    </Shell>
  );
};

// ─────────────── 2. Soluția ───────────────
const Solutia: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const prog = interpolate(t, [0.1, 2.2], [0.1, 0.78], { ...clamp, easing: Easing.bezier(0.5, 0, 0.2, 1) });
  const logoOut = 1 - fade(t, 2.0, 2.7);
  const kf: Kf[] = [{ t: 2.3, cx: 960, cy: 540, s: 1.0 }, { t: 2.9, cx: 340, cy: 640, s: 1.4 }, { t: 4.7, cx: 1580, cy: 640, s: 1.4 }, { t: 5.4, cx: 960, cy: 540, s: 1.0 }];
  return (
    <Shell idx={1}>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", opacity: logoOut, scale: 1 + (1 - logoOut) * 0.08 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 70, translate: "0 -50px" }}>
          <LoopMark size={400} progress={prog} stroke={3.2} />
          <div>
            <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 250, letterSpacing: "0.05em", color: C.white, lineHeight: 0.95 }}>CINC</div>
            <div style={{ marginTop: 22, fontFamily: FONT_BODY, fontSize: 64, color: "rgba(255,255,255,0.8)", opacity: fade(t, 1.0, 1.7) }}>Electronic nu înseamnă urmărit</div>
          </div>
        </div>
      </div>
      <Win enterAt={2.3}><ZoomBox kf={kf}><Clip name="c1-panou" from={0.8} /></ZoomBox></Win>
    </Shell>
  );
};

// ─────────────── 3. Alerta roșie ───────────────
const Rosu: React.FC = () => {
  const { fps } = useVideoConfig();
  const flipAt = mark("c2-rosu", "clock") + 0.85; // momentul în clip în care apare alerta
  const pre = mark("c2-rosu", "clock") - 0.1; // până aici clipul e în ziua 0
  const c2 = chunkAt(2, 2);
  const resume = c2 - 0.95; // clipul reia când vocea ajunge la „o marchează roșu”
  const flip = resume + (flipAt - pre);
  const kf: Kf[] = [{ t: 0, cx: 960, cy: 540, s: 1.0 }, { t: 0.9, cx: 300, cy: 560, s: 1.5 }, { t: flip - 0.4, cx: 300, cy: 560, s: 1.55 }, { t: flip + 0.5, cx: 560, cy: 380, s: 1.4 }, { t: 12, cx: 560, cy: 380, s: 1.4 }];
  return (
    <Shell idx={2}>
      <Win>
        <ZoomBox kf={kf}>
          <Sequence durationInFrames={Math.round(pre * fps)} layout="none"><Clip name="c2-rosu" from={0} /></Sequence>
          <Sequence from={Math.round(pre * fps)} durationInFrames={Math.round((resume - pre) * fps)} layout="none"><Freeze frame={0}><Clip name="c2-rosu" from={pre} /></Freeze></Sequence>
          <Sequence from={Math.round(resume * fps)} layout="none"><Clip name="c2-rosu" from={pre} /></Sequence>
          <Callout x={468} y={500} dx={150} dy={-150} at={1.3} until={chunkAt(2, 1) - 0.3} text="Elena Ionescu · 64 ani · test FIT pozitiv" width={720} />
          <Callout x={277} y={545} dx={190} dy={70} at={flip + 0.15} until={flip + 4} text="Roșu: urgentă, neprogramată de 14 zile" tone="rosu" width={760} />
          <Callout x={822} y={130} dx={120} dy={120} at={flip + 0.9} until={flip + 4} text="Necesită acțiune: 1" tone="rosu" width={560} />
        </ZoomBox>
      </Win>
    </Shell>
  );
};

// ─────────────── 4. Apelul AI ───────────────
const Apel: React.FC = () => {
  const FROM = 0, RATE = 1.27; // clipul pornește de la început; viteza îl potrivește cu vocea (clic ≈ „cu un clic”, programarea ≈ „o programează”)
  const sc = (clipT: number) => (clipT - FROM) / RATE; // timp clip → timp scenă
  const click = sc(mark("c3-apel", "click"));
  const open = click + 0.4;
  const tr1 = sc(mark("c3-apel", "tr2")); // prima replică a asistentului (tr1 = containerul gol)
  const evT = [1, 2, 3, 4].map((k) => sc(mark("c3-apel", `ev${k}`)));
  const kf: Kf[] = [{ t: 0, cx: 520, cy: 560, s: 1.35 }, { t: open, cx: 520, cy: 560, s: 1.35 }, { t: open + 1.0, cx: 1560, cy: 560, s: 1.4 }, { t: 30, cx: 1560, cy: 560, s: 1.4 }];
  return (
    <Shell idx={3}>
      <Win>
        <ZoomBox kf={kf}>
          <Clip name="c3-apel" from={FROM} rate={RATE} />
          <Callout x={292} y={612} dx={150} dy={90} at={Math.max(0.5, click - 1.6)} until={click + 0.5} text="Un clic: Sună pacientul" width={640} />
          <Callout x={1388} y={480} dx={-800} dy={-40} at={tr1 + 0.2} until={tr1 + 3.0} text="Se prezintă din prima frază ca asistent AI" tone="teal" width={760} />
          <Callout x={1388} y={400} dx={-760} dy={-60} at={evT[0] + 0.1} until={evT[1] - 0.1} text="Notează bariera: loc peste 3 luni" tone="galben" width={700} />
          <Callout x={1388} y={400} dx={-760} dy={-60} at={evT[1] + 0.1} until={evT[2] - 0.1} text="Caută loc liber: primul în 5 zile" tone="teal" width={700} />
          <Callout x={1388} y={400} dx={-760} dy={-60} at={evT[2] + 0.1} until={evT[2] + 4} text="Programează pacienta" tone="verde" width={700} />
        </ZoomBox>
      </Win>
    </Shell>
  );
};

// ─────────────── 5. Programată ───────────────
const Programata: React.FC = () => {
  const kf: Kf[] = [{ t: 0, cx: 960, cy: 540, s: 1.05 }, { t: 0.8, cx: 720, cy: 620, s: 1.5 }, { t: 6, cx: 720, cy: 620, s: 1.55 }];
  return (
    <Shell idx={4}>
      <Win>
        <ZoomBox kf={kf}>
          <Clip name="c4-programata" from={2.4} />
          <Callout x={918} y={681} dx={-860} dy={-230} at={0.9} until={4.2} text="Galben: programată, în urmărire" tone="galben" width={760} />
        </ZoomBox>
      </Win>
    </Shell>
  );
};

// ─────────────── 6. HL7 → FHIR → rezumat ───────────────
const Hl7: React.FC = () => {
  const { fps } = useVideoConfig();
  const splitSec = chunkAt(5, 2) - 0.2; // dialogul cu rezumatul apare când vocea ajunge la „rezumat”
  const rev = mark("c6-validare", "review");
  const kf: Kf[] = [{ t: 0, cx: 960, cy: 560, s: 1.05 }, { t: splitSec - 0.5, cx: 960, cy: 540, s: 1.12 }, { t: splitSec + 0.3, cx: 960, cy: 520, s: 1.0 }, { t: 14, cx: 960, cy: 520, s: 1.12 }];
  return (
    <Shell idx={5}>
      <Win>
        <ZoomBox kf={kf}>
          <Sequence durationInFrames={Math.round(splitSec * fps)} layout="none"><Clip name="c5-hl7" from={0.9} /></Sequence>
          <Sequence from={Math.round(splitSec * fps)} layout="none"><Clip name="c6-validare" from={rev + 0.4} /></Sequence>
          <Callout x={500} y={250} dx={60} dy={-140} at={0.9} until={chunkAt(5, 1) - 0.2} text="HL7 v2: mesajul brut al spitalului" width={800} />
          <Callout x={1400} y={250} dx={-760} dy={-140} at={chunkAt(5, 1) + 0.1} until={splitSec - 0.2} text="FHIR R4: resurse create automat" width={760} tone="verde" />
          <Callout x={520} y={420} dx={-480} dy={-40} at={splitSec + 0.9} until={splitSec + 4.4} text="Diagnostic nou" tone="teal" width={420} />
          <Callout x={1400} y={420} dx={30} dy={-40} at={splitSec + 1.8} until={splitSec + 5.0} text="Medicație: 3 schimbări" tone="galben" width={460} />
        </ZoomBox>
      </Win>
    </Shell>
  );
};

// ─────────────── 7. Validare → circuit închis ───────────────
export const CLOSE_AT = 1.0 + (mark("c6-validare", "closed") - mark("c6-validare", "validate")); // scenă: momentul animației „circuit închis”
const Validare: React.FC = () => {
  const FROM = mark("c6-validare", "validate") - 1.0;
  const kf: Kf[] = [{ t: 0, cx: 1200, cy: 900, s: 1.7 }, { t: 1.2, cx: 960, cy: 540, s: 1.0 }, { t: 6.0, cx: 960, cy: 540, s: 1.0 }, { t: 7.4, cx: 1560, cy: 560, s: 1.35 }];
  return (
    <Shell idx={6}>
      <Win>
        <ZoomBox kf={kf}><Clip name="c6-validare" from={FROM} /></ZoomBox>
      </Win>
      <Sfx file="mouse-click" at={1.0} volume={0.35} />
      <Sfx file="ding" at={CLOSE_AT + 0.1} volume={0.55} />
    </Shell>
  );
};

// ─────────────── 8. Inbox · Raport · Audit ───────────────
const Mini: React.FC<{ clip: string; from: number; label: string; x: number; y: number; ry: number; at: number; z: number }> = ({ clip, from, label, x, y, ry, at, z }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const e = fade(t, at, at + 0.9);
  const W = 620, H = 349;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: W, perspective: 2400, opacity: fade(t, at, at + 0.4), zIndex: z }}>
      <div style={{ transform: `translateY(${(1 - e) * 120}px) rotateY(${ry + (1 - e) * -20}deg) scale(${0.9 + e * 0.1})`, width: W, height: H, borderRadius: 22, overflow: "hidden", boxShadow: "0 0 0 1px rgba(255,255,255,0.16), 0 50px 100px -20px rgba(0,0,0,0.75), 0 30px 120px -40px rgba(95,208,196,0.3)", background: C.ink, position: "relative" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", scale: W / 1920 }}><Clip name={clip} from={from} /></div>
      </div>
      <div style={{ marginTop: 30, fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 48, whiteSpace: "nowrap", color: C.white, textAlign: "center", opacity: fade(t, at + 0.4, at + 1.0) }}>{label}</div>
    </div>
  );
};
const Extra: React.FC = () => (
  <Shell idx={7} win={false}>
    <Mini clip="c8-inbox" from={mark("c8-inbox", "click") + 0.7} label="Inbox pentru medic" x={90} y={360} ry={12} at={0.4} z={1} />
    <Mini clip="c9-raport" from={mark("c9-raport", "scroll") - 1.2} label="Raport în timp real" x={650} y={330} ry={0} at={chunkAt(7, 0) + 0.5} z={3} />
    <Mini clip="c7-audit" from={mark("c7-audit", "verify") - 0.6} label="Audit legat prin hash" x={1210} y={360} ry={-12} at={chunkAt(7, 1) + 0.1} z={2} />
  </Shell>
);

// ─────────────── 9. Final ───────────────
const Final: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const prog = interpolate(t, [0.2, 1.3], [0.78, 1], { ...clamp, easing: Easing.bezier(0.5, 0, 0.2, 1) });
  const burst = interpolate(t, [1.3, 2.6], [0, 1], clamp);
  const color = prog >= 0.999 ? C.verde : C.teal;
  return (
    <Shell idx={8} win={false}>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", translate: "0 -50px" }}>
          <div style={{ position: "relative" }}>
            <div style={{ position: "absolute", inset: -30, borderRadius: "50%", border: `4px solid ${C.verde}`, opacity: (1 - burst) * (burst > 0 ? 0.7 : 0), scale: 1 + burst * 0.6 }} />
            <LoopMark size={360} progress={prog} stroke={3.2} color={color} />
          </div>
          <div style={{ marginTop: 28, fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 210, letterSpacing: "0.05em", color: C.white, lineHeight: 1, opacity: fade(t, 0.7, 1.4) }}>CINC</div>
          <div style={{ marginTop: 22, fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 76, color: C.white, opacity: fade(t, 1.6, 2.4), translate: `0 ${interpolate(t, [1.6, 2.4], [24, 0], { ...clamp, easing: out })}px` }}>Circuit închis pentru fiecare trimitere</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 44, textAlign: "center", fontFamily: FONT_BODY, fontSize: 30, color: "rgba(255,255,255,0.62)", opacity: fade(t, 2.2, 3.0) }}>PH_27_CINC · Date sintetice · Voce generată cu AI</div>
    </Shell>
  );
};

// ─────────────── Bara de progres a circuitului (în stânga, peste scenele cu fereastră) ───────────────
const STEPS = ["Emisă", "Programată", "Efectuată", "Scrisoare primită"];
const Rail: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const s = (i: number) => sceneStarts[i] / FPS;
  const closeT = s(6) + CLOSE_AT;
  const vis = fade(t, s(1) + 2.3, s(1) + 3.1) * (1 - fade(t, s(7) - 0.15, s(7) + 0.35));
  const p = interpolate(t, [s(1) + 2.3, s(2) + 0.6, s(3), s(4) + 0.5, s(5) + 0.4, closeT - 0.3, closeT + 0.9], [0.06, 0.2, 0.3, 0.52, 0.76, 0.8, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const stage = t >= closeT ? 3 : t >= s(5) + 0.4 ? 2 : t >= s(4) + 0.4 ? 1 : t >= s(2) + 0.6 ? 0 : -1;
  const dayStart = s(2) + chunkAt(2, 1);
  const day = Math.round(interpolate(t, [dayStart, dayStart + 1.8, s(5) + 0.2, s(5) + 1.6], [0, 14, 14, 21], clamp));
  const closed = p >= 0.999;
  const red = t >= s(2) + 0.6 + 6.5 && t < s(3) + 0.1 ? true : false; // alerta roșie în scena 3
  void red;
  return (
    <div style={{ position: "absolute", left: 40, top: 40, width: 270, height: 900, opacity: vis, translate: `${(1 - vis) * -40}px 0`, fontFamily: FONT_HEAD, color: C.white }}>
      <div style={{ position: "relative", width: 190, height: 190, marginLeft: 20 }}>
        {closed && <div style={{ position: "absolute", inset: -14, borderRadius: "50%", boxShadow: `0 0 70px ${C.verde}88` }} />}
        <LoopMark size={190} progress={p} stroke={3.4} color={closed ? C.verde : C.teal} />
      </div>
      <div style={{ marginTop: 14, marginLeft: 20, fontSize: 70, fontWeight: 800, lineHeight: 1 }}>Ziua {day > 0 ? `+${day}` : day}</div>
      <div style={{ marginTop: 56, display: "flex", flexDirection: "column", gap: 34 }}>
        {STEPS.map((label, i) => {
          const done = stage > i || (i === 3 && closed), active = stage === i && !done;
          const col = done ? C.verde : active ? (i === 0 && stage === 0 && t > s(2) + chunkAt(2, 2) && t < s(3) ? C.rosu : C.teal) : "rgba(255,255,255,0.28)";
          return (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: 18, opacity: done || active ? 1 : 0.6 }}>
              <div style={{ width: 34, height: 34, borderRadius: 17, border: `4px solid ${col}`, background: done ? col : "transparent", display: "grid", placeItems: "center", boxShadow: active ? `0 0 24px ${col}` : "none" }}>
                {done && <svg width="20" height="20" viewBox="0 0 20 20"><path d="M4 10.5l4 4 8-9" fill="none" stroke={C.ink} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              </div>
              <div style={{ fontFamily: FONT_BODY, fontSize: 34, fontWeight: active || done ? 600 : 400, lineHeight: 1.1, color: done || active ? C.white : "rgba(255,255,255,0.5)" }}>{label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Muzica scade sub voce și revine în pauze; intră și iese lin. */
const musicVolume = (f: number) => {
  const t = f / FPS;
  const base = 0.14, under = 0.05;
  const pts: [number, number][] = [[0, 0], [1.2, base]];
  scenes.forEach((s, i) => {
    const a = sceneStarts[i] / FPS + LEAD, b = a + s.duration;
    pts.push([a - 0.3, base], [a + 0.15, under], [b - 0.1, under], [b + 0.45, base]);
  });
  const end = TOTAL_FRAMES / FPS;
  pts.push([end - 2.6, base], [end, 0]);
  pts.sort((x, y) => x[0] - y[0]);
  const xs: number[] = [], ys: number[] = [];
  for (const [x, y] of pts) { if (!xs.length || x > xs[xs.length - 1]) { xs.push(x); ys.push(y); } }
  return interpolate(t, xs, ys, clamp);
};

const SCENES: React.FC[] = [Problema, Solutia, Rosu, Apel, Programata, Hl7, Validare, Extra, Final];

export const CincDemo: React.FC = () => (
  <AbsoluteFill style={{ background: C.ink }}>
    <TransitionSeries>
      {scenes.map((s, i) => {
        const Scene = SCENES[i];
        return [
          i >= 1 ? <TransitionSeries.Transition key={`tr${i}`} presentation={fadePresentation()} timing={linearTiming({ durationInFrames: TRANS })} /> : null,
          <TransitionSeries.Sequence key={s.id} name={s.id} durationInFrames={s.frames}><Scene /></TransitionSeries.Sequence>,
        ];
      })}
    </TransitionSeries>
    <Rail />
    {scenes.map((_, i) => i >= 1 && <Sfx key={`w${i}`} file="whoosh" at={sceneStarts[i] / FPS} volume={0.28} />)}
    <Audio src={staticFile("music/fundal.mp3")} volume={musicVolume} />
  </AbsoluteFill>
);

void overlapBefore;
