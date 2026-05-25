"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { config } from "@/lib/config";
import {
  addNote,
  addReason,
  authorName,
  deleteNote,
  isSealed,
  reasonOfTheDay,
  useAuthor,
  useNotes,
  useReasons,
  type Note,
} from "@/lib/store";

export function Whispers() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return (
      <main className="min-h-screen sky-canvas flex items-center justify-center">
        <p className="font-hand text-cream/70 text-xl">whispers...</p>
      </main>
    );
  }
  return (
    <main className="relative min-h-screen w-full pt-24 pb-24 px-4 sm:px-6">
      {/* Backdrop — a deep indigo with a soft horizon glow at the top. */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "linear-gradient(to bottom, #0a0820 0%, #1B1438 50%, #3A2E6E 100%)",
        }}
      />

      <div className="mx-auto max-w-3xl">
        <header className="text-center mb-8 sm:mb-12 animate-fade-in">
          <div className="flex items-center justify-center gap-3 text-gold/90 text-sm mb-3">
            <span>✶</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-cream">Whispers</h1>
          <p className="mt-3 font-serif italic text-cream/70 max-w-md mx-auto text-sm sm:text-base">
            small notes too sweet to lose. seal one for a moment in the future,
            or whisper it now.
          </p>
        </header>

        <Composer />

        <NoteList />

        <ReasonsJar />
      </div>
    </main>
  );
}

function Composer() {
  const [author] = useAuthor();
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<"note" | "letter">("note");
  const [unsealDate, setUnsealDate] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    const unsealAt = unsealDate ? new Date(unsealDate + "T09:00:00").getTime() : null;
    addNote({ author, body: body.trim(), kind, unsealAt });
    setBody("");
    setUnsealDate("");
  };

  return (
    <form onSubmit={submit} className="card-surface p-5 md:p-6 mb-12">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs uppercase tracking-[0.3em] text-lavender/80">
          from {authorName(author).toLowerCase()}, to {authorName(author === "you" ? "her" : "you").toLowerCase()}
        </div>
        <div className="flex gap-1 text-xs">
          {(["note", "letter"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`px-2.5 py-1 rounded-full transition ${
                kind === k
                  ? "bg-rose/20 text-cream"
                  : "text-cream/60 hover:text-cream"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={
          kind === "letter"
            ? "dear you,\n\n..."
            : "a small thing on my mind right now —"
        }
        rows={kind === "letter" ? 8 : 3}
        className={`w-full resize-none bg-transparent text-cream placeholder:text-cream/30 outline-none ${
          kind === "letter"
            ? "font-hand text-2xl leading-relaxed"
            : "font-sans text-base"
        }`}
      />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-cream/70">
          <span>seal until</span>
          <input
            type="date"
            value={unsealDate}
            onChange={(e) => setUnsealDate(e.target.value)}
            className="bg-midnight/60 border border-lavender/20 rounded-md px-2 py-1 text-cream/90 text-xs"
          />
          {unsealDate && (
            <button
              type="button"
              onClick={() => setUnsealDate("")}
              className="text-cream/40 hover:text-rose text-xs"
            >
              clear
            </button>
          )}
        </label>

        <div className="ml-auto">
          <button
            type="submit"
            disabled={!body.trim()}
            className="rounded-full px-5 py-2 text-sm font-medium text-midnight disabled:opacity-40 transition hover:scale-[1.02]"
            style={{
              background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
            }}
          >
            {unsealDate ? "seal it" : "send it"}
          </button>
        </div>
      </div>
    </form>
  );
}

function NoteList() {
  const notes = useNotes();
  const now = useNow();

  if (notes.length === 0) {
    return (
      <div className="text-center py-12 text-cream/50 font-serif italic">
        no whispers yet — the first one is always the hardest.
      </div>
    );
  }

  const sealed = notes.filter((n) => isSealed(n, now));
  const open = notes.filter((n) => !isSealed(n, now));

  return (
    <div className="space-y-10">
      {open.length > 0 && (
        <section>
          <SectionLabel>open whispers</SectionLabel>
          <div className="space-y-3 mt-3">
            {open.map((n) => (
              <NoteCard key={n.id} note={n} now={now} />
            ))}
          </div>
        </section>
      )}

      {sealed.length > 0 && (
        <section>
          <SectionLabel>sealed for later</SectionLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mt-3">
            {sealed.map((n) => (
              <SealedEnvelope key={n.id} note={n} now={now} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function NoteCard({ note, now }: { note: Note; now: Date }) {
  return (
    <article className="card-surface p-5 group relative animate-fade-in">
      <header className="flex items-center justify-between mb-2 text-xs uppercase tracking-[0.25em] text-lavender/70">
        <span>from {authorName(note.author).toLowerCase()}</span>
        <span>{formatRelative(note.createdAt, now)}</span>
      </header>
      <p
        className={
          note.kind === "letter"
            ? "font-hand text-2xl text-cream leading-relaxed whitespace-pre-wrap"
            : "font-sans text-cream/95 whitespace-pre-wrap"
        }
      >
        {note.body}
      </p>
      <button
        onClick={() => {
          if (confirm("remove this whisper?")) deleteNote(note.id);
        }}
        className="absolute top-3 right-3 opacity-0 group-hover:opacity-60 hover:!opacity-100 transition text-xs text-cream/60"
        aria-label="remove note"
      >
        ✕
      </button>
    </article>
  );
}

function SealedEnvelope({ note, now }: { note: Note; now: Date }) {
  const unsealDate = note.unsealAt!;
  const daysLeft = Math.ceil((unsealDate - now.getTime()) / 86_400_000);
  return (
    <div className="relative card-surface p-4 text-center flex flex-col items-center gap-2 animate-fade-in">
      <div
        className="text-3xl"
        style={{
          color: "#F2C75C",
          filter: "drop-shadow(0 0 10px rgba(242,199,92,0.6))",
        }}
      >
        ✉
      </div>
      <div className="text-xs uppercase tracking-[0.25em] text-lavender/80">
        from {authorName(note.author).toLowerCase()}
      </div>
      <div className="font-serif text-cream/95 text-sm">
        opens in {daysLeft === 1 ? "1 day" : `${daysLeft} days`}
      </div>
      <div className="text-xs text-cream/50">
        {new Date(unsealDate).toLocaleDateString(undefined, {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </div>
    </div>
  );
}

function ReasonsJar() {
  const [author] = useAuthor();
  const reasons = useReasons();
  const [body, setBody] = useState("");
  const now = useNow();
  const today = useMemo(() => reasonOfTheDay(reasons, now), [reasons, now]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    addReason({ author, body: body.trim() });
    setBody("");
  };

  return (
    <section className="mt-16">
      <SectionLabel>reasons I love you</SectionLabel>

      {today && (
        <div className="mt-4 text-center">
          <div className="font-hand text-3xl md:text-4xl text-rose leading-snug px-6">
            "{today.body}"
          </div>
          <div className="mt-2 text-xs uppercase tracking-[0.3em] text-lavender/70">
            — {authorName(today.author).toLowerCase()}, today's reason
          </div>
        </div>
      )}

      <form onSubmit={submit} className="mt-6 card-surface p-4 flex gap-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="add another reason..."
          className="flex-1 bg-transparent text-cream placeholder:text-cream/30 outline-none font-sans"
        />
        <button
          type="submit"
          disabled={!body.trim()}
          className="rounded-full px-4 py-1.5 text-sm font-medium text-midnight disabled:opacity-40"
          style={{ background: "#F4A7B9" }}
        >
          add
        </button>
      </form>

      {reasons.length > 1 && (
        <details className="mt-4 text-cream/70 text-sm">
          <summary className="cursor-pointer text-xs uppercase tracking-[0.3em] text-lavender/80">
            all {reasons.length} reasons
          </summary>
          <ul className="mt-3 space-y-2 pl-1">
            {reasons.map((r) => (
              <li key={r.id} className="font-serif italic text-cream/85">
                — {r.body}{" "}
                <span className="text-xs not-italic text-cream/40">
                  ({authorName(r.author).toLowerCase()})
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-dusk/60" />
      <span className="text-xs uppercase tracking-[0.4em] text-lavender/80">
        {children}
      </span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-dusk/60" />
    </div>
  );
}

function useNow() {
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

function formatRelative(ts: number, now: Date): string {
  const diff = now.getTime() - ts;
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "moments ago";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

// Re-export config in case the page wants it.
export { config };
