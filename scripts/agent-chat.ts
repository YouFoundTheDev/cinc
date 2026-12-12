/**
 * Testează agentul real în mod text (fără telefon): trimite replici ale „pacientului” și afișează răspunsurile + uneltele apelate.
 * Folosit ca să verifici că agentul nu se pierde la întrebări. Rulează: pnpm tsx scripts/agent-chat.ts "replică1" "replică2" …
 */
import "dotenv/config";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { Conversation } from "@elevenlabs/client";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const lines = process.argv.slice(2);
  const client = new ElevenLabsClient();
  const { signedUrl } = await client.conversationalAi.conversations.getSignedUrl({ agentId: process.env.ELEVENLABS_AGENT_ID! });
  let lastAgentAt = Date.now();
  type Session = { sendUserMessage(t: string): void; endSession(): Promise<void> };
  const conv = await (Conversation.startSession({
    signedUrl, textOnly: true,
    dynamicVariables: { referral_id: process.env.TEST_REFERRAL ?? "r-001", nume_pacient: "Elena Ionescu", adresare: "doamna Ionescu", specialitate: "gastroenterologie", data_trimiterii: "11 dec. 2026", data_expirarii: "10 ian. 2027", nume_medic: "Dr. Mihaela Dumitrescu" },
    onMessage: (m: { source: string; message: string }) => { lastAgentAt = Date.now(); console.log(`${m.source === "user" ? "  PACIENT" : "AGENT"}: ${m.message}`); },
    onAgentToolRequest: (e: unknown) => { lastAgentAt = Date.now(); console.log("   🔧", JSON.stringify(e).slice(0, 200)); },
    onAgentToolResponse: (e: unknown) => { lastAgentAt = Date.now(); console.log("   ↳", JSON.stringify(e).slice(0, 260)); },
    onError: (m: string) => console.log("   ! eroare:", m),
  } as never) as unknown as Promise<Session>);
  const settle = async () => { await sleep(1500); while (Date.now() - lastAgentAt < Number(process.env.SETTLE_MS ?? 4500)) await sleep(500); };
  await settle();
  for (const l of lines) { conv.sendUserMessage(l); lastAgentAt = Date.now(); await settle(); }
  await conv.endSession();
  process.exit(0);
}
main().catch((e) => { console.error("ERR", (e as Error).message?.slice(0, 300) ?? e); process.exit(1); });
