import { subscribe } from "@/lib/server/events";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server-Sent Events stream. Every connected client gets a tiny payload
// whenever any mutation route publishes a change. The client just calls
// SWR's mutate() on the affected key to refetch — no diff transport needed.

export async function GET() {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let keepAlive: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: string) => {
        try {
          controller.enqueue(encoder.encode(data));
        } catch {
          // Client disconnected — cleanup happens in cancel().
        }
      };
      // Initial event so the client knows the stream is live.
      send(`event: hello\ndata: ${Date.now()}\n\n`);

      unsubscribe = subscribe((e) => {
        send(`event: change\ndata: ${JSON.stringify(e)}\n\n`);
      });

      // Heartbeat — keeps proxies from closing an idle stream.
      keepAlive = setInterval(() => {
        send(`: ping\n\n`);
      }, 25_000);
    },
    cancel() {
      unsubscribe?.();
      if (keepAlive) clearInterval(keepAlive);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
    },
  });
}
