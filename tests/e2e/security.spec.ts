import { expect, test } from "@playwright/test";
import { resetDemo } from "./helpers";
import { creds } from "./global-setup";

test.beforeEach(() => resetDemo());
test.afterAll(() => resetDemo());

test.describe("neautentificat", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("pagina principală redirecționează la login; API-ul răspunde 401", async ({ page, request }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByTestId("login-form")).toBeVisible();
    expect((await request.get("/api/board")).status()).toBe(401);
    expect((await request.get("/api/stream")).status()).toBe(401);
    expect((await request.post("/api/hl7", { data: "MSH|^~\\&|x" })).status()).toBe(401);
  });

  test("parolă greșită → mesaj de eroare, fără sesiune", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("login-password").fill("gresita");
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("login-error")).toContainText("incorecte");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login medic: intră în panou, vede jurnalul de audit; logout funcționează", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("login-password").fill(creds.medic);
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("user-role")).toHaveText("medic de familie");
    await expect(page.getByRole("link", { name: "Audit", exact: true })).toBeVisible();
    await page.getByTestId("logout").click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("serverul de unelte cere secretul partajat (nu sesiunea)", async ({ request }) => {
    const secret = process.env.TOOLS_SHARED_SECRET;
    test.skip(!secret, "TOOLS_SHARED_SECRET nu este setat în .env");
    expect((await request.post("/api/tools/cauta_locuri_disponibile", { data: { referral_id: "r-001" } })).status()).toBe(401);
    expect((await request.post("/api/tools/cauta_locuri_disponibile", { data: { referral_id: "r-001" }, headers: { "x-cinc-secret": "gresit" } })).status()).toBe(401);
    const ok = await request.post("/api/tools/cauta_locuri_disponibile", { data: { referral_id: "r-001" }, headers: { "x-cinc-secret": secret! } });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).locuri.length).toBeGreaterThan(0);
  });
});

test.describe("asistentă", () => {
  test.use({ storageState: "tests/e2e/.auth/asistent.json" });

  test("nu poate valida rezumatul HL7, nu vede jurnalul de audit", async ({ page, request }) => {
    const send = await request.post("/api/demo/hl7", { data: { referralId: "r-001" } });
    expect(send.ok()).toBeTruthy();
    const { letterId } = await send.json();
    await page.goto(`/hl7/${letterId}`);
    await expect(page.getByTestId("user-role")).toHaveText("asistent(ă) medical(ă)");
    await expect(page.getByRole("link", { name: "Audit", exact: true })).toHaveCount(0);
    // rezumatul poate veni de la Claude (OpenRouter) sau local: așteptăm să fie gata, indiferent de formulare
  await expect(page.getByTestId("hl7-review")).toBeEnabled({ timeout: 90_000 });
    await page.getByTestId("hl7-review").click();
    await expect(page.getByTestId("summary-readonly")).toBeVisible();
    await expect(page.getByTestId("summary-validate")).toBeDisabled();
    // și la nivel de API
    expect((await request.post(`/api/hl7/${letterId}/validate`)).status()).toBe(403);
    await page.goto("/audit");
    await expect(page.getByText("Acces permis doar medicului")).toBeVisible();
    expect((await request.get("/api/audit")).status()).toBe(403);
  });
});

test("jurnal de audit: înregistrează deschiderea fișei, apelul, mesajul HL7 și validarea; verificarea prinde alterarea", async ({ page, request }) => {
  test.setTimeout(120_000);
  // acțiuni auditate
  await page.goto("/pacient/p-001");
  await expect(page.getByTestId("patient-name")).toBeVisible();
  await request.post("/api/calls", { data: { referralId: "r-001", mode: "simulat" } });
  const hl7 = await (await request.post("/api/demo/hl7", { data: { referralId: "r-001" } })).json();
  await page.goto(`/hl7/${hl7.letterId}`);
  // rezumatul poate veni de la Claude (OpenRouter) sau local: așteptăm să fie gata, indiferent de formulare
  await expect(page.getByTestId("hl7-review")).toBeEnabled({ timeout: 90_000 });
  await page.getByTestId("hl7-review").click();
  const [vr] = await Promise.all([page.waitForResponse((r) => r.url().includes("/validate")), page.getByTestId("summary-validate").click()]);
  expect(vr.status(), await vr.text()).toBe(200);
  await expect(page.getByTestId("circuit-closed")).toBeVisible({ timeout: 8000 });

  await page.goto("/audit");
  const actions = await page.getByTestId("audit-row").evaluateAll((els) => els.map((e) => e.getAttribute("data-action")));
  for (const a of ["fisa.vizualizare", "apel.initiat", "mesaj_hl7.primit", "hl7.vizualizare", "rezumat.validat"]) expect(actions).toContain(a);

  // verificare: intactă
  await page.getByTestId("audit-verify").click();
  await expect(page.getByTestId("audit-result")).toHaveAttribute("data-ok", "true");
  await expect(page.getByTestId("audit-result")).toContainText("Lanț intact");
  await page.screenshot({ path: "test-results/screens/faza5-audit-intact.png" });

  // alterare simulată → verificarea o detectează
  expect((await request.post("/api/demo/tamper")).ok()).toBeTruthy();
  await page.getByTestId("audit-verify").click();
  await expect(page.getByTestId("audit-result")).toHaveAttribute("data-ok", "false");
  await expect(page.getByTestId("audit-result")).toContainText("Integritate compromisă");
  await page.screenshot({ path: "test-results/screens/faza5-audit-alterat.png" });
  expect((await request.delete("/api/demo/tamper")).ok()).toBeTruthy();
  await page.getByTestId("audit-verify").click();
  await expect(page.getByTestId("audit-result")).toHaveAttribute("data-ok", "true");
});
