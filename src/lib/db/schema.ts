import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Toate datele sunt SINTETICE. Datele calendaristice sunt stocate ca ISO în „timpul demo”. */

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  role: text("role", { enum: ["medic", "asistent"] }).notNull(),
});

export const patients = sqliteTable("patients", {
  id: text("id").primaryKey(), // p-001 … (= id Patient în HAPI)
  lastName: text("last_name").notNull(),
  firstName: text("first_name").notNull(),
  cnp: text("cnp").notNull(), // SINTETIC, cifră de control invalidă intenționat
  sex: text("sex", { enum: ["F", "M"] }).notNull(),
  birthDate: text("birth_date").notNull(), // YYYY-MM-DD
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  /** lista de medicație din cabinet (JSON: {name, dose, schedule}[]) */
  medications: text("medications", { mode: "json" }).$type<MedicationEntry[]>().notNull(),
  conditions: text("conditions", { mode: "json" }).$type<string[]>().notNull(),
});

export type MedicationEntry = { name: string; dose: string; schedule: string };

export const referrals = sqliteTable(
  "referrals",
  {
    id: text("id").primaryKey(), // r-001 … (= id ServiceRequest: sr-001)
    patientId: text("patient_id").notNull().references(() => patients.id),
    specialty: text("specialty").notNull(),
    priority: text("priority", { enum: ["normala", "urgenta", "oncologica"] }).notNull(),
    reason: text("reason").notNull(),
    issuedAt: text("issued_at").notNull(),
    expiresAt: text("expires_at").notNull(), // issuedAt + 30 zile
    status: text("status", {
      enum: ["emisa", "programata", "efectuata", "scrisoare_primita", "expirata", "blocata"],
    }).notNull(),
    scheduledAt: text("scheduled_at"),
    scheduledPlace: text("scheduled_place"),
    performedAt: text("performed_at"),
    letterReceivedAt: text("letter_received_at"),
    barrier: text("barrier"), // listă de așteptare | transport | cost | nu a înțeles | alta
    barrierNote: text("barrier_note"),
    escalated: integer("escalated", { mode: "boolean" }).notNull().default(false),
    blockedReason: text("blocked_reason"),
    /** momentul ultimei mutări de stare (ordonare / animație) */
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("referrals_patient_idx").on(t.patientId), index("referrals_status_idx").on(t.status)],
);

export const events = sqliteTable(
  "events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    referralId: text("referral_id").references(() => referrals.id),
    patientId: text("patient_id").notNull().references(() => patients.id),
    type: text("type").notNull(), // emisa | alerta | apel_initiat | apel_incheiat | bariera | locuri_cautate | programata | escaladata | mesaj_hl7 | efectuata | scrisoare_primita | validata | expirata | sms | nota
    at: text("at").notNull(), // timp demo
    actor: text("actor").notNull(), // „Sistem”, „Agent AI”, nume utilizator, „PIAS”…
    title: text("title").notNull(),
    detail: text("detail"),
    payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>(),
  },
  (t) => [index("events_referral_idx").on(t.referralId), index("events_patient_idx").on(t.patientId)],
);

export const slots = sqliteTable(
  "slots",
  {
    id: text("id").primaryKey(),
    specialty: text("specialty").notNull(),
    place: text("place").notNull(),
    doctor: text("doctor").notNull(),
    startsAt: text("starts_at").notNull(),
    bookedByReferralId: text("booked_by_referral_id"),
  },
  (t) => [index("slots_specialty_idx").on(t.specialty, t.startsAt)],
);

export const calls = sqliteTable("calls", {
  id: text("id").primaryKey(),
  referralId: text("referral_id").notNull().references(() => referrals.id),
  patientId: text("patient_id").notNull().references(() => patients.id),
  mode: text("mode", { enum: ["telefon", "browser", "simulat"] }).notNull(),
  status: text("status", {
    enum: ["initiat", "in_curs", "incheiat", "fara_raspuns", "esuat"],
  }).notNull(),
  conversationId: text("conversation_id"),
  startedAt: text("started_at").notNull(),
  endedAt: text("ended_at"),
  transcript: text("transcript", { mode: "json" }).$type<TranscriptLine[]>(),
  summary: text("summary"),
  outcome: text("outcome"),
});

export type TranscriptLine = { role: "agent" | "pacient"; text: string; at?: string };

export const hl7Messages = sqliteTable("hl7_messages", {
  id: text("id").primaryKey(),
  referralId: text("referral_id").references(() => referrals.id),
  messageType: text("message_type").notNull(), // ADT^A03 | MDM^T02 | ORU^R01
  raw: text("raw").notNull(),
  receivedAt: text("received_at").notNull(),
  valid: integer("valid", { mode: "boolean" }).notNull(),
  errors: text("errors", { mode: "json" }).$type<string[]>(),
  fhirBundle: text("fhir_bundle", { mode: "json" }).$type<Record<string, unknown>>(),
  links: text("links", { mode: "json" }).$type<Record<string, unknown>[]>(),
  summary: text("summary", { mode: "json" }).$type<Record<string, unknown>>(),
  status: text("status", { enum: ["in_asteptare", "validat", "respins"] }).notNull(),
  validatedBy: text("validated_by"),
  validatedAt: text("validated_at"),
});

/** Jurnal de audit append-only, înlănțuit prin hash (faza 5). */
export const auditLog = sqliteTable("audit_log", {
  seq: integer("seq").primaryKey({ autoIncrement: true }),
  ts: text("ts").notNull(),
  actor: text("actor").notNull(),
  role: text("role").notNull(),
  action: text("action").notNull(),
  subject: text("subject"),
  purpose: text("purpose").notNull(),
  data: text("data"),
  prevHash: text("prev_hash").notNull(),
  hash: text("hash").notNull(),
});

export const appState = sqliteTable("app_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
