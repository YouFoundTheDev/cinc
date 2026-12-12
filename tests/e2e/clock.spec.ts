import { expect, test } from "@playwright/test";
import { resetDemo } from "./helpers";

test.beforeEach(() => resetDemo());
test.afterAll(() => resetDemo());

test("tasta D deschide panoul; +14 zile aprinde alerta ROȘIE live pe cardul dnei Ionescu", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("În direct")).toBeVisible();
  await expect(page.getByTestId("count-rosu")).toHaveText("0");
  const card = page.getByTestId("card-r-001");
  await expect(card).toHaveAttribute("data-level", "none");

  await page.keyboard.press("d");
  await expect(page.getByTestId("demo-panel")).toBeVisible();
  await page.getByTestId("clock-plus-14").click();

  await expect(card).toHaveAttribute("data-level", "rosu", { timeout: 6000 });
  await expect(page.getByTestId("count-rosu")).not.toHaveText("0");
  await expect(card).toContainText("Roșu");
  await expect(card).toContainText("neprogramată de 14 zile");
  await expect(page.getByTestId("clock-chip")).toContainText("ziua +14");
  // roșul urcă primul în coloană
  await expect(page.getByTestId("col-emisa").locator("[data-testid^=card-]").first()).toHaveAttribute("data-level", "rosu");
  await page.screenshot({ path: "test-results/screens/faza2-alerta-rosie.png" });
});

test("Reset demo din panou readuce ceasul la 0 și stările inițiale", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("În direct")).toBeVisible();
  await page.keyboard.press("d");
  await page.getByTestId("clock-plus-14").click();
  await expect(page.getByTestId("card-r-001")).toHaveAttribute("data-level", "rosu", { timeout: 6000 });
  await page.getByTestId("demo-reset").click();
  await expect(page.getByTestId("card-r-001")).toHaveAttribute("data-level", "none", { timeout: 8000 });
  await expect(page.getByTestId("clock-chip")).not.toContainText("ziua +");
});

test("tasta P comută modul prezentare", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("În direct")).toBeVisible(); // pagina e hidratată
  await page.keyboard.press("p");
  await expect(page.locator("html")).toHaveAttribute("data-prezentare", "1");
  await page.keyboard.press("p");
  await expect(page.locator("html")).toHaveAttribute("data-prezentare", "0");
});
