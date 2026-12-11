// Utilitar: pnpm tsx scripts/shot.ts <cale> <fisier.png> [taste-de-apasat]
import { chromium } from "@playwright/test";

async function main() {
  const [path = "/", out = "screenshots/shot.png", key] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, locale: "ro-RO" });
  await page.goto(`http://localhost:3000${path}`, { waitUntil: "networkidle" });
  if (key) await page.keyboard.press(key);
  await page.waitForTimeout(600);
  await page.screenshot({ path: out });
  await browser.close();
}
main();
