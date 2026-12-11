import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

/** Chei prezente? Altfel folosim apelul simulat (mock) și nu blocăm demo-ul. */
export function elevenLabsConfigured() {
  return !!(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_AGENT_ID);
}
export function phoneConfigured() {
  return elevenLabsConfigured() && !!process.env.ELEVENLABS_AGENT_PHONE_NUMBER_ID;
}

let client: ElevenLabsClient | null = null;
export function getClient() {
  return (client ??= new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY }));
}

/**
 * Apel outbound real cu variabile dinamice. Furnizorul de telefonie se alege din
 * ELEVENLABS_PHONE_PROVIDER: `twilio` (implicit) sau `sip_trunk` (Telnyx, Plivo, Vonage etc.).
 */
export async function placeOutboundCall(toNumber: string, dynamicVariables: Record<string, string>) {
  const base = {
    agentId: process.env.ELEVENLABS_AGENT_ID!,
    agentPhoneNumberId: process.env.ELEVENLABS_AGENT_PHONE_NUMBER_ID!,
    toNumber,
    conversationInitiationClientData: { dynamicVariables },
    telephonyCallConfig: { ringingTimeoutSecs: 40 },
  };
  if (process.env.ELEVENLABS_PHONE_PROVIDER === "sip_trunk") {
    const res = await getClient().conversationalAi.sipTrunk.outboundCall(base);
    if (!res.success) throw new Error(res.message || "Apelul outbound (SIP) a fost refuzat");
    return { conversationId: res.conversationId ?? null, callSid: res.sipCallId ?? null };
  }
  const res = await getClient().conversationalAi.twilio.outboundCall(base);
  if (!res.success) throw new Error(res.message || "Apelul outbound a fost refuzat");
  return { conversationId: res.conversationId ?? null, callSid: res.callSid ?? null };
}

/** URL semnat pentru fallback-ul în browser (microfonul laptopului). */
export async function getBrowserSignedUrl() {
  const r = await getClient().conversationalAi.conversations.getSignedUrl({ agentId: process.env.ELEVENLABS_AGENT_ID! });
  return r.signedUrl;
}

export type RemoteConversation = {
  status: "initiated" | "in-progress" | "processing" | "done" | "failed";
  transcript: { role: "agent" | "pacient"; text: string; at?: string }[];
  summary?: string;
  success?: string;
  durationSecs?: number;
};

/** Citește starea conversației (folosit pentru transcript „aproape live” și la final). */
export async function fetchConversation(conversationId: string): Promise<RemoteConversation> {
  const c = await getClient().conversationalAi.conversations.get(conversationId);
  return {
    status: c.status,
    transcript: (c.transcript ?? [])
      .filter((t) => t.message && t.message.trim())
      .map((t) => ({ role: t.role === "agent" ? ("agent" as const) : ("pacient" as const), text: t.message!, at: String(t.timeInCallSecs) })),
    summary: c.analysis?.transcriptSummary ?? undefined,
    success: c.analysis?.callSuccessful ?? undefined,
    durationSecs: c.metadata?.callDurationSecs,
  };
}
