import "dotenv/config";
import { chromium } from "@playwright/test";
async function main() {
  const [path="/", out="x.png", w="1440", h="780"] = process.argv.slice(2);
  const base = "http://localhost:3000";
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, locale: "ro-RO" });
  await ctx.request.post(`${base}/api/auth/login`, { data: { username: "medic", password: process.env.DEMO_MEDIC_PASSWORD || "medic-demo" } });
  const page = await ctx.newPage();
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out });
  await browser.close();
}
void main();
