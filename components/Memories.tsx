"use client";

import dynamic from "next/dynamic";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  addMemory,
  authorName,
  deleteMemory,
  memoriesOnThisDay,
  todayISO,
  updateMemory,
  useAuthor,
  useMemories,
  type Memory,
} from "@/lib/store";
import { readAndResize } from "@/lib/photo";

const MemoryConstellation = dynamic(
  () =>
    import("./three/MemoryConstellation").then((m) => m.MemoryConstellation),
  { ssr: false, loading: () => <div style={{ height: 520 }} /> }
);

type View = "timeline" | "constellation";

export function Memories() {
  const [mounted, setMounted] = useState(false);
  const [view, setView] = useState<View>("timeline");
  const [selected, setSelected] = useState<Memory | null>(null);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <main className="min-h-screen sky-canvas flex items-center justify-center">
        <p className="font-hand text-cream/70 text-xl">our constellation...</p>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen pt-24 pb-28 px-4 sm:px-6">
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "linear-gradient(to bottom, #0a0820 0%, #1B1438 60%, #3A2E6E 100%)",
        }}
      />

      <div className="mx-auto max-w-5xl">
        <header className="text-center mb-8 sm:mb-10 animate-fade-in">
          <div className="text-gold/90 text-sm mb-3">✦ ✶ ✦</div>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-cream">
            Our Constellation
          </h1>
          <p className="mt-3 font-serif italic text-cream/70 max-w-md mx-auto text-sm sm:text-base">
            every memory you save becomes a star. drift around your sky, or
            scroll the timeline below.
          </p>
        </header>

        <ViewToggle view={view} setView={setView} />

        <OnThisDay onOpen={setSelected} />

        {view === "constellation" ? (
          <ConstellationView onSelect={setSelected} />
        ) : (
          <TimelineView onOpen={setSelected} />
        )}

        <MemoryComposer />
      </div>

      {selected && (
        <MemoryDetailModal
          memory={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  );
}

function ViewToggle({
  view,
  setView,
}: {
  view: View;
  setView: (v: View) => void;
}) {
  return (
    <div className="flex justify-center mb-8">
      <div className="card-surface inline-flex p-1 text-sm">
        {(["timeline", "constellation"] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`px-4 py-1.5 rounded-full transition ${
              view === v
                ? "bg-rose/15 text-cream"
                : "text-cream/65 hover:text-cream"
            }`}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

function ConstellationView({ onSelect }: { onSelect: (m: Memory) => void }) {
  const memories = useMemories();
  return (
    <div className="mb-12">
      <MemoryConstellation memories={memories} onSelect={onSelect} height={540} />
    </div>
  );
}

function TimelineView({ onOpen }: { onOpen: (m: Memory) => void }) {
  const memories = useMemories();

  // Group memories by year for headings. Computed before the early-return so
  // hook order stays stable.
  const groups = useMemo(() => {
    const out = new Map<string, Memory[]>();
    for (const m of memories) {
      const year = m.date.slice(0, 4);
      if (!out.has(year)) out.set(year, []);
      out.get(year)!.push(m);
    }
    return Array.from(out.entries());
  }, [memories]);

  if (memories.length === 0) {
    return (
      <div className="text-center py-16 text-cream/55 font-serif italic">
        no stars yet — your first memory will be the first light.
      </div>
    );
  }

  return (
    <div className="mb-12 space-y-12">
      {groups.map(([year, items]) => (
        <section key={year}>
          <div className="flex items-center gap-4 mb-6">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-dusk/60" />
            <span className="font-serif text-2xl text-cream/90">{year}</span>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-dusk/60" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {items.map((m) => (
              <PolaroidCard key={m.id} memory={m} onOpen={onOpen} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function PolaroidCard({
  memory,
  onOpen,
}: {
  memory: Memory;
  onOpen: (m: Memory) => void;
}) {
  // Random-but-stable rotation so the wall of polaroids feels handmade.
  const rotation = useMemo(() => {
    let h = 0;
    for (let i = 0; i < memory.id.length; i++) h = (h * 31 + memory.id.charCodeAt(i)) | 0;
    return ((h % 9) - 4) * 0.5;
  }, [memory.id]);

  const date = new Date(memory.date + "T00:00:00").toLocaleDateString(
    undefined,
    { day: "numeric", month: "long", year: "numeric" }
  );

  return (
    <button
      onClick={() => onOpen(memory)}
      className="group block text-left animate-fade-in"
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      <div
        className="bg-cream rounded-sm p-3 pb-10 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.7)] hover:shadow-[0_20px_40px_-12px_rgba(244,167,185,0.4)] transition-shadow"
        style={{ color: "#1B1438" }}
      >
        {memory.photoDataUrl ? (
          <img
            src={memory.photoDataUrl}
            alt={memory.title}
            className="w-full aspect-[4/3] object-cover rounded-[2px]"
          />
        ) : (
          <div
            className="w-full aspect-[4/3] rounded-[2px] flex items-center justify-center"
            style={{
              background:
                memory.fromDream
                  ? "linear-gradient(135deg, #FFD3A5 0%, #F2C75C 100%)"
                  : "linear-gradient(135deg, #3A2E6E 0%, #6B5B95 100%)",
            }}
          >
            <span className="text-cream/85 text-3xl">
              {memory.fromDream ? "✦" : "✶"}
            </span>
          </div>
        )}
        <div className="mt-3 px-1">
          <div className="font-hand text-2xl leading-tight">
            {memory.title}
          </div>
          <div className="mt-1 text-xs uppercase tracking-[0.2em] opacity-70">
            {date} · {authorName(memory.author).toLowerCase()}
          </div>
        </div>
      </div>
    </button>
  );
}

function MemoryDetailModal({
  memory,
  onClose,
}: {
  memory: Memory;
  onClose: () => void;
}) {
  // ESC closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const date = new Date(memory.date + "T00:00:00").toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="absolute inset-0 bg-midnight/85 backdrop-blur-md"
        aria-hidden
      />
      <article
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto card-surface animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {memory.photoDataUrl && (
          <img
            src={memory.photoDataUrl}
            alt={memory.title}
            className="w-full max-h-[50vh] sm:max-h-[60vh] object-contain bg-midnight"
          />
        )}
        <div className="p-4 sm:p-6">
          <div className="text-xs uppercase tracking-[0.3em] text-lavender/80">
            {date}
          </div>
          <h2 className="font-serif text-xl sm:text-2xl md:text-3xl text-cream mt-1">
            {memory.title}
          </h2>
          {memory.caption && (
            <p className="mt-3 font-serif italic text-cream/85 whitespace-pre-wrap">
              {memory.caption}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-cream/55">
              added by {authorName(memory.author).toLowerCase()}
              {memory.fromDream && " · a dream we made real"}
            </span>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => {
                  const newCaption = prompt(
                    "update the caption (leave blank to keep):",
                    memory.caption
                  );
                  if (newCaption != null) updateMemory(memory.id, { caption: newCaption });
                }}
                className="text-cream/60 hover:text-cream transition"
              >
                edit caption
              </button>
              <button
                onClick={() => {
                  if (confirm("remove this memory from your sky?")) {
                    deleteMemory(memory.id);
                    onClose();
                  }
                }}
                className="text-cream/60 hover:text-rose transition"
              >
                remove
              </button>
              <button onClick={onClose} className="text-cream/90 underline-offset-2 hover:underline">
                close
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

function OnThisDay({ onOpen }: { onOpen: (m: Memory) => void }) {
  const memories = useMemories();
  const items = useMemo(() => memoriesOnThisDay(memories), [memories]);

  if (items.length === 0) return null;

  return (
    <section className="mb-12 card-surface p-5">
      <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-3 text-center">
        on this day
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {items.map((m) => {
          const y = new Date(m.date + "T00:00:00").getFullYear();
          return (
            <button
              key={m.id}
              onClick={() => onOpen(m)}
              className="text-left rounded-xl bg-midnight/40 border border-lavender/15 hover:border-rose/40 transition p-3 flex items-center gap-3 max-w-xs"
            >
              {m.photoDataUrl ? (
                <img
                  src={m.photoDataUrl}
                  alt=""
                  className="w-12 h-12 object-cover rounded"
                />
              ) : (
                <span className="w-12 h-12 rounded grid place-items-center text-2xl bg-twilight/70 text-cream/80">
                  ✶
                </span>
              )}
              <div className="min-w-0">
                <div className="font-serif text-sm text-cream truncate">
                  {m.title}
                </div>
                <div className="text-xs text-cream/55">{y} — {yearsAgo(y)}</div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function yearsAgo(year: number): string {
  const n = new Date().getFullYear() - year;
  if (n <= 0) return "earlier today";
  if (n === 1) return "a year ago";
  return `${n} years ago`;
}

function MemoryComposer() {
  const [author] = useAuthor();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayISO());
  const [caption, setCaption] = useState("");
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = async (file: File) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await readAndResize(file);
      setPhoto(res.dataUrl);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not read photo");
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addMemory({
      author,
      title: title.trim(),
      date,
      caption: caption.trim(),
      photoDataUrl: photo,
    });
    setTitle("");
    setDate(todayISO());
    setCaption("");
    setPhoto(undefined);
    setOpen(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  if (!open) {
    return (
      <div className="flex justify-center">
        <button
          onClick={() => setOpen(true)}
          className="rounded-full px-6 py-3 text-sm font-medium text-midnight transition hover:scale-[1.02]"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
            boxShadow: "0 0 30px rgba(244,167,185,0.4)",
          }}
        >
          + add a memory
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card-surface p-6 max-w-2xl mx-auto">
      <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-4">
        a new star, from {authorName(author).toLowerCase()}
      </div>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="what should we call this memory?"
        className="w-full bg-transparent border-b border-lavender/25 py-2 text-cream placeholder:text-cream/30 font-serif text-xl outline-none focus:border-rose/50 transition"
        autoFocus
      />

      <div className="mt-4 flex flex-wrap gap-4 items-center">
        <label className="text-xs text-cream/65 flex items-center gap-2">
          <span>when</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="bg-midnight/60 border border-lavender/20 rounded-md px-2 py-1 text-cream/90"
          />
        </label>

        <label className="text-xs text-cream/65 flex items-center gap-2 cursor-pointer">
          <span>{photo ? "change photo" : "add photo"}</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFile(f);
            }}
          />
          <span className="rounded-full bg-twilight/60 hover:bg-twilight px-3 py-1 text-cream/90 transition">
            choose...
          </span>
        </label>

        {busy && <span className="text-xs text-cream/60">resizing...</span>}
        {err && <span className="text-xs text-rose">{err}</span>}
      </div>

      {photo && (
        <div className="mt-4">
          <img
            src={photo}
            alt="preview"
            className="max-h-48 rounded-lg border border-lavender/15"
          />
          <button
            type="button"
            onClick={() => {
              setPhoto(undefined);
              if (fileRef.current) fileRef.current.value = "";
            }}
            className="mt-2 text-xs text-cream/55 hover:text-rose transition"
          >
            remove photo
          </button>
        </div>
      )}

      <textarea
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        placeholder="anything you want to remember about this..."
        rows={3}
        className="mt-4 w-full bg-midnight/40 border border-lavender/15 rounded-xl p-3 text-cream placeholder:text-cream/30 outline-none focus:border-rose/40 transition resize-none font-serif"
      />

      <div className="mt-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setTitle("");
            setCaption("");
            setPhoto(undefined);
          }}
          className="text-cream/55 hover:text-cream text-sm"
        >
          cancel
        </button>
        <button
          type="submit"
          disabled={!title.trim() || busy}
          className="ml-auto rounded-full px-5 py-2 text-sm font-medium text-midnight disabled:opacity-40 transition hover:scale-[1.02]"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          }}
        >
          add this star
        </button>
      </div>
    </form>
  );
}
