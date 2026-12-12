// Utilitar: pnpm tsx scripts/shot.ts <cale> <fisier.png> [taste-de-apasat]
// Se autentifică automat ca medic (parola din .env sau cea implicită de dezvoltare).
import "dotenv/config";
import { chromium } from "@playwright/test";

async function main() {
  const [path = "/", out = "test-results/shot.png", key] = process.argv.slice(2);
  const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "ro-RO", timezoneId: "Europe/Bucharest" });
  await ctx.request.post(`${base}/api/auth/login`, { data: { username: "medic", password: process.env.DEMO_MEDIC_PASSWORD || "medic-demo" } });
  const page = await ctx.newPage();
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  if (key) await page.keyboard.press(key);
  await page.waitForTimeout(700);
  await page.screenshot({ path: out });
  await browser.close();
}
void main();
