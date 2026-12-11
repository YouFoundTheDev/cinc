/**
 * Creează în contul ElevenLabs cele 4 server tools + agentul „CINC” (română, fără sfaturi medicale).
 * Rulează: pnpm elevenlabs:setup   (necesită ELEVENLABS_API_KEY, PUBLIC_BASE_URL, TOOLS_SHARED_SECRET în .env)
 * Apoi pune ELEVENLABS_AGENT_ID în .env. Numărul Twilio și webhook-ul post-apel se configurează în dashboard (vezi README).
 */
import "dotenv/config";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { FIRST_MESSAGE, SYSTEM_PROMPT, TOOL_DEFS } from "../src/lib/voice/agent-config";

async function main() {
  const { ELEVENLABS_API_KEY, PUBLIC_BASE_URL, TOOLS_SHARED_SECRET } = process.env;
  if (!ELEVENLABS_API_KEY || !PUBLIC_BASE_URL || !TOOLS_SHARED_SECRET) {
    console.error("Lipsesc ELEVENLABS_API_KEY / PUBLIC_BASE_URL / TOOLS_SHARED_SECRET în .env. Până atunci aplicația folosește apelul simulat.");
    process.exit(1);
  }
  const client = new ElevenLabsClient({ apiKey: ELEVENLABS_API_KEY });
  const base = PUBLIC_BASE_URL.replace(/\/$/, "");

  const toolIds: string[] = [];
  for (const t of TOOL_DEFS) {
    const properties: Record<string, unknown> = {
      referral_id: { type: "string", dynamicVariable: "referral_id" },
      conversation_id: { type: "string", dynamicVariable: "system__conversation_id" },
    };
    const required = ["referral_id", "conversation_id"];
    for (const [k, v] of Object.entries(t.params)) {
      properties[k] = { type: "string", description: v.description, ...("enum" in v && v.enum ? { enum: [...v.enum] } : {}) };
      required.push(k);
    }
    const res = await client.conversationalAi.tools.create({
      toolConfig: {
        type: "webhook",
        name: t.name,
        description: t.description,
        responseTimeoutSecs: 15,
        apiSchema: {
          url: `${base}/api/tools/${t.name}`,
          method: "POST",
          requestHeaders: { "x-cinc-secret": TOOLS_SHARED_SECRET },
          requestBodySchema: { type: "object", required, properties } as never,
        },
      },
    });
    toolIds.push(res.id);
    console.log(`✔ tool ${t.name} → ${res.id}`);
  }

  const agent = await client.conversationalAi.agents.create({
    name: "CINC — asistent logistică trimiteri",
    conversationConfig: {
      agent: {
        firstMessage: FIRST_MESSAGE,
        language: "ro",
        prompt: {
          prompt: SYSTEM_PROMPT,
          llm: "gemini-3.5-flash",
          temperature: 0.3,
          toolIds,
          builtInTools: { endCall: { name: "end_call", params: { systemToolType: "end_call" } } },
        },
      },
      tts: { voiceId: process.env.ELEVENLABS_VOICE_ID ?? "EXAVITQu4vr4xnSDxMaL", modelId: "eleven_flash_v2_5" },
      turn: { turnEagerness: "patient" },
    },
  });
  console.log(`\n✔ Agent creat: ${agent.agentId}\n  Pune în .env:  ELEVENLABS_AGENT_ID=${agent.agentId}`);
  console.log(`  Vorbește cu el: https://elevenlabs.io/app/talk-to?agent_id=${agent.agentId}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
