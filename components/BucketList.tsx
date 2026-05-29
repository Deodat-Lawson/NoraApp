"use client";

// The bucket list — reunions, dreams, and tiny wishes — used to be its own
// room. It now lives inside Letters so the two of you keep your shared
// "future" on the same page as the soft words you write to each other.

import { FormEvent, useMemo, useState } from "react";
import { useLang } from "@/lib/i18n";
import {
  addWish,
  authorName,
  completeWish,
  deleteWish,
  uncompleteWish,
  useAuthor,
  useWishes,
  type Wish,
  type WishKind,
} from "@/lib/store";

const KIND_META: Record<
  WishKind,
  { label: { en: string; zh: string }; sub: { en: string; zh: string }; accent: string; emoji: string }
> = {
  reunion: {
    label: { en: "Reunions", zh: "重逢" },
    sub: {
      en: "the concrete plans — the next time you're in the same room.",
      zh: "落地的计划 — 下一次相见。",
    },
    accent: "#FFD3A5",
    emoji: "✦",
  },
  dream: {
    label: { en: "Dreams", zh: "梦想" },
    sub: {
      en: "the big ones — the city, the apartment, the dog.",
      zh: "大大的那些 — 城市、房子、那只狗。",
    },
    accent: "#F4A7B9",
    emoji: "✶",
  },
  wish: {
    label: { en: "Tiny wishes", zh: "小心愿" },
    sub: {
      en: "the small, sweet things you want to do together someday.",
      zh: "想和你一起做的小小甜事。",
    },
    accent: "#C9B8E8",
    emoji: "·",
  },
};

export function BucketList() {
  const lang = useLang();
  return (
    <section>
      <div className="rule" style={{ color: "var(--gold-deep)" }}>
        {lang === "zh" ? "心愿清单" : "bucket list"}
      </div>
      <p
        style={{
          marginTop: 10,
          marginBottom: 18,
          textAlign: "center",
          fontFamily: "var(--display)",
          fontStyle: "italic",
          color: "#f7ecd2cc",
          fontSize: 14,
        }}
      >
        {lang === "zh"
          ? "想去的地方、想做的小事、想成为的我们。"
          : "places to go, small things to do, the us we want to become."}
      </p>
      <Composer />
      <Columns />
    </section>
  );
}

function Composer() {
  const lang = useLang();
  const [author] = useAuthor();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<WishKind>("wish");
  const [when, setWhen] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addWish({
      author,
      kind,
      title: title.trim(),
      when: when || undefined,
    });
    setTitle("");
    setWhen("");
  };

  return (
    <form onSubmit={submit} className="card-surface p-4 md:p-5 mb-6">
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <div className="text-xs uppercase tracking-[0.3em] text-lavender/80">
          {lang === "zh" ? "添加" : "add a"}
        </div>
        {(["reunion", "dream", "wish"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`px-3 py-1 rounded-full text-xs transition ${
              kind === k
                ? "bg-rose/20 text-cream"
                : "text-cream/65 hover:text-cream"
            }`}
          >
            {lang === "zh"
              ? KIND_META[k].label.zh
              : KIND_META[k].label.en.toLowerCase().replace(/s$/, "")}
          </button>
        ))}
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            lang === "zh"
              ? kind === "reunion"
                ? "下一次相聚 — 比如 nora 飞来纽约"
                : kind === "dream"
                ? "大大的那个 — 比如住在同一座城市"
                : "小小甜事 — 比如一起看日出"
              : kind === "reunion"
              ? "the next time we're together — e.g. nora flies to nyc"
              : kind === "dream"
              ? "the big one — e.g. live in the same city"
              : "a small sweet thing — e.g. watch a sunrise together"
          }
          className="flex-1 bg-midnight/40 border border-lavender/20 rounded-xl px-4 py-2.5 text-cream placeholder:text-cream/30 outline-none focus:border-rose/40 transition"
        />
        {kind === "reunion" && (
          <input
            type="date"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className="bg-midnight/60 border border-lavender/20 rounded-xl px-3 py-2 text-cream/90 text-sm"
          />
        )}
        <button
          type="submit"
          disabled={!title.trim()}
          className="rounded-full px-5 py-2 text-sm font-medium text-midnight disabled:opacity-40"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          }}
        >
          {lang === "zh" ? "添加" : "add"}
        </button>
      </div>
    </form>
  );
}

function Columns() {
  const wishes = useWishes();
  const grouped = useMemo(() => {
    const out: Record<WishKind, Wish[]> = { reunion: [], dream: [], wish: [] };
    for (const w of wishes) out[w.kind].push(w);
    out.reunion.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.when && b.when) return a.when.localeCompare(b.when);
      if (a.when) return -1;
      if (b.when) return 1;
      return b.createdAt - a.createdAt;
    });
    for (const k of ["dream", "wish"] as const) {
      out[k].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.createdAt - a.createdAt;
      });
    }
    return out;
  }, [wishes]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
      {(["reunion", "dream", "wish"] as const).map((k) => (
        <Column key={k} kind={k} items={grouped[k]} />
      ))}
    </div>
  );
}

function Column({ kind, items }: { kind: WishKind; items: Wish[] }) {
  const lang = useLang();
  const meta = KIND_META[kind];

  return (
    <section className="card-surface p-5">
      <header className="mb-4">
        <div
          className="flex items-center gap-2 text-xs uppercase tracking-[0.3em]"
          style={{ color: meta.accent }}
        >
          <span>{meta.emoji}</span>
          <span>{lang === "zh" ? meta.label.zh : meta.label.en}</span>
        </div>
        <p className="mt-2 text-xs text-cream/60 leading-relaxed">
          {lang === "zh" ? meta.sub.zh : meta.sub.en}
        </p>
      </header>

      {items.length === 0 ? (
        <p className="text-sm font-serif italic text-cream/40 py-4">
          {lang === "zh" ? "还没有。" : "nothing here yet."}
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((w) => (
            <WishRow key={w.id} wish={w} accent={meta.accent} />
          ))}
        </ul>
      )}
    </section>
  );
}

function WishRow({ wish, accent }: { wish: Wish; accent: string }) {
  const lang = useLang();
  const when = wish.when
    ? new Date(wish.when + "T00:00:00").toLocaleDateString(lang === "zh" ? "zh-CN" : undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;
  const who = lang === "zh"
    ? (wish.author === "you" ? "Timmy" : "Nora")
    : authorName(wish.author).toLowerCase();

  return (
    <li
      className={`group rounded-xl border p-3 flex items-start gap-3 transition ${
        wish.completed ? "opacity-55" : ""
      }`}
      style={{ borderColor: `${accent}22`, background: "rgba(27,20,56,0.4)" }}
    >
      <button
        onClick={() =>
          wish.completed ? uncompleteWish(wish.id) : completeWish(wish.id)
        }
        aria-label={wish.completed ? "uncheck" : "check off"}
        className="mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center transition shrink-0"
        style={{
          borderColor: accent,
          background: wish.completed ? accent : "transparent",
        }}
      >
        {wish.completed && (
          <span className="text-midnight text-xs leading-none">✓</span>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <div
          className={`text-cream ${
            wish.completed ? "line-through decoration-dusk/60" : ""
          }`}
        >
          {wish.title}
        </div>
        <div className="flex items-center gap-2 mt-1 text-xs text-cream/55">
          <span>{lang === "zh" ? `由 ${who}` : `by ${who}`}</span>
          {when && (
            <>
              <span className="text-dusk">·</span>
              <span>{when}</span>
            </>
          )}
          {wish.completed && (
            <>
              <span className="text-dusk">·</span>
              <span className="text-gold/80">
                {lang === "zh" ? "★ 已成星" : "★ became a star"}
              </span>
            </>
          )}
        </div>
      </div>
      <button
        onClick={() => {
          if (
            confirm(
              lang === "zh" ? "从将来里移除？" : "remove this from someday?"
            )
          )
            deleteWish(wish.id);
        }}
        className="opacity-0 group-hover:opacity-60 hover:!opacity-100 transition text-xs text-cream/55"
        aria-label="remove"
      >
        ✕
      </button>
    </li>
  );
}
