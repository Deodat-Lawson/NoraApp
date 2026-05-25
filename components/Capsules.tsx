"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { playChime } from "@/lib/sound";
import {
  addCapsule,
  addContribution,
  authorName,
  capsuleStatus,
  deleteCapsule,
  isCapsuleComplete,
  openCapsule,
  sealCapsule,
  useAuthor,
  useCapsules,
  useSettings,
  type Author,
  type Capsule,
} from "@/lib/store";

export function Capsules() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState<Capsule | null>(null);

  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return (
      <main className="min-h-screen sky-canvas flex items-center justify-center">
        <p className="font-hand text-cream/70 text-xl">capsules...</p>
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

      <div className="mx-auto max-w-4xl">
        <header className="text-center mb-8 sm:mb-10 animate-fade-in">
          <div className="text-gold/90 text-sm mb-3">✦ ✶ ✦</div>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-cream">Time Capsules</h1>
          <p className="mt-3 font-serif italic text-cream/70 max-w-xl mx-auto text-sm sm:text-base">
            sealed letters with a date they're allowed to open — and not a
            moment sooner. write one alone, or one together for the day you'll
            be in the same room again.
          </p>
        </header>

        <CapsuleComposer />

        <UnlockableSection onOpen={setOpen} />
        <SealedSection />
        <DraftingSection />
        <OpenedSection onOpen={setOpen} />
      </div>

      {open && <CapsuleModal capsule={open} onClose={() => setOpen(null)} />}
    </main>
  );
}

// ── Composer ───────────────────────────────────────────────────────────────

function CapsuleComposer() {
  const [author] = useAuthor();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [unlockDate, setUnlockDate] = useState("");
  const [isDuet, setIsDuet] = useState(false);

  const valid =
    title.trim().length > 0 && body.trim().length > 0 && unlockDate.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const unlockAt = new Date(unlockDate + "T09:00:00").getTime();
    const authors: Author[] = isDuet ? ["you", "her"] : [author];
    const created = addCapsule({
      title: title.trim(),
      authors,
      unlockAt,
      initialContribution: { author, body: body.trim(), at: Date.now() },
    });
    // Solo capsules seal the moment they're saved — there's no second author
    // to wait for and the brief makes a point that you can't change a capsule
    // once it's sealed. Duets stay open for the partner.
    if (!isDuet) sealCapsule(created.id);
    setTitle("");
    setBody("");
    setUnlockDate("");
    setIsDuet(false);
    setOpen(false);
  };

  if (!open) {
    return (
      <div className="flex justify-center mb-12">
        <button
          onClick={() => setOpen(true)}
          className="rounded-full px-6 py-3 text-sm font-medium text-midnight transition hover:scale-[1.02]"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
            boxShadow: "0 0 30px rgba(244,167,185,0.4)",
          }}
        >
          + write a capsule
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="card-surface p-4 sm:p-6 max-w-2xl mx-auto mb-12 animate-fade-in"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="text-xs uppercase tracking-[0.3em] text-lavender/80">
          a new capsule, from {authorName(author).toLowerCase()}
        </div>
        <div className="flex gap-1 text-xs">
          <button
            type="button"
            onClick={() => setIsDuet(false)}
            className={`px-3 py-1 rounded-full transition ${
              !isDuet ? "bg-rose/20 text-cream" : "text-cream/60 hover:text-cream"
            }`}
          >
            solo
          </button>
          <button
            type="button"
            onClick={() => setIsDuet(true)}
            className={`px-3 py-1 rounded-full transition ${
              isDuet ? "bg-gold/20 text-cream" : "text-cream/60 hover:text-cream"
            }`}
          >
            duet
          </button>
        </div>
      </div>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="title — e.g. open when you miss me"
        className="w-full bg-transparent border-b border-lavender/25 py-2 text-cream placeholder:text-cream/30 font-serif text-xl outline-none focus:border-rose/50 transition"
        autoFocus
      />

      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={6}
        placeholder={
          isDuet
            ? "your side of the duet. nora will add her side before you can seal it."
            : "what should they read, when this opens?"
        }
        className="mt-4 w-full bg-midnight/40 border border-lavender/15 rounded-xl p-3 sm:p-4 text-cream placeholder:text-cream/30 outline-none focus:border-rose/40 transition resize-none font-hand text-xl sm:text-2xl leading-relaxed"
      />

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <label className="text-xs text-cream/65 flex items-center gap-2">
          <span>unlock on</span>
          <input
            type="date"
            value={unlockDate}
            onChange={(e) => setUnlockDate(e.target.value)}
            min={new Date(Date.now() + 86_400_000)
              .toISOString()
              .slice(0, 10)}
            className="bg-midnight/60 border border-lavender/20 rounded-md px-2 py-1 text-cream/90"
            required
          />
        </label>
        <div className="flex gap-1.5 text-xs">
          {[
            { d: 30, l: "in a month" },
            { d: 90, l: "in 3 months" },
            { d: 365, l: "in a year" },
          ].map((p) => (
            <button
              key={p.d}
              type="button"
              onClick={() =>
                setUnlockDate(
                  new Date(Date.now() + p.d * 86_400_000)
                    .toISOString()
                    .slice(0, 10)
                )
              }
              className="px-2 py-1 rounded-full bg-twilight/40 text-cream/70 hover:bg-twilight/60 transition"
            >
              {p.l}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setTitle("");
              setBody("");
            }}
            className="text-cream/55 hover:text-cream text-sm"
          >
            cancel
          </button>
          <button
            type="submit"
            disabled={!valid}
            className="rounded-full px-5 py-2 text-sm font-medium text-midnight disabled:opacity-40"
            style={{
              background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
            }}
          >
            {isDuet ? "save my side" : "save & seal"}
          </button>
        </div>
      </div>

      {!isDuet && (
        <p className="mt-3 text-[11px] text-cream/45">
          a solo capsule seals the moment you save it. you can't change it
          afterwards — that's the point.
        </p>
      )}
      {isDuet && (
        <p className="mt-3 text-[11px] text-gold/70">
          a duet stays open until {authorName(author === "you" ? "her" : "you").toLowerCase()}{" "}
          has added their side too. then either of you can seal it.
        </p>
      )}
    </form>
  );
}

// ── Sections by status ─────────────────────────────────────────────────────

function UnlockableSection({ onOpen }: { onOpen: (c: Capsule) => void }) {
  const capsules = useCapsules();
  const now = useNow();
  const ready = useMemo(
    () => capsules.filter((c) => capsuleStatus(c, now) === "unlockable"),
    [capsules, now]
  );
  if (ready.length === 0) return null;

  return (
    <section className="mb-12">
      <SectionLabel accent="#F2C75C">ready to open</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
        {ready.map((c) => (
          <Envelope key={c.id} capsule={c} state="unlockable" onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}

function SealedSection() {
  const capsules = useCapsules();
  const now = useNow();
  const sealed = useMemo(
    () => capsules.filter((c) => capsuleStatus(c, now) === "sealed"),
    [capsules, now]
  );
  if (sealed.length === 0) return null;

  return (
    <section className="mb-12">
      <SectionLabel accent="#C9B8E8">sealed and waiting</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
        {sealed.map((c) => (
          <Envelope key={c.id} capsule={c} state="sealed" />
        ))}
      </div>
    </section>
  );
}

function DraftingSection() {
  const capsules = useCapsules();
  const now = useNow();
  const drafting = useMemo(
    () => capsules.filter((c) => capsuleStatus(c, now) === "drafting"),
    [capsules, now]
  );
  if (drafting.length === 0) return null;

  return (
    <section className="mb-12">
      <SectionLabel accent="#F4A7B9">still being written</SectionLabel>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        {drafting.map((c) => (
          <DuetDraftCard key={c.id} capsule={c} />
        ))}
      </div>
    </section>
  );
}

function OpenedSection({ onOpen }: { onOpen: (c: Capsule) => void }) {
  const capsules = useCapsules();
  const now = useNow();
  const opened = useMemo(
    () =>
      capsules.filter((c) => capsuleStatus(c, now) === "opened").sort((a, b) =>
        (b.openedAt ?? 0) - (a.openedAt ?? 0)
      ),
    [capsules, now]
  );
  if (opened.length === 0) return null;

  return (
    <section>
      <SectionLabel accent="#FFD3A5">already opened</SectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
        {opened.map((c) => (
          <Envelope key={c.id} capsule={c} state="opened" onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}

// ── Envelope card ──────────────────────────────────────────────────────────

function Envelope({
  capsule,
  state,
  onOpen,
}: {
  capsule: Capsule;
  state: "sealed" | "unlockable" | "opened";
  onOpen?: (c: Capsule) => void;
}) {
  const now = useNow();
  const days =
    state === "sealed"
      ? Math.ceil((capsule.unlockAt - now.getTime()) / 86_400_000)
      : 0;
  const date = new Date(capsule.unlockAt).toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const isDuet = capsule.authors.length === 2;

  const accent =
    state === "unlockable" ? "#F2C75C" : state === "opened" ? "#FFD3A5" : "#C9B8E8";

  return (
    <button
      onClick={() => onOpen?.(capsule)}
      disabled={state === "sealed"}
      className={`relative w-full text-left rounded-2xl border p-5 transition group ${
        state === "unlockable"
          ? "animate-breathe hover:scale-[1.02]"
          : state === "opened"
          ? "hover:scale-[1.02]"
          : "cursor-default"
      }`}
      style={{
        background:
          "linear-gradient(135deg, rgba(27,20,56,0.85) 0%, rgba(58,46,110,0.55) 100%)",
        borderColor: `${accent}40`,
        boxShadow:
          state === "unlockable"
            ? `0 0 40px ${accent}55, inset 0 0 30px ${accent}11`
            : `inset 0 0 20px rgba(0,0,0,0.3)`,
      }}
    >
      <div className="flex items-start justify-between mb-2">
        <div
          className="text-3xl"
          style={{
            color: accent,
            filter:
              state === "unlockable"
                ? `drop-shadow(0 0 12px ${accent})`
                : undefined,
          }}
        >
          {state === "opened" ? "📜" : "✉"}
        </div>
        {isDuet && (
          <div className="text-[10px] uppercase tracking-[0.3em] text-gold/80">
            duet
          </div>
        )}
      </div>
      <div className="font-serif text-cream text-lg leading-snug">
        {capsule.title}
      </div>
      <div className="mt-2 text-xs text-cream/55">
        {state === "sealed" && (
          <span>
            opens in {days === 1 ? "1 day" : `${days} days`} · {date}
          </span>
        )}
        {state === "unlockable" && (
          <span style={{ color: accent }}>tap to open it now</span>
        )}
        {state === "opened" && (
          <span>opened {timeAgo(capsule.openedAt!)}</span>
        )}
      </div>
      <div className="mt-2 text-[10px] uppercase tracking-[0.25em] text-cream/45">
        {capsule.authors.map((a) => authorName(a).toLowerCase()).join(" + ")}
      </div>
    </button>
  );
}

function DuetDraftCard({ capsule }: { capsule: Capsule }) {
  const [author] = useAuthor();
  const mine = capsule.contributions.find((c) => c.author === author);
  const theirAuthor = capsule.authors.find((a) => a !== author);
  const theirs = theirAuthor
    ? capsule.contributions.find((c) => c.author === theirAuthor)
    : undefined;
  const [body, setBody] = useState(mine?.body ?? "");
  const [editing, setEditing] = useState(!mine);

  const complete = isCapsuleComplete(capsule);

  const saveMine = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    addContribution(capsule.id, {
      author,
      body: body.trim(),
      at: Date.now(),
    });
    setEditing(false);
  };

  return (
    <article
      className="rounded-2xl border p-5"
      style={{
        background:
          "linear-gradient(135deg, rgba(27,20,56,0.85) 0%, rgba(58,46,110,0.55) 100%)",
        borderColor: "rgba(244,167,185,0.3)",
      }}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="text-3xl text-gold">✉</div>
        <div className="text-[10px] uppercase tracking-[0.3em] text-gold/80">
          duet · drafting
        </div>
      </div>
      <div className="font-serif text-cream text-lg mb-3">{capsule.title}</div>

      <div className="text-xs text-cream/55 mb-2">
        unlocks{" "}
        {new Date(capsule.unlockAt).toLocaleDateString(undefined, {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </div>

      <ul className="space-y-2 text-sm">
        {capsule.authors.map((a) => {
          const c = capsule.contributions.find((x) => x.author === a);
          return (
            <li
              key={a}
              className="rounded-lg bg-midnight/40 border border-lavender/15 p-2"
            >
              <div className="text-[10px] uppercase tracking-[0.25em] text-lavender/70">
                {authorName(a).toLowerCase()}
              </div>
              {a === author ? (
                editing ? (
                  <form onSubmit={saveMine}>
                    <textarea
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      rows={3}
                      placeholder="your side..."
                      className="mt-1 w-full bg-transparent text-cream/95 outline-none resize-none font-hand text-lg"
                    />
                    <div className="flex justify-end mt-1">
                      <button
                        type="submit"
                        disabled={!body.trim()}
                        className="rounded-full px-3 py-1 text-xs font-medium text-midnight disabled:opacity-40"
                        style={{ background: "#F4A7B9" }}
                      >
                        save
                      </button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <p className="text-cream/95 italic">added.</p>
                    <button
                      onClick={() => setEditing(true)}
                      className="mt-1 text-[11px] text-cream/55 hover:text-cream"
                    >
                      edit
                    </button>
                  </div>
                )
              ) : (
                <p className="text-cream/55 italic mt-1">
                  {c ? "added." : `waiting for ${authorName(a).toLowerCase()}...`}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {complete && (
        <button
          onClick={() => sealCapsule(capsule.id)}
          className="mt-4 w-full rounded-full px-4 py-2 text-sm font-medium text-midnight"
          style={{
            background: "linear-gradient(135deg, #F2C75C 0%, #FFD3A5 100%)",
          }}
        >
          seal it together
        </button>
      )}
      {!complete && capsule.contributions.find((c) => c.author === author) && (
        <p className="mt-3 text-xs text-cream/55 text-center">
          your side is saved. you can seal it once {authorName(theirAuthor!).toLowerCase()} adds theirs.
        </p>
      )}

      <button
        onClick={() => {
          if (confirm("discard this draft capsule?")) deleteCapsule(capsule.id);
        }}
        className="mt-3 text-[11px] text-cream/40 hover:text-rose"
      >
        discard
      </button>
    </article>
  );
}

// ── Open modal ─────────────────────────────────────────────────────────────

function CapsuleModal({
  capsule,
  onClose,
}: {
  capsule: Capsule;
  onClose: () => void;
}) {
  const settings = useSettings();
  const now = useNow();
  const status = capsuleStatus(capsule, now);
  const [opening, setOpening] = useState(false);

  // Ceremony: if the capsule is unlockable but not yet opened, we play an
  // open animation, then record it.
  useEffect(() => {
    if (status === "unlockable" && !opening) {
      setOpening(true);
      if (settings.chime) playChime("open");
      window.setTimeout(() => openCapsule(capsule.id), 1200);
    }
  }, [status, capsule.id, settings.chime, opening]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const date = new Date(capsule.unlockAt).toLocaleDateString(undefined, {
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
      <div className="absolute inset-0 bg-midnight/85 backdrop-blur-md" aria-hidden />
      <article
        className="relative w-full max-w-2xl card-surface overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 sm:p-6 md:p-8 max-h-[85vh] overflow-y-auto">
          <div className="text-xs uppercase tracking-[0.3em] text-gold/85 mb-2">
            ✦ opened ✦
          </div>
          <div className="text-xs uppercase tracking-[0.25em] text-cream/60 mb-1">
            sealed for {date}
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl text-cream leading-tight">
            {capsule.title}
          </h2>

          <div className="mt-6 space-y-6">
            {capsule.contributions
              .slice()
              .sort((a, b) => a.at - b.at)
              .map((c, i) => (
                <div key={i}>
                  <div
                    className="text-[10px] uppercase tracking-[0.3em] mb-2"
                    style={{
                      color: c.author === "you" ? "#FFD3A5" : "#F4A7B9",
                    }}
                  >
                    {authorName(c.author).toLowerCase()} ·{" "}
                    {new Date(c.at).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </div>
                  <p className="font-hand text-xl sm:text-2xl md:text-3xl text-cream leading-relaxed whitespace-pre-wrap">
                    {c.body}
                  </p>
                </div>
              ))}
          </div>

          <div className="mt-8 flex items-center justify-between text-xs">
            <span className="text-cream/55">
              from {capsule.authors.map((a) => authorName(a).toLowerCase()).join(" & ")}
            </span>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  if (confirm("remove this capsule forever?")) {
                    deleteCapsule(capsule.id);
                    onClose();
                  }
                }}
                className="text-cream/55 hover:text-rose"
              >
                remove
              </button>
              <button
                onClick={onClose}
                className="text-cream/90 hover:underline underline-offset-2"
              >
                close
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

// ── Helpers ────────────────────────────────────────────────────────────────

function SectionLabel({
  children,
  accent,
}: {
  children: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="h-px flex-1"
        style={{
          background: `linear-gradient(to right, transparent, ${accent}55)`,
        }}
      />
      <span
        className="text-xs uppercase tracking-[0.4em]"
        style={{ color: accent }}
      >
        {children}
      </span>
      <span
        className="h-px flex-1"
        style={{
          background: `linear-gradient(to left, transparent, ${accent}55)`,
        }}
      />
    </div>
  );
}

function useNow() {
  // We tick once a minute so a sealed capsule visibly turns unlockable on
  // schedule even if the user leaves the page open.
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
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

