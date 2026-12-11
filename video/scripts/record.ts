/**
 * Înregistrează aplicația REALĂ (date sintetice) la 1920×1080, câte un clip pe pas din scenariul dnei Ionescu.
 * Rulează din rădăcina repo-ului:  pnpm tsx video/scripts/record.ts
 * Necesită serverul pornit (pnpm start) cu SIM_SPEED=2 și apelul în mod „simulat” — NU sună niciun telefon real.
 */
import "dotenv/config";
import { chromium, type Browser, type Page } from "@playwright/test";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const OUT = path.resolve("video/public/clips");
const TMP = path.resolve("video/.cache/rec");
const PW = process.env.DEMO_MEDIC_PASSWORD || "medic-demo";

const CURSOR = `
(() => {
  const d = document.createElement('div');
  d.id = '__cursor';
  d.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(255,255,255,.92);border:3px solid #0E6B66;box-shadow:0 2px 10px rgba(0,0,0,.35);transition:transform .12s;left:-50px;top:-50px';
  const add = () => document.documentElement.appendChild(d);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', add) : add();
  addEventListener('mousemove', (e) => { d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'; }, true);
  addEventListener('mousedown', () => { d.style.transform = 'scale(.7)'; }, true);
  addEventListener('mouseup', () => { d.style.transform = 'scale(1)'; }, true);
})();`;

const log: { name: string; seconds: number; marks: Record<string, number> }[] = [];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function record(browser: Browser, name: string, fn: (page: Page, mark: (k: string) => void) => Promise<void>) {
  const dir = path.join(TMP, name);
  fs.rmSync(dir, { recursive: true, force: true });
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 }, locale: "ro-RO", timezoneId: "Europe/Bucharest",
    recordVideo: { dir, size: { width: 1920, height: 1080 } },
  });
  await ctx.request.post(`${BASE}/api/auth/login`, { data: { username: "medic", password: PW } });
  await ctx.addInitScript(CURSOR);
  const page = await ctx.newPage();
  const t0 = Date.now();
  const marks: Record<string, number> = {};
  await fn(page, (k) => { marks[k] = (Date.now() - t0) / 1000; });
  const seconds = (Date.now() - t0) / 1000;
  await ctx.close();
  const file = fs.readdirSync(dir).find((f) => f.endsWith(".webm"))!;
  const dest = path.join(OUT, `${name}.mp4`);
  // webm → mp4 (H.264) de calitate mare, 30 fps, ca să fie ușor de randat în Remotion
  execSync(`npx remotion ffmpeg -y -loglevel error -i "${path.join(dir, file)}" -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p -r 30 -an "${dest}"`, { cwd: path.resolve("video") });
  log.push({ name, seconds, marks });
  console.log(`✔ ${name}: ${seconds.toFixed(1)} s`);
}

const api = (page: Page, url: string, body?: unknown, method = "POST") =>
  page.evaluate(async ([u, b, m]) => (await fetch(u as string, { method: m as string, headers: { "Content-Type": "application/json" }, body: b ? JSON.stringify(b) : undefined })).json(), [url, body, method] as const);

async function glide(page: Page, x: number, y: number, steps = 30) { await page.mouse.move(x, y, { steps }); }

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  execSync("pnpm demo:reset", { stdio: "inherit" });
  const browser = await chromium.launch();

  // pregătire: mod apel simulat (nu sunăm telefonul real)
  const ctx0 = await browser.newContext();
  await ctx0.request.post(`${BASE}/api/auth/login`, { data: { username: "medic", password: PW } });
  await ctx0.request.put(`${BASE}/api/calls`, { data: { mode: "simulat" } });
  await ctx0.close();

  // 1) panoul în ziua 0
  await record(browser, "c1-panou", async (page) => {
    await page.goto(BASE, { waitUntil: "networkidle" });
    await glide(page, 1000, 150); await sleep(2500); await glide(page, 420, 600, 40); await sleep(2800);
  });

  // 2) +14 zile → alertă roșie (live)
  await record(browser, "c2-rosu", async (page, mark) => {
    await page.goto(BASE, { waitUntil: "networkidle" }); await sleep(1600);
    mark("clock"); await api(page, "/api/demo/clock", { addDays: 14 });
    await sleep(3200); await glide(page, 250, 560, 40); await sleep(2600);
  });

  // 3) „Sună pacientul” → panou „Apel în curs” (simulare, același flux ca agentul real)
  await record(browser, "c3-apel", async (page, mark) => {
    await page.goto(BASE, { waitUntil: "networkidle" }); await sleep(1200);
    const btn = page.getByTestId("call-r-001");
    const box = (await btn.boundingBox())!;
    await glide(page, box.x + box.width / 2, box.y + box.height / 2, 35); await sleep(500);
    mark("click"); await btn.click();
    await page.getByTestId("call-status").filter({ hasText: "Apel încheiat" }).waitFor({ timeout: 120_000 });
    mark("end"); await sleep(2500);
  });

  // 4) programată (galben), live pe panou
  await record(browser, "c4-programata", async (page) => {
    await page.goto(BASE, { waitUntil: "networkidle" }); await sleep(1500);
    const card = page.getByTestId("card-r-001"); await card.evaluate((el) => el.scrollIntoView({ block: "center" })); await sleep(900);
    const b = (await card.boundingBox())!;
    await glide(page, b.x + 200, b.y + 60, 35); await sleep(3800);
  });

  // pregătire: ziua +21 și mesajele HL7 (rezumatul se generează înainte să filmăm ecranul)
  const prep = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await prep.request.post(`${BASE}/api/auth/login`, { data: { username: "medic", password: PW } });
  await prep.request.post(`${BASE}/api/demo/clock`, { data: { addDays: 7 } });
  const send = await (await prep.request.post(`${BASE}/api/demo/hl7`, { data: { referralId: "r-001" } })).json();
  const letterId: string = send.letterId;
  for (let i = 0; i < 60; i++) {
    const m = await (await prep.request.get(`${BASE}/api/hl7/${letterId}`)).json();
    if (m.message.summary) break;
    await sleep(1500);
  }
  await prep.close();

  // 5) mesajul HL7 → resurse FHIR, cu evidențierea legăturilor
  await record(browser, "c5-hl7", async (page, mark) => {
    await page.goto(`${BASE}/hl7/${letterId}`, { waitUntil: "networkidle" }); await sleep(1600);
    const cards = page.getByTestId("fhir-MedicationStatement");
    for (let i = 0; i < 3; i++) {
      const b = (await cards.nth(i).boundingBox())!;
      mark(`med${i}`); await glide(page, b.x + 300, b.y + 40, 28); await sleep(1500);
    }
    const d = (await page.getByTestId("fhir-DocumentReference").boundingBox())!;
    mark("doc"); await glide(page, d.x + 300, d.y + 40, 25); await sleep(1500);
  });

  // 6) rezumat „Ce s-a schimbat” → validare → circuit închis → verde
  await record(browser, "c6-validare", async (page, mark) => {
    await page.goto(`${BASE}/hl7/${letterId}`, { waitUntil: "networkidle" }); await sleep(1200);
    const rev = page.getByTestId("hl7-review"); const rb = (await rev.boundingBox())!;
    await glide(page, rb.x + rb.width / 2, rb.y + rb.height / 2, 30); await sleep(400);
    mark("review"); await rev.click(); await sleep(3600);
    const val = page.getByTestId("summary-validate"); const vb = (await val.boundingBox())!;
    await glide(page, vb.x + vb.width / 2, vb.y + vb.height / 2, 30); await sleep(500);
    mark("validate"); await val.click();
    await page.getByTestId("circuit-closed").waitFor({ timeout: 15_000 }); mark("closed");
    await sleep(4600);
    await page.waitForURL((u) => u.pathname === "/", { timeout: 15_000 }); mark("dashboard"); await sleep(3200);
  });

  // 7) jurnalul de audit
  await record(browser, "c7-audit", async (page, mark) => {
    await page.goto(`${BASE}/audit`, { waitUntil: "networkidle" }); await sleep(1500);
    const v = page.getByTestId("audit-verify"); const b = (await v.boundingBox())!;
    await glide(page, b.x + b.width / 2, b.y + b.height / 2, 30); await sleep(400);
    mark("verify"); await v.click(); await page.getByTestId("audit-result").waitFor(); await sleep(3500);
  });

  await browser.close();
  fs.writeFileSync(path.resolve("video/src/clips.json"), JSON.stringify(log, null, 2));
  execSync("pnpm demo:reset", { stdio: "inherit" });
}
main().catch((e) => { console.error(e); process.exit(1); });
