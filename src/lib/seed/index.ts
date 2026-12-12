import { sql } from "drizzle-orm";
import { db, ready, schema } from "../db";
import { syntheticCnp } from "../cnp";
import { addDays } from "../time";
import { fhirAvailable, fhirTransaction } from "../fhir/client";
import { buildSeedEntries } from "../fhir/seed-bundle";
import { audit, restoreTamper } from "../audit";
import { stopAllSimulations } from "../voice/simulated";
import { runAlertTick } from "../alerts-engine";
import { CABINET, PATIENTS, REFERRALS, SLOT_DOCTORS, SLOT_PLACES, SPECIALTIES } from "./data";

const iso = (d: Date) => d.toISOString();

/** Ora locală (RO) la care apar programările: 09:00–14:30. */
function atHour(base: Date, dayOffset: number, hour: number, minute = 0) {
  const d = addDays(base, dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

/** Repopulează Postgres cu date sintetice, ancorate la `base` (ziua 0 a demo-ului). Jurnalul de audit NU se atinge. */
export async function seedDatabase(base: Date = new Date()): Promise<void> {
  await ready;
  await db.transaction(async (tx) => {
    // un singur TRUNCATE (FK-uri între tabele) + reset identități; audit_log rămâne neatins (append-only)
    await tx.execute(sql`TRUNCATE TABLE hl7_messages, calls, events, slots, referrals, patients, users, app_state RESTART IDENTITY`);
    // live_events: DELETE, nu TRUNCATE — numărătoarea (seq) nu se repornește, ca fluxurile SSE deschise să primească în continuare evenimente
    await tx.execute(sql`DELETE FROM live_events`);

    await tx.insert(schema.users).values([
      { id: "u-medic", username: "medic", displayName: CABINET.doctorName, role: "medic" },
      { id: "u-asistent", username: "asistent", displayName: CABINET.nurseName, role: "asistent" },
    ]);

    // Pacienți (CNP sintetic, cifră de control invalidă). Telefonul lui Elena (DEMO_PATIENT_PHONE) și al Rodicăi Diaconu (DEMO_PATIENT_PHONE_2) vin din .env pentru apelurile reale.
    await tx.insert(schema.patients).values(
      PATIENTS.map((p, i) => ({
        id: p.id, lastName: p.lastName, firstName: p.firstName, sex: p.sex, birthDate: p.birthDate,
        cnp: syntheticCnp(p.sex, p.birthDate, 40, 100 + i),
        phone: i === 0 && process.env.DEMO_PATIENT_PHONE ? process.env.DEMO_PATIENT_PHONE
          // al doilea număr real de demo (o colegă): pacienta Rodica Diaconu (Oftalmologie, trimiterea r-004)
          : p.lastName === "Diaconu" && p.firstName === "Rodica" && process.env.DEMO_PATIENT_PHONE_2 ? process.env.DEMO_PATIENT_PHONE_2
          : `+40700000${String(100 + i).slice(-3)}`,
        city: p.city, medications: p.meds, conditions: p.conditions,
      })),
    );

    // Trimiteri + istoricul lor de evenimente (inserate în bloc, după trimiteri, din cauza FK)
    const refRows: (typeof schema.referrals.$inferInsert)[] = [];
    const allEvents: (typeof schema.events.$inferInsert)[] = [];
    REFERRALS.forEach((r, i) => {
      const id = `r-${String(i + 1).padStart(3, "0")}`;
      const patient = PATIENTS[r.patient - 1];
      const issued = addDays(base, -r.ago);
      const expires = addDays(issued, 30);
      const sched = r.sched !== undefined ? atHour(base, r.sched, 10, 30) : null;
      const perf = r.perf !== undefined ? atHour(base, r.perf, 11) : null;
      const letter = r.letter !== undefined ? atHour(base, r.letter, 15) : null;

      const evs: (typeof schema.events.$inferInsert)[] = [];
      const ev = (type: string, at: Date, actor: string, title: string, detail?: string) =>
        evs.push({ referralId: id, patientId: patient.id, type, at: iso(at), actor, title, detail });

      ev("emisa", issued, CABINET.doctorName, `Bilet de trimitere emis — ${r.specialty}`,
        `${r.priority === "normala" ? "Prioritate normală" : r.priority === "urgenta" ? "URGENTĂ" : "ONCOLOGICĂ"} · ${r.reason}`);
      if (r.barrier) ev("bariera", addDays(issued, Math.min(r.ago, 6)), "Asistent(ă)", `Barieră notată: ${r.barrier}`, r.barrierNote);
      if (sched) ev("programata", addDays(issued, Math.min(2, r.ago)), "PIAS", `Programat la ${r.place}`, `${sched.toLocaleDateString("ro-RO")} ora 10:30`);
      if (perf) ev("efectuata", perf, "PIAS", "Serviciu efectuat", "Biletul a ieșit din circuit în PIAS");
      if (letter) ev("scrisoare_primita", letter, "Conector HL7", "Scrisoare medicală primită și validată", "Circuit închis");
      if (r.state === "expirata") ev("expirata", expires, "Sistem", "Bilet expirat fără programare", "Valabilitate 30 de zile depășită");
      if (r.state === "blocata") ev("nota", addDays(issued, 3), "Asistent(ă)", "Trimitere blocată", r.blocked);

      const last = [issued, sched && addDays(issued, 2), perf, letter, r.state === "expirata" ? expires : null]
        .filter((d): d is Date => !!d).sort((a, b) => a.getTime() - b.getTime()).pop()!;

      refRows.push({
        id, patientId: patient.id, specialty: r.specialty, priority: r.priority, reason: r.reason,
        issuedAt: iso(issued), expiresAt: iso(expires), status: r.state,
        scheduledAt: sched ? iso(sched) : null, scheduledPlace: r.place ?? null,
        performedAt: perf ? iso(perf) : null, letterReceivedAt: letter ? iso(letter) : null,
        barrier: r.barrier ?? null, barrierNote: r.barrierNote ?? null,
        blockedReason: r.blocked ?? null, escalated: false, updatedAt: iso(last),
      });
      allEvents.push(...evs);
    });
    await tx.insert(schema.referrals).values(refRows);
    await tx.insert(schema.events).values(allEvents);

    // Locuri disponibile la specialiști (simulate)
    const slots: (typeof schema.slots.$inferInsert)[] = [];
    const days = [4, 9, 16, 25, 40];
    for (const spec of SPECIALTIES) {
      const doctors = SLOT_DOCTORS[spec];
      const offsets = spec === "Gastroenterologie" ? [19, 22, 27, 41, 64, 105] : days;
      offsets.forEach((off, k) => {
        const hour = 9 + ((k * 2 + spec.length) % 5);
        const d = atHour(base, off, hour, k % 2 ? 30 : 0);
        slots.push({
          id: `s-${spec.slice(0, 3).toLowerCase()}-${off}`, specialty: spec,
          place: spec === "Oncologie" ? SLOT_PLACES[3] : SLOT_PLACES[(k + spec.length) % 3],
          doctor: doctors[k % doctors.length], startsAt: iso(d),
        });
      });
    }
    // Scenariul Elena: gastroenterologia are primul loc liber peste 5 zile după ziua +14 (= ziua +19)
    const gastro19 = slots.find((s) => s.id === "s-gas-19")!;
    gastro19.place = "Ambulatoriul Clinic Central";
    gastro19.doctor = "Dr. Radu Păun";
    gastro19.startsAt = iso(atHour(base, 19, 10, 30));
    await tx.insert(schema.slots).values(slots);

    await tx.insert(schema.appState).values([
      { key: "clock_offset_days", value: "0" },
      { key: "demo_base", value: iso(base) },
    ]);
  });
}

export type ResetResult = { ms: number; fhir: "ok" | "indisponibil" | string; patients: number; referrals: number };

export async function resetDemo(): Promise<ResetResult> {
  const t0 = Date.now();
  await ready;
  try { await restoreTamper(); } catch { /* fără jurnal încă */ }
  stopAllSimulations(); // un reset în timpul unui apel simulat nu trebuie să lase timere orfane
  await seedDatabase(new Date());
  await runAlertTick({ silent: true });
  let fhir: ResetResult["fhir"] = "indisponibil";
  if (await fhirAvailable()) {
    try {
      await fhirTransaction(await buildSeedEntries());
      fhir = "ok";
    } catch (e) {
      fhir = (e as Error).message.slice(0, 300);
    }
  }
  await audit({ actor: "Sistem", role: "sistem", action: "demo.reset", purpose: "Resetare date demo (sintetice)", data: "Toate datele sintetice; jurnalul de audit NU se șterge" });
  return { ms: Date.now() - t0, fhir, patients: PATIENTS.length, referrals: REFERRALS.length };
}
