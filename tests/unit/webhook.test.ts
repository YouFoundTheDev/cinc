import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";

process.env.DATABASE_PATH = "./data/test-webhook.db";
process.env.ELEVENLABS_WEBHOOK_SECRET = "wsec_test";
const SECRET = "wsec_test";

function signed(body: object) {
  const raw = JSON.stringify(body);
  const t = Math.floor(Date.now() / 1000);
  const v0 = createHmac("sha256", SECRET).update(`${t}.${raw}`).digest("hex");
  return new Request("http://x/api/webhooks/elevenlabs", { method: "POST", body: raw, headers: { "elevenlabs-signature": `t=${t},v0=${v0}` } });
}

beforeEach(async () => {
  const { sqlite, db, schema } = await import("@/lib/db");
  const { migrateForTests } = await import("./helpers");
  migrateForTests(sqlite);
  const { seedDatabase } = await import("@/lib/seed");
  seedDatabase(new Date());
  db.insert(schema.calls).values({ id: "c-test", referralId: "r-001", patientId: "p-001", mode: "telefon", status: "in_curs", conversationId: "conv_123", startedAt: new Date().toISOString() }).run();
});

const payload = {
  type: "post_call_transcription",
  event_timestamp: Math.floor(Date.now() / 1000),
  data: {
    conversation_id: "conv_123", status: "done",
    transcript: [
      { role: "agent", message: "Bună ziua, doamna Ionescu! Sunt asistentul AI al cabinetului.", time_in_call_secs: 0 },
      { role: "user", message: "Bună ziua.", time_in_call_secs: 4 },
    ],
    analysis: { transcript_summary: "Pacienta a confirmat că va suna pentru programare.", call_successful: "success" },
  },
};

describe("webhook post-apel ElevenLabs", () => {
  it("cu semnătură validă: transcriptul și rezumatul intră în fișă", async () => {
    const { POST } = await import("@/app/api/webhooks/elevenlabs/route");
    const res = await POST(signed(payload));
    expect(res.status).toBe(200);
    const { getCall } = await import("@/lib/voice/calls");
    const c = getCall("c-test")!;
    expect(c.status).toBe("incheiat");
    expect(c.summary).toContain("programare");
    expect(c.transcript!.map((l) => l.role)).toEqual(["agent", "pacient"]);
    const { getPatientFile } = await import("@/lib/referrals/queries");
    expect(getPatientFile("p-001")!.referrals[0].events.some((e) => e.type === "apel_incheiat")).toBe(true);
  });

  it("semnătură invalidă → 401, nimic nu se modifică", async () => {
    const { POST } = await import("@/app/api/webhooks/elevenlabs/route");
    const bad = new Request("http://x", { method: "POST", body: JSON.stringify(payload), headers: { "elevenlabs-signature": "t=1,v0=abc" } });
    expect((await POST(bad)).status).toBe(401);
    const { getCall } = await import("@/lib/voice/calls");
    expect(getCall("c-test")!.status).toBe("in_curs");
  });

  it("fără apel răspuns (call_initiation_failure) → „nu a răspuns” + SMS (simulat)", async () => {
    const { POST } = await import("@/app/api/webhooks/elevenlabs/route");
    const res = await POST(signed({ type: "call_initiation_failure", event_timestamp: 1, data: { conversation_id: "conv_123" } }));
    expect(res.status).toBe(200);
    const { getCall } = await import("@/lib/voice/calls");
    expect(getCall("c-test")!.status).toBe("fara_raspuns");
    const { getPatientFile } = await import("@/lib/referrals/queries");
    expect(getPatientFile("p-001")!.referrals[0].events.some((e) => e.type === "sms")).toBe(true);
  });
});
