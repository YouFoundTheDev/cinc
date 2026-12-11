import { expect, test } from "@playwright/test";
import { resetDemo } from "./helpers";

test.beforeEach(() => resetDemo());
test.afterAll(() => resetDemo());

test("panoul afișează coloanele și trimiterea dnei Ionescu în „Emisă”", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Electronic nu înseamnă urmărit")).toBeVisible();
  for (const k of ["emisa", "programata", "efectuata", "scrisoare_primita"]) await expect(page.getByTestId(`col-${k}`)).toBeVisible();
  await expect(page.getByTestId("col-emisa").getByTestId("card-r-001")).toBeAttached();
  await expect(page.getByText("În direct")).toBeVisible();
});

test("SSE: când se schimbă starea, cardul se mută în altă coloană, fără reîncărcare", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByText("În direct")).toBeVisible();
  const before = Number(await page.getByTestId("colcount-programata").innerText());
  const res = await request.post("/api/referrals/r-001/status", { data: { to: "programata", title: "Programat la Ambulatoriul Clinic Central", actor: "Agent AI" } });
  expect(res.ok()).toBeTruthy();
  await expect(page.getByTestId("col-programata").getByTestId("card-r-001")).toBeAttached({ timeout: 5000 });
  await expect(page.getByTestId("col-emisa").getByTestId("card-r-001")).toHaveCount(0);
  await expect(page.getByTestId("colcount-programata")).toHaveText(String(before + 1));
});

test("fișa pacientului afișează timeline-ul și se actualizează live", async ({ page, request }) => {
  await page.goto("/pacient/p-001");
  await expect(page.getByTestId("patient-name")).toHaveText("Elena Ionescu");
  await expect(page.getByTestId("cnp")).toBeVisible();
  await expect(page.getByText("SINTETIC")).toBeVisible();
  await expect(page.getByTestId("timeline-event")).toHaveCount(1);
  await request.post("/api/referrals/r-001/status", { data: { to: "programata", title: "Programat peste 5 zile", actor: "Agent AI" } });
  await expect(page.getByTestId("timeline-event")).toHaveCount(2, { timeout: 5000 });
  await expect(page.getByTestId("timeline-event").first()).toContainText("Programat peste 5 zile");
});
