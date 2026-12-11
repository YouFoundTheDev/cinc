import { Composition } from "remotion";
import { CincDemo } from "./Demo";
import { FPS, TOTAL_FRAMES } from "./timing";

export const RemotionRoot: React.FC = () => (
  <Composition id="CincDemo" component={CincDemo} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} />
);
