import { expect, test } from "@playwright/test";
import { resetDemo } from "./helpers";

test.beforeEach(() => resetDemo());
test.afterAll(() => resetDemo());

test("Sună pacientul → panou „Apel în curs” live → agent programează → cardul trece în „Programată” (galben)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("În direct")).toBeVisible();
  await page.keyboard.press("d");
  await page.getByTestId("call-mode-simulat").click();
  await page.getByTestId("clock-plus-14").click();
  await expect(page.getByTestId("card-r-001")).toHaveAttribute("data-level", "rosu", { timeout: 6000 });
  await page.keyboard.press("d"); // închidem panoul demo

  await page.getByTestId("call-r-001").click();
  const panel = page.getByTestId("call-panel");
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId("call-patient")).toHaveText("Elena Ionescu");
  await expect(panel.getByTestId("call-status")).toContainText(/Sună|În convorbire/);

  // agentul se prezintă din prima replică și lucrează cu unelte, vizibile live
  await expect(panel.getByTestId("call-transcript")).toContainText("asistentul AI", { timeout: 15000 });
  await expect(panel.locator('[data-testid="call-event"][data-type="bariera"]')).toBeVisible({ timeout: 25000 });
  await page.screenshot({ path: "test-results/screens/faza3-apel-in-curs.png" });
  await expect(panel.locator('[data-testid="call-event"][data-type="locuri_cautate"]')).toBeVisible({ timeout: 25000 });
  await expect(panel.locator('[data-testid="call-event"][data-type="programata"]')).toBeVisible({ timeout: 25000 });

  // dashboard-ul din spate s-a actualizat live
  await expect(page.getByTestId("col-programata").getByTestId("card-r-001")).toBeAttached();
  await expect(page.getByTestId("card-r-001")).toHaveAttribute("data-level", "galben");

  await expect(panel.getByTestId("call-status")).toContainText("Apel încheiat", { timeout: 30000 });
  await expect(panel.getByTestId("call-summary")).toContainText("listă de așteptare");
  await page.screenshot({ path: "test-results/screens/faza3-apel-incheiat.png" });

  // transcriptul și apelul intră în fișă
  await page.goto("/pacient/p-001");
  await expect(page.getByTestId("timeline-event").filter({ hasText: "Apel încheiat" })).toBeVisible();
  await expect(page.getByTestId("timeline-event").filter({ hasText: "Programat de agentul AI" })).toBeVisible();
});

test("simptome noi → agentul predă imediat cazul medicului (ROȘU, escaladat)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("În direct")).toBeVisible();
  await page.keyboard.press("d");
  await page.getByTestId("demo-call-symptoms").click();
  await expect(page.getByTestId("call-panel").locator('[data-testid="call-event"][data-type="escaladata"]')).toBeVisible({ timeout: 25000 });
  await expect(page.getByTestId("card-r-001")).toHaveAttribute("data-level", "rosu");
  await expect(page.getByTestId("card-r-001")).toContainText("Predat medicului");
});
