/**
 * Importă în ElevenLabs un număr de la un furnizor SIP (Telnyx, Plivo, Vonage…) și îl atribuie agentului.
 * Necesită în .env: ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID, SIP_PHONE_NUMBER (+E.164), SIP_ADDRESS (ex. sip.telnyx.com),
 * SIP_USERNAME, SIP_PASSWORD. Rulează: pnpm elevenlabs:import-sip — apoi pune ID-ul afișat în .env.
 */
import "dotenv/config";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

async function main() {
  const { ELEVENLABS_AGENT_ID, SIP_PHONE_NUMBER, SIP_ADDRESS, SIP_USERNAME, SIP_PASSWORD } = process.env;
  if (!process.env.ELEVENLABS_API_KEY || !ELEVENLABS_AGENT_ID || !SIP_PHONE_NUMBER || !SIP_ADDRESS || !SIP_USERNAME || !SIP_PASSWORD) {
    console.error("Completează în .env: ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID, SIP_PHONE_NUMBER, SIP_ADDRESS, SIP_USERNAME, SIP_PASSWORD");
    process.exit(1);
  }
  const client = new ElevenLabsClient();
  const res = await client.conversationalAi.phoneNumbers.create({
    provider: "sip_trunk",
    phoneNumber: SIP_PHONE_NUMBER,
    label: "CINC — apel pacient",
    supportsInbound: false,
    supportsOutbound: true,
    agentId: ELEVENLABS_AGENT_ID,
    outboundTrunkConfig: { address: SIP_ADDRESS, transport: "tls", mediaEncryption: "allowed", credentials: { username: SIP_USERNAME, password: SIP_PASSWORD } },
  } as never);
  const id = (res as { phoneNumberId?: string }).phoneNumberId;
  console.log(`✔ Număr importat: ${id}\n  Pune în .env:\n  ELEVENLABS_PHONE_PROVIDER=sip_trunk\n  ELEVENLABS_AGENT_PHONE_NUMBER_ID=${id}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
