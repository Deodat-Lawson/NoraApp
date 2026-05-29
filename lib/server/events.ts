import "server-only";

// In-process pub/sub for change notifications. Good enough for the two-user
// scope of this app on a single Vercel region. If we ever scale beyond that,
// swap this out for Neon's LISTEN/NOTIFY or Upstash Redis without touching
// any consumer code.

export type ChangeEvent = {
  // Logical entity that changed — clients can use this to invalidate a slice.
  key: string;
  at: number;
};

type Subscriber = (e: ChangeEvent) => void;

const subscribers = new Set<Subscriber>();

export function publish(key: string) {
  const e: ChangeEvent = { key, at: Date.now() };
  for (const sub of subscribers) {
    try {
      sub(e);
    } catch {
      // Swallow — a failing subscriber must not poison the rest.
    }
  }
}

export function subscribe(sub: Subscriber): () => void {
  subscribers.add(sub);
  return () => {
    subscribers.delete(sub);
  };
}
