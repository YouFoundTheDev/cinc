import { subscribe } from "@/lib/events/bus";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300; // Vercel: fluxul se reînchide, EventSource se reconectează singur

export async function GET(req: Request) {
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try { controller.enqueue(enc.encode(chunk)); } catch { cleanup(); }
      };
      send(`retry: 1500\nevent: hello\ndata: {"ok":true}\n\n`);
      const unsub = subscribe((e) => send(`event: change\ndata: ${JSON.stringify(e)}\n\n`));
      const beat = setInterval(() => send(`: bataie\n\n`), 15000);
      cleanup = () => { clearInterval(beat); unsub(); try { controller.close(); } catch {} };
      req.signal.addEventListener("abort", cleanup);
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
