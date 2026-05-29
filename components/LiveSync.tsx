"use client";

// Opens the SSE stream for live cross-device updates. Whenever any partner's
// browser POSTs a mutation, the server publishes a change event; this hook
// receives it and calls SWR's mutate('/api/state'), which triggers a refetch
// of the snapshot and re-renders every consumer.

import { useEffect } from "react";
import { revalidateSnapshot } from "@/lib/store";

export function LiveSync() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    let es: EventSource | null = null;
    let stopped = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (stopped) return;
      es = new EventSource("/api/events");
      es.addEventListener("change", () => {
        revalidateSnapshot();
      });
      es.onerror = () => {
        // EventSource auto-reconnects, but if the stream is durably broken
        // we still want a backstop. Close + retry after a short delay.
        es?.close();
        if (!stopped) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };
    };

    connect();

    return () => {
      stopped = true;
      es?.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, []);

  return null;
}
