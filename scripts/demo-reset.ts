import "dotenv/config";
import { resetDemo } from "../src/lib/seed";

async function main() {
  const r = await resetDemo();
  console.log(`✔ Demo resetat în ${r.ms} ms — ${r.patients} pacienți, ${r.referrals} trimiteri, FHIR: ${r.fhir}`);
  if (r.fhir !== "ok") console.warn("⚠ HAPI FHIR nu a fost actualizat (pornește `docker compose up -d`).");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
