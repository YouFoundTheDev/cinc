import { expect, test } from "@playwright/test";
import { resetDemo } from "./helpers";

test.beforeEach(() => resetDemo());
test.afterAll(() => resetDemo());

test("SCENARIUL DEMO COMPLET: roșu → apel AI → galben → HL7 → FHIR → validare → verde, circuit închis", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/");
  await expect(page.getByText("În direct")).toBeVisible();

  // 1) ziua +14, neprogramată → alertă roșie
  await page.keyboard.press("d");
  await page.getByTestId("call-mode-simulat").click();
  await page.getByTestId("clock-plus-14").click();
  const card = page.getByTestId("card-r-001");
  await expect(card).toHaveAttribute("data-level", "rosu", { timeout: 8000 });
  await page.keyboard.press("d");

  // 2) apel AI → programează → galben
  await page.getByTestId("call-r-001").click();
  const panel = page.getByTestId("call-panel");
  await expect(panel.getByTestId("call-status")).toContainText("Apel încheiat", { timeout: 60_000 });
  await expect(page.getByTestId("col-programata").getByTestId("card-r-001")).toBeAttached();
  await expect(card).toHaveAttribute("data-level", "galben");
  await panel.getByRole("button", { name: "Închide panoul", exact: true }).click();

  // 3) ziua +21 → mesajul HL7 de externare
  await page.keyboard.press("d");
  await page.getByTestId("clock-plus-7").click();
  await expect(page.getByTestId("clock-chip")).toContainText("ziua +21", { timeout: 8000 });
  await page.getByTestId("demo-hl7").click();
  await page.waitForURL(/\/hl7\//, { timeout: 20_000 });
  await expect(page.getByTestId("hl7-type")).toHaveText("MDM^T02");

  // ecranul împărțit: HL7 brut stânga, resurse FHIR dreapta, cu legături
  await expect(page.getByTestId("seg-MSH")).toBeVisible();
  await expect(page.getByTestId("seg-DG1").or(page.getByTestId("seg-OBX").first())).toBeVisible();
  await expect(page.getByTestId("fhir-DocumentReference")).toBeVisible();
  await expect(page.getByTestId("fhir-MedicationStatement")).toHaveCount(3);
  await page.getByTestId("fhir-MedicationStatement").first().hover();
  await expect(page.locator('[data-testid="hl7-raw"] [data-active]').first()).toBeVisible();
  await page.screenshot({ path: "test-results/screens/faza4-hl7-split.png" });
  // tab-ul mesajului de externare (ADT^A03) are Encounter + Condition
  await page.getByRole("link", { name: /Externare/ }).click();
  await expect(page.getByTestId("hl7-type")).toHaveText("ADT^A03");
  await expect(page.getByTestId("fhir-Encounter")).toBeVisible();
  await expect(page.getByTestId("fhir-Condition")).toBeVisible();
  await page.getByRole("link", { name: /Scrisoare/ }).first().click();

  // 4) rezumat „Ce s-a schimbat” → medicul validează
  // rezumatul poate veni de la Claude (OpenRouter) sau local: așteptăm să fie gata, indiferent de formulare
  await expect(page.getByTestId("hl7-review")).toBeEnabled({ timeout: 90_000 });
  await page.getByTestId("hl7-review").click();
  const dlg = page.getByTestId("summary-dialog");
  await expect(dlg.getByTestId("summary-dx")).toContainText("Polip al colonului");
  await expect(dlg.locator('[data-change="inceput"]')).toContainText("Pantoprazol");
  await expect(dlg.locator('[data-change="oprit"]')).toContainText("Aspirină");
  await expect(dlg.locator('[data-change="modificat"]')).toContainText("Atorvastatină");
  await page.screenshot({ path: "test-results/screens/faza4-rezumat.png" });
  const [vr] = await Promise.all([page.waitForResponse((r) => r.url().includes("/validate")), dlg.getByTestId("summary-validate").click()]);
  expect(vr.status(), await vr.text()).toBe(200);

  // 5) circuit închis: animația + verde
  await expect(page.getByTestId("circuit-closed")).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId("circuit-closed")).toContainText("Circuit închis");
  await page.waitForTimeout(2800);
  await page.screenshot({ path: "test-results/screens/faza4-circuit-inchis.png" });
  await page.waitForURL((u) => u.pathname === "/", { timeout: 15_000 });
  await expect(page.getByTestId("col-scrisoare_primita").getByTestId("card-r-001")).toBeAttached({ timeout: 8000 });
  await expect(page.getByTestId("card-r-001")).toHaveAttribute("data-level", "verde");

  // fișa: medicația actualizată
  await page.goto("/pacient/p-001");
  await expect(page.getByText("Pantoprazol")).toBeVisible();
  await expect(page.getByText("Aspirină")).toHaveCount(0);
  await page.screenshot({ path: "test-results/screens/faza4-fisa-final.png" });
});
