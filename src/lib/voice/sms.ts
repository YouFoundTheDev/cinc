import { fmtDate } from "../format";
import { addEvent } from "../referrals/service";
import { CABINET } from "../seed/data";
import { getCallContext, realContactAllowed } from "./context";

export function smsText(ctx: NonNullable<ReturnType<typeof getCallContext>>) {
  const { referral: r } = ctx;
  return `${CABINET.name}: aveți o trimitere la ${r.specialty.toLowerCase()} valabilă până la ${fmtDate(r.expiresAt)}. Vă rugăm să sunați la cabinet pentru ajutor cu programarea. Mesaj automat.`;
}

/** SMS prin API-ul Twilio (fără SDK). Fără chei → simulat, marcat clar în timeline. */
export async function sendPatientSms(referralId: string, reason: string) {
  const ctx = getCallContext(referralId);
  if (!ctx) return { ok: false, simulated: true };
  const body = smsText(ctx);
  const sid = process.env.TWILIO_ACCOUNT_SID, from = process.env.TWILIO_SMS_FROM;
  // autentificare: Account SID + Auth Token, sau cheie API (SK…) + secret
  const authUser = process.env.TWILIO_API_KEY_SID || sid, token = process.env.TWILIO_API_KEY_SECRET || process.env.TWILIO_AUTH_TOKEN;
  let simulated = true, ok = true, error: string | undefined;
  const allowed = realContactAllowed(ctx.patient.phone);
  if (sid && token && from && allowed) {
    simulated = false;
    try {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: { Authorization: `Basic ${Buffer.from(`${authUser}:${token}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: ctx.patient.phone, From: from, Body: body }),
      });
      ok = res.ok;
      if (!res.ok) error = `Twilio ${res.status}`;
    } catch (e) { ok = false; error = (e as Error).message; }
  }
  addEvent({
    referralId, patientId: ctx.patient.id, type: "sms", actor: "Sistem",
    title: ok ? `SMS ${simulated ? "(simulat) " : ""}trimis pacientului` : "SMS netrimis",
    detail: ok ? `${reason} — „${body}”` : error ?? "Eroare necunoscută",
  });
  return { ok, simulated, error };
}
