import fs from "node:fs";

/** Resetează starea demo prin API (funcționează și când serverul ține baza deschisă — PGlite — și pe Vercel). */
export async function resetDemo() {
  const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
  const state = JSON.parse(fs.readFileSync("tests/e2e/.auth/medic.json", "utf8")) as { cookies: { name: string; value: string }[] };
  const cookie = state.cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  const res = await fetch(`${base}/api/demo/reset`, { method: "POST", headers: { cookie } });
  if (!res.ok) throw new Error(`Reset demo eșuat: ${res.status}`);
}
