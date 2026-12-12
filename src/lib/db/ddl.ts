/** DDL Postgres (idempotent). Rulat automat pe PGlite (local/teste); pe Supabase se aplică o dată cu `pnpm db:setup`. */
export const DDL = `
CREATE TABLE IF NOT EXISTS users (id text PRIMARY KEY, username text NOT NULL UNIQUE, display_name text NOT NULL, role text NOT NULL);
CREATE TABLE IF NOT EXISTS patients (
  id text PRIMARY KEY, last_name text NOT NULL, first_name text NOT NULL, cnp text NOT NULL, sex text NOT NULL,
  birth_date text NOT NULL, phone text NOT NULL, city text NOT NULL, medications jsonb NOT NULL, conditions jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS referrals (
  id text PRIMARY KEY, patient_id text NOT NULL REFERENCES patients(id), specialty text NOT NULL, priority text NOT NULL,
  reason text NOT NULL, issued_at text NOT NULL, expires_at text NOT NULL, status text NOT NULL, scheduled_at text,
  scheduled_place text, performed_at text, letter_received_at text, barrier text, barrier_note text,
  escalated boolean NOT NULL DEFAULT false, blocked_reason text, updated_at text NOT NULL);
CREATE INDEX IF NOT EXISTS referrals_patient_idx ON referrals(patient_id);
CREATE INDEX IF NOT EXISTS referrals_status_idx ON referrals(status);
CREATE TABLE IF NOT EXISTS events (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, referral_id text REFERENCES referrals(id),
  patient_id text NOT NULL REFERENCES patients(id), type text NOT NULL, at text NOT NULL, actor text NOT NULL,
  title text NOT NULL, detail text, payload jsonb);
CREATE INDEX IF NOT EXISTS events_referral_idx ON events(referral_id);
CREATE INDEX IF NOT EXISTS events_patient_idx ON events(patient_id);
CREATE TABLE IF NOT EXISTS slots (
  id text PRIMARY KEY, specialty text NOT NULL, place text NOT NULL, doctor text NOT NULL, starts_at text NOT NULL,
  booked_by_referral_id text);
CREATE INDEX IF NOT EXISTS slots_specialty_idx ON slots(specialty, starts_at);
CREATE TABLE IF NOT EXISTS calls (
  id text PRIMARY KEY, referral_id text NOT NULL REFERENCES referrals(id), patient_id text NOT NULL REFERENCES patients(id),
  mode text NOT NULL, status text NOT NULL, conversation_id text, started_at text NOT NULL, ended_at text,
  transcript jsonb, summary text, outcome text);
CREATE TABLE IF NOT EXISTS hl7_messages (
  id text PRIMARY KEY, referral_id text REFERENCES referrals(id), message_type text NOT NULL, raw text NOT NULL,
  received_at text NOT NULL, valid boolean NOT NULL, errors jsonb, fhir_bundle jsonb, links jsonb, summary jsonb,
  status text NOT NULL, validated_by text, validated_at text);
CREATE TABLE IF NOT EXISTS audit_log (
  seq integer PRIMARY KEY, ts text NOT NULL, actor text NOT NULL, role text NOT NULL, action text NOT NULL,
  subject text, purpose text NOT NULL, data text, prev_hash text NOT NULL, hash text NOT NULL);
CREATE TABLE IF NOT EXISTS app_state (key text PRIMARY KEY, value text NOT NULL, updated_at text NOT NULL DEFAULT now()::text);
CREATE TABLE IF NOT EXISTS live_events (
  seq integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at text NOT NULL, kind text NOT NULL, referral_id text,
  patient_id text, data jsonb);
CREATE TABLE IF NOT EXISTS fhir_resources (
  resource_type text NOT NULL, id text NOT NULL, resource jsonb NOT NULL, updated_at text NOT NULL, PRIMARY KEY (resource_type, id));
CREATE OR REPLACE FUNCTION audit_log_block() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN
  IF TG_OP = 'UPDATE' THEN RAISE EXCEPTION 'Jurnalul de audit este append-only: modificarea este interzisă'; END IF;
  RAISE EXCEPTION 'Jurnalul de audit este append-only: ștergerea este interzisă';
END $f$;
DROP TRIGGER IF EXISTS audit_log_no_update ON audit_log;
CREATE TRIGGER audit_log_no_update BEFORE UPDATE ON audit_log FOR EACH ROW EXECUTE FUNCTION audit_log_block();
DROP TRIGGER IF EXISTS audit_log_no_delete ON audit_log;
CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION audit_log_block();
`;
