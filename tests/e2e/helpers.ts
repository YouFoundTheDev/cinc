import { execSync } from "node:child_process";

export function resetDemo() {
  execSync("pnpm demo:reset", { stdio: "pipe" });
}
