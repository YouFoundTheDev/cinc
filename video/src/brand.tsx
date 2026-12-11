import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadPlex } from "@remotion/google-fonts/IBMPlexSans";

const bric = loadBricolage("normal", { weights: ["700", "800"], subsets: ["latin", "latin-ext"] });
const plex = loadPlex("normal", { weights: ["400", "500", "600"], subsets: ["latin", "latin-ext"] });

export const FONT_HEAD = bric.fontFamily;
export const FONT_BODY = plex.fontFamily;
export const C = {
  ink: "#0C2229", teal: "#5FD0C4", bucla: "#0E6B66", white: "#FFFFFF", rosu: "#FF6B5E", galben: "#F5C451", verde: "#6FD3A0",
};

/** Cercul care se închide (logo CINC). `progress` 0..1; la 1 e închis. */
export const LoopMark: React.FC<{ size: number; progress: number; stroke?: number; color?: string; dot?: boolean }> = ({ size, progress, stroke = 3.6, color = C.teal, dot = true }) => {
  const r = 14, c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  const a = -Math.PI / 2 + p * 2 * Math.PI;
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} style={{ overflow: "visible" }}>
      <circle cx="16" cy="16" r={r} fill="none" stroke={color} strokeOpacity={0.16} strokeWidth={stroke * 0.55} />
      <circle cx="16" cy="16" r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 16 16)" />
      {dot && p < 0.999 && <circle cx={16 + r * Math.cos(a)} cy={16 + r * Math.sin(a)} r={stroke * 0.95} fill={color} />}
    </svg>
  );
};
