import "dotenv/config";
import { request, type FullConfig } from "@playwright/test";
import fs from "node:fs";

export const creds = {
  medic: process.env.DEMO_MEDIC_PASSWORD || "medic-demo",
  asistent: process.env.DEMO_ASISTENT_PASSWORD || "asistent-demo",
};

/** Se autentifică o dată ca medic și salvează sesiunea pentru toate testele. */
export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL ?? "http://localhost:3000";
  fs.mkdirSync("tests/e2e/.auth", { recursive: true });
  const ctx = await request.newContext({ baseURL });
  const res = await ctx.post("/api/auth/login", { data: { username: "medic", password: creds.medic } });
  if (!res.ok()) throw new Error(`Login medic eșuat: ${res.status()}`);
  await ctx.storageState({ path: "tests/e2e/.auth/medic.json" });
  const ctx2 = await request.newContext({ baseURL });
  const res2 = await ctx2.post("/api/auth/login", { data: { username: "asistent", password: creds.asistent } });
  if (!res2.ok()) throw new Error(`Login asistent eșuat: ${res2.status()}`);
  await ctx2.storageState({ path: "tests/e2e/.auth/asistent.json" });
}
