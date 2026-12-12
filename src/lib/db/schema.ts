import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

/** Toate datele sunt SINTETICE. Datele calendaristice sunt stocate ca ISO în „timpul demo”. */

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  role: text("role", { enum: ["medic", "asistent"] }).notNull(),
});

export const patients = pgTable("patients", {
  id: text("id").primaryKey(), // p-001 … (= id Patient în HAPI)
  lastName: text("last_name").notNull(),
  firstName: text("first_name").notNull(),
  cnp: text("cnp").notNull(), // SINTETIC, cifră de control invalidă intenționat
  sex: text("sex", { enum: ["F", "M"] }).notNull(),
  birthDate: text("birth_date").notNull(), // YYYY-MM-DD
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  /** lista de medicație din cabinet (JSON: {name, dose, schedule}[]) */
  medications: jsonb("medications").$type<MedicationEntry[]>().notNull(),
  conditions: jsonb("conditions").$type<string[]>().notNull(),
});

export type MedicationEntry = { name: string; dose: string; schedule: string };

export const referrals = pgTable(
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
    escalated: boolean("escalated").notNull().default(false),
    blockedReason: text("blocked_reason"),
    /** momentul ultimei mutări de stare (ordonare / animație) */
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("referrals_patient_idx").on(t.patientId), index("referrals_status_idx").on(t.status)],
);

export const events = pgTable(
  "events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    referralId: text("referral_id").references(() => referrals.id),
    patientId: text("patient_id").notNull().references(() => patients.id),
    type: text("type").notNull(), // emisa | alerta | apel_initiat | apel_incheiat | bariera | locuri_cautate | programata | escaladata | mesaj_hl7 | efectuata | scrisoare_primita | validata | expirata | sms | nota
    at: text("at").notNull(), // timp demo
    actor: text("actor").notNull(), // „Sistem”, „Agent AI”, nume utilizator, „PIAS”…
    title: text("title").notNull(),
    detail: text("detail"),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
  },
  (t) => [index("events_referral_idx").on(t.referralId), index("events_patient_idx").on(t.patientId)],
);

export const slots = pgTable(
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

export const calls = pgTable("calls", {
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
  transcript: jsonb("transcript").$type<TranscriptLine[]>(),
  summary: text("summary"),
  outcome: text("outcome"),
});

export type TranscriptLine = { role: "agent" | "pacient"; text: string; at?: string };

export const hl7Messages = pgTable("hl7_messages", {
  id: text("id").primaryKey(),
  referralId: text("referral_id").references(() => referrals.id),
  messageType: text("message_type").notNull(), // ADT^A03 | MDM^T02 | ORU^R01
  raw: text("raw").notNull(),
  receivedAt: text("received_at").notNull(),
  valid: boolean("valid").notNull(),
  errors: jsonb("errors").$type<string[]>(),
  fhirBundle: jsonb("fhir_bundle").$type<Record<string, unknown>>(),
  links: jsonb("links").$type<Record<string, unknown>[]>(),
  summary: jsonb("summary").$type<Record<string, unknown>>(),
  status: text("status", { enum: ["in_asteptare", "validat", "respins"] }).notNull(),
  validatedBy: text("validated_by"),
  validatedAt: text("validated_at"),
});

/** Jurnal de audit append-only, înlănțuit prin hash (faza 5). */
export const auditLog = pgTable("audit_log", {
  seq: integer("seq").primaryKey(),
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

export const appState = pgTable("app_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull().default(sql`now()::text`),
});

/** Evenimente live (înlocuiesc bus-ul din memorie): scrise de orice instanță, citite de fluxul SSE al oricărei instanțe. */
export const liveEvents = pgTable("live_events", {
  seq: integer("seq").primaryKey().generatedAlwaysAsIdentity(),
  at: text("at").notNull(),
  kind: text("kind").notNull(),
  referralId: text("referral_id"),
  patientId: text("patient_id"),
  data: jsonb("data").$type<Record<string, unknown>>(),
});

/** Server FHIR R4 integrat (subset): resursele FHIR ca JSON, cheie (tip, id). Folosit pe Vercel, unde nu rulează HAPI. */
export const fhirResources = pgTable("fhir_resources", {
  resourceType: text("resource_type").notNull(),
  id: text("id").notNull(),
  resource: jsonb("resource").$type<Record<string, unknown>>().notNull(),
  updatedAt: text("updated_at").notNull(),
}, (t) => [primaryKey({ columns: [t.resourceType, t.id] })]);
