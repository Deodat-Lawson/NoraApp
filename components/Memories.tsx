"use client";

// Star-Map · Room 02
//
// Full-bleed constellation per the design handoff: a dark canvas filled with
// micro-stars, the named memories laid out as bright stars connected by faint
// dashed lines (chronological neighbors). A small editorial title plate sits
// top-left, a "hang a new star" button bottom-right. Tapping a star opens a
// paper modal with the photo, date, title, and caption.

import {
  FormEvent,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLang } from "@/lib/i18n";
import { readAndResize } from "@/lib/photo";
import { Fireflies, SkyMoon, Star, StarField } from "./sky-pieces";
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

// ─── Position cache ────────────────────────────────────────────────────────
// Each memory needs a stable (x, y) on the canvas. Hash the id into the inner
// 8–88% box so stars never touch the edges or the title plate.

type Pos = { x: number; y: number; size: number };

function hash(s: string, seed = 0): number {
  let h = seed | 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function positionFor(id: string): Pos {
  const h1 = hash(id, 7);
  const h2 = hash(id, 41);
  const h3 = hash(id, 173);
  return {
    x: 10 + (h1 % 1000) / 1000 * 80,
    y: 14 + (h2 % 1000) / 1000 * 72,
    size: 12 + (h3 % 10) + 2,
  };
}

// ─── Page ──────────────────────────────────────────────────────────────────

export function Memories() {
  const [mounted, setMounted] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const lang = useLang();
  const memories = useMemories();

  useEffect(() => setMounted(true), []);

  // Layout each memory once we know the list.
  const placed = useMemo(
    () => memories.map((m) => ({ memory: m, pos: positionFor(m.id) })),
    [memories]
  );

  // Connection lines: each memory joined to its chronological neighbor, plus a
  // couple of long-range threads so the sky has the feel of a constellation
  // rather than a single zig-zag.
  const lines = useMemo(() => {
    const byDate = [...placed].sort((a, b) =>
      a.memory.date < b.memory.date ? -1 : 1
    );
    const result: [Pos, Pos][] = [];
    for (let i = 0; i < byDate.length - 1; i++) {
      result.push([byDate[i].pos, byDate[i + 1].pos]);
    }
    // Long-range threads: connect every 3rd to every 6th if available.
    for (let i = 0; i + 5 < byDate.length; i += 3) {
      result.push([byDate[i].pos, byDate[i + 5].pos]);
    }
    return result;
  }, [placed]);

  const open = placed.find((p) => p.memory.id === openId)?.memory ?? null;

  if (!mounted) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="script text-2xl" style={{ color: "var(--paper-light)" }}>
          our constellation…
        </p>
      </main>
    );
  }

  return (
    <>
      {/* Full-bleed constellation canvas. Sits behind chrome; topbar covers the top strip. */}
      <div
        aria-hidden={false}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 0,
          background: `
            radial-gradient(ellipse 60% 50% at 50% 35%, #3d2553 0%, transparent 60%),
            radial-gradient(ellipse 80% 60% at 50% 100%, #1c1a3e 0%, #0c0a22 80%),
            #08071a`,
        }}
      >
        <StarField count={180} seed={11} />

        <svg
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
          aria-hidden
        >
          {lines.map(([a, b], i) => (
            <line
              key={i}
              x1={`${a.x}%`}
              y1={`${a.y}%`}
              x2={`${b.x}%`}
              y2={`${b.y}%`}
              stroke="#f3c59455"
              strokeWidth="0.8"
              strokeDasharray="1 3"
            />
          ))}
        </svg>

        {placed.map(({ memory, pos }) => (
          <NamedStar
            key={memory.id}
            memory={memory}
            pos={pos}
            onClick={() => setOpenId(memory.id)}
          />
        ))}

        <div style={{ position: "absolute", top: 80, right: 56, opacity: 0.92, pointerEvents: "none" }}>
          <SkyMoon size={110} phase={0.65} />
        </div>

        <Fireflies count={24} seed={91} />
      </div>

      {/* Top-left title plate */}
      <div
        style={{
          position: "fixed",
          top: 84,
          left: 36,
          zIndex: 3,
          color: "#fff5d0",
          maxWidth: 340,
          pointerEvents: "none",
        }}
      >
        <div
          className="small-caps"
          style={{
            color: "var(--gold)",
            letterSpacing: ".3em",
            textShadow: "0 1px 6px #000c",
          }}
        >
          ✶ &nbsp; {lang === "zh" ? "第 03 间" : "room three"}
        </div>
        <h1
          style={{
            fontStyle: "italic",
            fontWeight: 500,
            marginTop: 10,
            fontSize: "clamp(38px, 4vw, 56px)",
            lineHeight: 1,
            color: "#fff8e2",
            textShadow: "0 0 30px #f6e4ad44, 0 2px 0 #00000088",
          }}
        >
          {lang === "zh" ? "我们的星图" : "Our star-map"}
        </h1>
        <div
          style={{
            marginTop: 12,
            fontFamily: "var(--display)",
            fontStyle: "italic",
            fontSize: 16,
            color: "#f7ecd2cc",
            lineHeight: 1.5,
            textShadow: "0 1px 6px #000c",
          }}
        >
          {lang === "zh"
            ? "每一段记忆,都是一点亮光 — 点一颗星读它"
            : "every memory, a small bright thing — tap a star to read it"}
        </div>
        <div
          style={{
            marginTop: 14,
            fontFamily: "var(--display)",
            fontSize: 12,
            letterSpacing: ".18em",
            textTransform: "uppercase",
            color: "#f6e4ad99",
            textShadow: "0 1px 6px #000c",
          }}
        >
          {memories.length}{" "}
          {lang === "zh" ? "颗星挂着" : memories.length === 1 ? "star hung" : "stars hung"}
        </div>
      </div>

      {/* On this day pill — only when there's something */}
      <OnThisDayPill onOpen={(m) => setOpenId(m.id)} />

      {/* "Hang a new star" button */}
      <button
        onClick={() => setAdding(true)}
        style={{
          position: "fixed",
          bottom: 28,
          right: 28,
          zIndex: 3,
          appearance: "none",
          border: "1px solid #f6e4ad55",
          cursor: "pointer",
          padding: "12px 22px 12px 18px",
          borderRadius: 999,
          background: "rgba(20, 16, 38, .82)",
          backdropFilter: "blur(10px) saturate(1.1)",
          WebkitBackdropFilter: "blur(10px) saturate(1.1)",
          color: "#fff8e2",
          fontFamily: "var(--display)",
          fontStyle: "italic",
          fontSize: 16,
          letterSpacing: ".02em",
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          boxShadow: "0 16px 36px -12px rgba(0,0,0,.7), inset 0 0 0 1px #f6e4ad14",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center" }}>
          <Star size={14} color="#f6e4ad" glow={false} />
        </span>
        {lang === "zh" ? "挂一颗新星" : "hang a new star"}
      </button>

      {placed.length === 0 && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#f7ecd299",
            fontFamily: "var(--display)",
            fontStyle: "italic",
            fontSize: 18,
            textAlign: "center",
            padding: "0 24px",
            pointerEvents: "none",
            textShadow: "0 1px 6px #000c",
          }}
        >
          {lang === "zh"
            ? "天空还空着 — 挂一颗新星,开始我们的星图"
            : "the sky is empty — hang the first star to begin"}
        </div>
      )}

      {open && (
        <MemoryModal
          memory={open}
          onClose={() => setOpenId(null)}
          lang={lang}
        />
      )}
      {adding && (
        <AddStarModal onCancel={() => setAdding(false)} lang={lang} />
      )}
    </>
  );
}

// ─── Star button on the canvas ─────────────────────────────────────────────

function NamedStar({
  memory,
  pos,
  onClick,
}: {
  memory: Memory;
  pos: Pos;
  onClick: () => void;
}) {
  const color = memory.fromDream ? "#f6e4ad" : "#f6ecd0";
  return (
    <button
      onClick={onClick}
      aria-label={memory.title}
      style={{
        position: "absolute",
        left: `${pos.x}%`,
        top: `${pos.y}%`,
        transform: "translate(-50%,-50%)",
        background: "transparent",
        border: 0,
        cursor: "pointer",
        padding: 6,
        transition: "transform .2s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translate(-50%,-50%) scale(1.15)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translate(-50%,-50%) scale(1)";
      }}
    >
      <Star size={pos.size} color={color} />
      <div
        style={{
          fontFamily: "var(--display)",
          fontStyle: "italic",
          color: "#f6ecd0bb",
          fontSize: 12,
          marginTop: 6,
          whiteSpace: "nowrap",
          textShadow: "0 1px 6px #000c",
          textAlign: "center",
        }}
      >
        {memory.title}
      </div>
    </button>
  );
}

// ─── On-this-day overlay pill ──────────────────────────────────────────────

function OnThisDayPill({ onOpen }: { onOpen: (m: Memory) => void }) {
  const memories = useMemories();
  const lang = useLang();
  const items = useMemo(() => memoriesOnThisDay(memories), [memories]);
  if (items.length === 0) return null;
  const first = items[0];
  return (
    <button
      onClick={() => onOpen(first)}
      style={{
        position: "fixed",
        top: 84,
        right: 36,
        zIndex: 3,
        appearance: "none",
        border: "1px solid #f6e4ad33",
        cursor: "pointer",
        background: "rgba(20, 16, 38, .68)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        color: "#fff8e2",
        padding: "10px 16px",
        borderRadius: 12,
        textAlign: "right",
        maxWidth: 260,
      }}
    >
      <div
        className="small-caps"
        style={{ color: "var(--gold)", letterSpacing: ".22em" }}
      >
        {lang === "zh" ? "这一天" : "on this day"}
      </div>
      <div
        style={{
          fontFamily: "var(--display)",
          fontStyle: "italic",
          fontSize: 15,
          marginTop: 4,
          lineHeight: 1.3,
        }}
      >
        {first.title}
      </div>
      <div
        style={{
          fontSize: 11,
          letterSpacing: ".18em",
          textTransform: "uppercase",
          color: "#f6e4ad99",
          marginTop: 4,
        }}
      >
        {new Date(first.date + "T00:00:00").getFullYear()}
      </div>
    </button>
  );
}

// ─── Read modal ────────────────────────────────────────────────────────────

function MemoryModal({
  memory,
  onClose,
  lang,
}: {
  memory: Memory;
  onClose: () => void;
  lang: "en" | "zh";
}) {
  const date = new Date(memory.date + "T00:00:00").toLocaleDateString(
    lang === "zh" ? "zh-CN" : "en-US",
    { weekday: "long", day: "numeric", month: "long", year: "numeric" }
  );
  return (
    <ModalShell onClose={onClose}>
      <div
        className="paper"
        style={{ maxWidth: 620, margin: "0 auto", padding: "44px 48px 36px" }}
      >
        <div style={{ position: "relative", zIndex: 1, textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <Star size={26} color="#b48d3a" glow={false} />
          </div>
          <div
            className="small-caps"
            style={{ color: "var(--gold-deep)", marginTop: 10 }}
          >
            {date}
          </div>
          <h2 style={{ fontStyle: "italic", marginTop: 8, color: "var(--ink)" }}>
            {memory.title}
          </h2>
        </div>

        {memory.photoDataUrl && (
          <div style={{ position: "relative", zIndex: 1, marginTop: 22 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={memory.photoDataUrl}
              alt={memory.title}
              style={{
                display: "block",
                width: "100%",
                maxHeight: 360,
                objectFit: "cover",
                borderRadius: 4,
                boxShadow: "0 12px 28px -10px rgba(0,0,0,.45)",
              }}
            />
          </div>
        )}

        {memory.caption && (
          <p
            style={{
              position: "relative",
              zIndex: 1,
              fontFamily: "var(--body)",
              fontStyle: "italic",
              color: "var(--ink)",
              marginTop: 22,
              fontSize: 17,
              lineHeight: 1.7,
              whiteSpace: "pre-wrap",
              textAlign: "center",
            }}
          >
            {memory.caption}
          </p>
        )}

        <div
          style={{
            position: "relative",
            zIndex: 1,
            marginTop: 26,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            color: "var(--ink-faint)",
            fontFamily: "var(--display)",
            fontStyle: "italic",
            fontSize: 13,
          }}
        >
          <span>
            {lang === "zh"
              ? `${memory.author === "you" ? "Timmy" : "Nora"} 写下`
              : `from ${authorName(memory.author).toLowerCase()}`}
            {memory.fromDream && (
              <>
                &nbsp;·&nbsp;
                {lang === "zh" ? "圆梦时刻" : "a dream we made real"}
              </>
            )}
          </span>
          <div style={{ display: "flex", gap: 14 }}>
            <button
              onClick={() => {
                const next = prompt(
                  lang === "zh"
                    ? "改写一下说明 (留空保留):"
                    : "update the caption (leave blank to keep):",
                  memory.caption ?? ""
                );
                if (next != null) updateMemory(memory.id, { caption: next });
              }}
              style={editBtnStyle}
            >
              {lang === "zh" ? "改" : "edit"}
            </button>
            <button
              onClick={() => {
                if (
                  confirm(
                    lang === "zh"
                      ? "把这颗星从天空移走?"
                      : "remove this memory from the sky?"
                  )
                ) {
                  deleteMemory(memory.id);
                  onClose();
                }
              }}
              style={{ ...editBtnStyle, color: "var(--rose-deep)" }}
            >
              {lang === "zh" ? "移除" : "remove"}
            </button>
          </div>
        </div>

        <button onClick={onClose} aria-label="close" style={closeBtnStyle}>
          ×
        </button>
      </div>
    </ModalShell>
  );
}

// ─── Add modal ─────────────────────────────────────────────────────────────

function AddStarModal({
  onCancel,
  lang,
}: {
  onCancel: () => void;
  lang: "en" | "zh";
}) {
  const [author] = useAuthor();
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
    onCancel();
  };

  return (
    <ModalShell onClose={onCancel}>
      <form
        onSubmit={submit}
        className="paper"
        style={{ maxWidth: 580, margin: "0 auto", padding: "44px 48px 36px" }}
      >
        <div style={{ position: "relative", zIndex: 1 }}>
          <div
            className="small-caps"
            style={{ color: "var(--gold-deep)", textAlign: "center" }}
          >
            {lang === "zh" ? "新一颗星" : "a new star"}
          </div>
          <h2
            style={{
              fontStyle: "italic",
              textAlign: "center",
              marginTop: 8,
              color: "var(--ink)",
            }}
          >
            {lang === "zh" ? "把一段记忆挂进天空" : "hang a memory in the sky"}
          </h2>

          <LabeledInput label={lang === "zh" ? "哪天" : "When"}>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={inputStyle}
            />
          </LabeledInput>

          <LabeledInput label={lang === "zh" ? "标题" : "A title"}>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={lang === "zh" ? "那个晚上…" : "the night we…"}
              style={inputStyle}
              autoFocus
            />
          </LabeledInput>

          <LabeledInput label={lang === "zh" ? "记忆" : "The memory"}>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={4}
              placeholder={
                lang === "zh"
                  ? "想留下的细节…"
                  : "anything you want to remember…"
              }
              style={{
                ...inputStyle,
                resize: "vertical",
                minHeight: 100,
                fontFamily: "var(--body)",
                fontStyle: "italic",
              }}
            />
          </LabeledInput>

          <div style={{ marginTop: 18 }}>
            <div
              className="small-caps"
              style={{ color: "var(--gold-deep)", marginBottom: 10 }}
            >
              {lang === "zh" ? "夹一张照片 (可选)" : "a photo (optional)"}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                style={ghostBtnStyle}
              >
                {photo
                  ? lang === "zh"
                    ? "换张"
                    : "change"
                  : lang === "zh"
                    ? "选一张"
                    : "choose…"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onFile(f);
                  e.target.value = "";
                }}
              />
              {busy && (
                <span
                  style={{
                    color: "var(--ink-soft)",
                    fontStyle: "italic",
                    fontSize: 13,
                  }}
                >
                  {lang === "zh" ? "处理中…" : "resizing…"}
                </span>
              )}
              {err && (
                <span style={{ color: "var(--rose-deep)", fontSize: 13 }}>
                  {err}
                </span>
              )}
              {photo && (
                <button
                  type="button"
                  onClick={() => setPhoto(undefined)}
                  style={{
                    ...editBtnStyle,
                    color: "var(--rose-deep)",
                    padding: "4px 8px",
                  }}
                >
                  {lang === "zh" ? "移除照片" : "remove"}
                </button>
              )}
            </div>
            {photo && (
              <div style={{ marginTop: 12 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo}
                  alt="preview"
                  style={{
                    display: "block",
                    maxHeight: 180,
                    borderRadius: 4,
                    border: "1px solid #2a1f3d22",
                  }}
                />
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 12,
              marginTop: 22,
            }}
          >
            <button type="button" onClick={onCancel} style={ghostBtnStyle}>
              {lang === "zh" ? "取消" : "cancel"}
            </button>
            <button
              type="submit"
              disabled={!title.trim() || busy}
              style={{
                ...primaryBtnStyle,
                opacity: !title.trim() || busy ? 0.45 : 1,
                cursor: !title.trim() || busy ? "default" : "pointer",
              }}
            >
              {lang === "zh" ? "挂上去" : "hang it"}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

function LabeledInput({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div className="small-caps" style={{ color: "var(--gold-deep)" }}>
        {label}
      </div>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  marginTop: 6,
  padding: "10px 12px",
  background: "transparent",
  border: 0,
  borderBottom: "1px solid #2a1f3d44",
  fontFamily: "var(--display)",
  fontStyle: "italic",
  fontSize: 18,
  color: "var(--ink)",
  outline: "none",
};

const primaryBtnStyle: React.CSSProperties = {
  appearance: "none",
  border: 0,
  cursor: "pointer",
  fontFamily: "var(--display)",
  fontStyle: "italic",
  fontSize: 15,
  letterSpacing: ".04em",
  padding: "10px 22px",
  borderRadius: 999,
  background: "var(--ink)",
  color: "var(--paper-light)",
  boxShadow: "0 1px 0 #fff3 inset, 0 6px 14px -6px #0008",
};

const ghostBtnStyle: React.CSSProperties = {
  appearance: "none",
  cursor: "pointer",
  fontFamily: "var(--display)",
  fontStyle: "italic",
  fontSize: 14,
  letterSpacing: ".04em",
  padding: "8px 18px",
  borderRadius: 999,
  background: "transparent",
  color: "var(--ink)",
  border: "1px solid #2a1f3d44",
};

const editBtnStyle: React.CSSProperties = {
  appearance: "none",
  background: "transparent",
  border: 0,
  cursor: "pointer",
  color: "var(--ink-soft)",
  fontFamily: "var(--display)",
  fontStyle: "italic",
  fontSize: 13,
  padding: "4px 0",
};

const closeBtnStyle: React.CSSProperties = {
  position: "absolute",
  top: 14,
  right: 18,
  zIndex: 4,
  background: "transparent",
  border: 0,
  cursor: "pointer",
  color: "var(--ink-soft)",
  fontSize: 26,
  fontFamily: "var(--display)",
  width: 32,
  height: 32,
  borderRadius: "50%",
  lineHeight: 1,
};

function ModalShell({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(10,8,20,.72)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        padding: "40px 24px",
        overflowY: "auto",
        animation: "fadeIn .2s ease",
      }}
    >
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 800 }}>
        {children}
      </div>
    </div>
  );
}
