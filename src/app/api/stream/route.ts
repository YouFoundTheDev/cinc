import { asc, desc, gt } from "drizzle-orm";
import { db, ready, schema } from "@/lib/db";
import type { LiveEvent } from "@/lib/events/bus";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300; // Vercel: fluxul se reînchide la ~280 s, EventSource se reconectează singur (și reîncarcă datele)

const POLL_MS = 800;
const MAX_MS = 280_000;

/** SSE care „urmărește” tabela live_events: funcționează identic indiferent pe ce instanță a scris evenimentul. */
export async function GET(req: Request) {
  const enc = new TextEncoder();
  let cleanup = () => {};
  await ready;
  const [last] = await db.select({ seq: schema.liveEvents.seq }).from(schema.liveEvents).orderBy(desc(schema.liveEvents.seq)).limit(1);
  let cursor = last?.seq ?? 0;
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (chunk: string) => { try { controller.enqueue(enc.encode(chunk)); } catch { cleanup(); } };
      send(`retry: 1500\nevent: hello\ndata: {"ok":true}\n\n`);
      let busy = false;
      const poll = async () => {
        if (busy || closed) return;
        busy = true;
        try {
          const rows = await db.select().from(schema.liveEvents).where(gt(schema.liveEvents.seq, cursor)).orderBy(asc(schema.liveEvents.seq)).limit(200);
          for (const r of rows) {
            cursor = r.seq;
            const ev: LiveEvent = { kind: r.kind, referralId: r.referralId ?? undefined, patientId: r.patientId ?? undefined, data: r.data ?? undefined, at: r.at };
            send(`event: change\ndata: ${JSON.stringify(ev)}\n\n`);
          }
        } catch { /* reîncercăm la următorul ciclu */ }
        busy = false;
      };
      const timer = setInterval(poll, POLL_MS);
      const beat = setInterval(() => send(`: bataie\n\n`), 15000);
      const stop = setTimeout(() => cleanup(), MAX_MS);
      cleanup = () => { closed = true; clearInterval(timer); clearInterval(beat); clearTimeout(stop); try { controller.close(); } catch {} };
      req.signal.addEventListener("abort", cleanup);
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" },
  });
}
