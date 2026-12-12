import { expect, test } from "@playwright/test";
import { resetDemo } from "./helpers";

test.beforeEach(() => resetDemo());
test.afterAll(() => resetDemo());

test("navigare între ecrane: Panou, Trimiteri, Pacienți, Apeluri, Mesaje HL7, Jurnal de audit", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByTestId("main-nav");
  for (const [label, title] of [["Trimiteri", "Trimiteri"], ["Pacienți", "Pacienți"], ["Apeluri", "Apeluri"], ["Mesaje HL7", "Mesaje HL7"]] as const) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page.getByTestId("page-title")).toHaveText(title);
  }
  await nav.getByRole("link", { name: "Jurnal de audit" }).click();
  await expect(page.getByRole("heading", { name: "Jurnal de audit" })).toBeVisible();
  await nav.getByRole("link", { name: "Panou" }).click();
  await expect(page.getByTestId("col-emisa")).toBeVisible();
});

test("Trimiteri: tabel cu filtre; „Trimitere nouă” emite biletul și apare live pe panou", async ({ page, context }) => {
  await page.goto("/trimiteri");
  await expect(page.getByTestId("ref-row").first()).toBeVisible();
  const total = await page.getByTestId("ref-row").count();
  expect(total).toBeGreaterThan(30);
  await page.getByTestId("f-status-programata").click();
  expect(await page.getByTestId("ref-row").count()).toBeLessThan(total);
  await page.getByTestId("f-status-programata").click();
  await page.getByTestId("ref-search").fill("Ionescu");
  await expect(page.getByTestId("ref-row")).toHaveCount(1);
  await page.getByTestId("ref-search").fill("");

  // panoul deschis în paralel se actualizează live
  const board = await context.newPage();
  await board.goto("/");
  await expect(board.getByText("În direct")).toBeVisible();
  const before = Number(await board.getByTestId("colcount-emisa").innerText());

  await page.getByTestId("new-referral").click();
  await page.getByTestId("nr-search").fill("Lungu");
  await page.getByTestId("nr-pick-p-015").click();
  await page.getByTestId("nr-specialty").selectOption("Cardiologie");
  await page.getByTestId("nr-prio-urgenta").check({ force: true });
  await page.getByTestId("nr-reason").fill("Dureri toracice la efort, evaluare cardiologică");
  await page.getByTestId("nr-submit").click();
  await expect(page.getByTestId("new-referral-dialog")).toBeHidden();
  await expect(page.getByTestId("ref-row").filter({ hasText: "Dan Lungu" }).filter({ hasText: "Cardiologie" })).toBeVisible();
  await expect(board.getByTestId("colcount-emisa")).toHaveText(String(before + 1), { timeout: 8000 });
});

test("Trimitere nouă: validare (motiv obligatoriu)", async ({ page }) => {
  await page.goto("/trimiteri");
  await page.getByTestId("new-referral").click();
  await page.getByTestId("nr-search").fill("Radu");
  await page.getByTestId("nr-pick-p-009").click();
  await page.getByTestId("nr-submit").click();
  await expect(page.getByTestId("nr-error")).toBeVisible();
});

test("Pacienți: căutare și deschiderea fișei; notă adăugată în istoric", async ({ page }) => {
  await page.goto("/pacienti");
  await expect(page.getByTestId("pat-row")).toHaveCount(40);
  await page.getByTestId("pat-search").fill("Elena");
  await expect(page.getByTestId("pat-row")).toHaveCount(1);
  await page.getByTestId("pat-row").getByRole("link", { name: "Elena Ionescu" }).click();
  await expect(page.getByTestId("patient-name")).toHaveText("Elena Ionescu");
  await page.getByTestId("note-input").fill("A sunat la cabinet; vine luni cu analizele.");
  await page.getByTestId("note-save").click();
  await expect(page.getByTestId("timeline-event").filter({ hasText: "Notă a cabinetului" })).toBeVisible({ timeout: 6000 });
  await expect(page.getByTestId("timeline-event").filter({ hasText: "vine luni cu analizele" })).toBeVisible();
});

test("Apeluri: istoric cu transcript și rezumat după un apel", async ({ page, request }) => {
  await page.goto("/apeluri");
  await expect(page.getByTestId("calls-empty")).toBeVisible();
  const r = await request.post("/api/calls", { data: { referralId: "r-001", mode: "simulat" } });
  expect(r.ok()).toBeTruthy();
  await expect(page.getByTestId("call-row")).toHaveCount(1, { timeout: 10_000 });
  await expect(page.getByTestId("call-row")).toHaveAttribute("data-status", "incheiat", { timeout: 60_000 });
  // panoul „Apel în curs” se deschide singur pe orice pagină; îl închidem ca să ajungem la listă
  const close = page.getByRole("button", { name: "Închide panoul de apel" });
  if (await close.isVisible()) await close.click();
  await page.getByTestId("call-toggle").click();
  await expect(page.getByTestId("call-transcript-view")).toContainText("asistentul AI");
  await expect(page.getByTestId("call-transcript-view")).toContainText("Rezumat");
});

test("fișa: SMS de reamintire apare în istoric (simulat pentru numere nepermise)", async ({ page }) => {
  await page.goto("/pacient/p-001");
  await page.getByTestId("sms-r-001").click();
  await expect(page.getByTestId("timeline-event").filter({ hasText: "SMS" }).first()).toBeVisible({ timeout: 6000 });
});
