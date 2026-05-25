"use client";

// Cross-device sync transport. Currently uses BroadcastChannel for cross-tab
// communication on the same browser, so two tabs can simulate two players.
// Once Supabase is wired up, this is the only file that needs to change —
// every consumer talks to `useChannel(topic)` and stays unchanged.
//
// Supabase Realtime swap (notes for future me):
//   import { createClient } from "@supabase/supabase-js";
//   const supabase = createClient(URL, ANON_KEY);
//   const channel = supabase.channel(topic);
//   channel.on("broadcast", { event: "msg" }, ({ payload }) => handler(payload));
//   channel.subscribe();
//   channel.send({ type: "broadcast", event: "msg", payload: data });

import { useCallback, useEffect, useRef, useState } from "react";

const PREFIX = "uos:sync:";

export type ChannelMessage<T = unknown> = {
  // Unique per send, so we can dedupe in case of echo from storage events.
  id: string;
  // The actual payload — opaque to the transport.
  data: T;
  // ms epoch — clients can use this to ignore stale messages.
  at: number;
  // For diagnostics — who sent it (from localStorage author key).
  from: string;
};

export type ChannelHandle<T> = {
  // Send a message. Echo to other tabs immediately and (later) over the wire.
  send: (data: T) => void;
  // The last received message, or null. Useful for "what's the current state?"
  // even when arriving after the message was sent.
  latest: ChannelMessage<T> | null;
};

// A reactive hook that subscribes to a named channel. Re-renders whenever
// a new message arrives. Persists the latest message in sessionStorage so
// a refresh in either tab can recover the current state without a backend.
export function useChannel<T>(topic: string): ChannelHandle<T> {
  const [latest, setLatest] = useState<ChannelMessage<T> | null>(() => {
    if (typeof window === "undefined") return null;
    // Prefer localStorage — it's the cross-tab source of truth, written on
    // every send from any tab. sessionStorage is per-tab and can hold a
    // STALE snapshot from a previous visit, which would otherwise beat a
    // fresher cross-tab message when picking initial state. Fall back to
    // sessionStorage only if nothing's in localStorage yet.
    const raw =
      window.localStorage.getItem(PREFIX + topic) ??
      window.sessionStorage.getItem(PREFIX + topic);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as ChannelMessage<T>;
      // Mirror to sessionStorage so subsequent reads in this tab stay aligned.
      try {
        window.sessionStorage.setItem(PREFIX + topic, raw);
      } catch {}
      return parsed;
    } catch {
      return null;
    }
  });
  const seenIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Seed the seen set with whatever's already in latest, so a storage event
    // re-firing for the same message doesn't double-apply.
    if (latest?.id) seenIds.current.add(latest.id);

    const bc = "BroadcastChannel" in window ? new BroadcastChannel(PREFIX + topic) : null;

    const apply = (msg: ChannelMessage<T>) => {
      if (seenIds.current.has(msg.id)) return;
      seenIds.current.add(msg.id);
      setLatest(msg);
      try {
        // Cache to sessionStorage so a refresh in this tab can recover the
        // current state without a backend. localStorage was already written
        // by the sending tab — no need to echo it here.
        window.sessionStorage.setItem(PREFIX + topic, JSON.stringify(msg));
      } catch {}
    };

    if (bc) {
      bc.onmessage = (e: MessageEvent) => {
        apply(e.data as ChannelMessage<T>);
      };
    }

    // Storage event as a fallback (cross-tab without BroadcastChannel, or
    // if a tab missed the broadcast because it was opened later).
    const onStorage = (e: StorageEvent) => {
      if (e.key !== PREFIX + topic || !e.newValue) return;
      try {
        apply(JSON.parse(e.newValue) as ChannelMessage<T>);
      } catch {}
    };
    window.addEventListener("storage", onStorage);

    return () => {
      bc?.close();
      window.removeEventListener("storage", onStorage);
    };
    // We deliberately don't include `latest` — it'd re-subscribe on every
    // message. The seedSeen step above is best-effort for the initial id only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic]);

  const send = useCallback(
    (data: T) => {
      if (typeof window === "undefined") return;
      const author =
        (window.localStorage.getItem("uos:author") as string) || "unknown";
      const msg: ChannelMessage<T> = {
        id:
          (typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : Math.random().toString(36).slice(2) + Date.now().toString(36)),
        data,
        at: Date.now(),
        from: author,
      };
      seenIds.current.add(msg.id);
      setLatest(msg);
      try {
        // localStorage write so a refresh / other tab opening later can recover.
        window.localStorage.setItem(PREFIX + topic, JSON.stringify(msg));
        window.sessionStorage.setItem(PREFIX + topic, JSON.stringify(msg));
      } catch {}
      if ("BroadcastChannel" in window) {
        const bc = new BroadcastChannel(PREFIX + topic);
        bc.postMessage(msg);
        bc.close();
      }
    },
    [topic]
  );

  return { send, latest };
}

// Convenience for one-shot reads (eg. on first mount of a game) without a hook.
export function readLatest<T>(topic: string): ChannelMessage<T> | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(PREFIX + topic);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ChannelMessage<T>;
  } catch {
    return null;
  }
}
