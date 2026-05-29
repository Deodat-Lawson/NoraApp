"use client";

// Letters · Room 01
//
// The envelope shelf design (handoff from claude.ai/design): each note is an
// envelope sitting on a wooden writing desk — air-mail stripe down the left,
// a postage stamp and circular postmark in the top corner, a wax seal on the
// flap of anything still sealed. Opening one reveals the folded letter with
// any paperclipped polaroids tucked inside.
//
// Photos are stored inline as JPEG data URLs in localStorage — downscaled to
// 800px max edge so we don't blow past the quota. Capped at 4 photos per letter.

import {
  ChangeEvent,
  CSSProperties,
  DragEvent,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { config } from "@/lib/config";
import { useLang } from "@/lib/i18n";
import { Flourish } from "./sky-pieces";
import { RoomShell } from "./RoomShell";
import {
  addNote,
  deleteNote,
  isSealed,
  useAuthor,
  useNotes,
  type Author,
  type LetterPhoto,
  type Note,
} from "@/lib/store";

type FilterKey = "all" | "open" | "sealed" | "timmy" | "nora";

const TIMMY = config.you.petName || config.you.name;
const NORA = config.her.petName || config.her.name;

function displayName(a: Author): string {
  return a === "you" ? TIMMY : NORA;
}

function accentFor(a: Author): string {
  return a === "her" ? "var(--rose)" : "var(--rose-deep)";
}

// Letters from before the redesign don't carry title/place/photos. Fall back
// to the first sentence of the body so the envelope card still reads cleanly.
function titleOf(note: Note): string {
  if (note.title?.trim()) return note.title.trim();
  const firstLine = note.body.split(/\n+/)[0] ?? "";
  return firstLine.length > 80 ? firstLine.slice(0, 78) + "…" : firstLine;
}

export function Whispers() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="script text-2xl" style={{ color: "var(--paper-light)" }}>
          letters…
        </p>
      </main>
    );
  }
  return (
    <RoomShell
      roomNumber="01"
      eyebrow={{ en: "love notes & sealed surprises", zh: "情话与封蜡惊喜" }}
      title={{ en: "Letters", zh: "信件" }}
      invitation={{ en: "slip a photo in if you like", zh: "可以夹一张照片进去" }}
      maxWidth={1180}
    >
      <LettersShelf />
    </RoomShell>
  );
}

function LettersShelf() {
  const lang = useLang();
  const notes = useNotes();
  const now = useNow();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);

  const decorated = useMemo(
    () =>
      notes.map((n) => ({
        note: n,
        unlocked: !isSealed(n, now),
      })),
    [notes, now]
  );

  const counts = {
    all: decorated.length,
    open: decorated.filter((d) => d.unlocked).length,
    sealed: decorated.filter((d) => !d.unlocked).length,
  };

  const filtered = decorated.filter(({ note, unlocked }) => {
    if (filter === "open") return unlocked;
    if (filter === "sealed") return !unlocked;
    if (filter === "timmy") return note.author === "you";
    if (filter === "nora") return note.author === "her";
    return true;
  });

  const openLetter = decorated.find((d) => d.note.id === openId);

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
          margin: "0 auto 32px",
        }}
      >
        <LetterFilters value={filter} onChange={setFilter} counts={counts} lang={lang} />
        <button
          onClick={() => setComposing(true)}
          style={{
            appearance: "none",
            border: 0,
            cursor: "pointer",
            fontFamily: "var(--display)",
            fontSize: 15,
            letterSpacing: ".04em",
            padding: "10px 22px",
            borderRadius: 999,
            background: "var(--ink)",
            color: "var(--paper-light)",
            boxShadow: "0 1px 0 #fff3 inset, 0 6px 14px -6px #0008",
            transition: "transform .15s ease, box-shadow .15s ease",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span style={{ opacity: 0.75 }}>✎</span>
          <span style={{ fontStyle: "italic" }}>
            {lang === "zh" ? "写一封新信" : "Write a new letter"}
          </span>
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
          gap: 28,
        }}
      >
        {filtered.map(({ note, unlocked }, i) => (
          <LetterCard
            key={note.id}
            note={note}
            unlocked={unlocked}
            onClick={() => setOpenId(note.id)}
            index={i}
            lang={lang}
          />
        ))}
        {filtered.length === 0 && (
          <div
            style={{
              gridColumn: "1 / -1",
              textAlign: "center",
              padding: "60px 20px",
              color: "var(--paper-light)",
              opacity: 0.65,
              fontStyle: "italic",
              fontFamily: "var(--display)",
            }}
          >
            {lang === "zh"
              ? "这里还没有信 — 换个筛选,或者写一封新的"
              : "no letters here — try a different filter, or write a new one"}
          </div>
        )}
      </div>

      {openLetter && (
        <LetterModal
          note={openLetter.note}
          unlocked={openLetter.unlocked}
          onClose={() => setOpenId(null)}
          lang={lang}
        />
      )}
      {composing && (
        <ComposeModal onCancel={() => setComposing(false)} lang={lang} />
      )}
    </>
  );
}

// ─── Filter chips ──────────────────────────────────────────────────────────

function LetterFilters({
  value,
  onChange,
  counts,
  lang,
}: {
  value: FilterKey;
  onChange: (k: FilterKey) => void;
  counts: { all: number; open: number; sealed: number };
  lang: "en" | "zh";
}) {
  const opts: { id: FilterKey; label: string; n: number | null }[] = [
    { id: "all", label: lang === "zh" ? "全部" : "all", n: counts.all },
    { id: "open", label: lang === "zh" ? "可以读了" : "to read now", n: counts.open },
    { id: "sealed", label: lang === "zh" ? "封存中" : "sealed", n: counts.sealed },
    { id: "timmy", label: lang === "zh" ? `自 ${TIMMY}` : `from ${TIMMY}`, n: null },
    { id: "nora", label: lang === "zh" ? `自 ${NORA}` : `from ${NORA}`, n: null },
  ];
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {opts.map((o) => {
        const active = value === o.id;
        return (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            style={{
              appearance: "none",
              cursor: "pointer",
              border: "1px solid " + (active ? "transparent" : "#efe2c333"),
              background: active ? "var(--paper)" : "transparent",
              color: active ? "var(--ink)" : "var(--paper-light)",
              fontFamily: "var(--display)",
              fontStyle: "italic",
              fontSize: 14,
              padding: "7px 14px",
              borderRadius: 999,
              transition: "all .18s ease",
              opacity: active ? 1 : 0.8,
            }}
          >
            {o.label}
            {o.n != null && (
              <span style={{ marginLeft: 6, opacity: 0.55, fontSize: 12 }}>
                · {o.n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ─── Envelope card ─────────────────────────────────────────────────────────

function LetterCard({
  note,
  unlocked,
  onClick,
  index,
  lang,
}: {
  note: Note;
  unlocked: boolean;
  onClick: () => void;
  index: number;
  lang: "en" | "zh";
}) {
  const sealed = !unlocked;
  const written = new Date(note.createdAt);
  const wLabel = written.toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US", {
    month: "short",
    day: "numeric",
  });
  const wYear = written.getFullYear();
  const tilt = ((index * 37) % 100) / 100 * 1.2 - 0.6;
  const accent = accentFor(note.author);
  const photoCount = note.photos?.length ?? 0;
  const fromName = displayName(note.author);
  const toName = displayName(note.author === "you" ? "her" : "you");

  return (
    <button
      onClick={onClick}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = `translateY(-4px) rotate(${tilt * 0.4}deg)`;
        e.currentTarget.style.filter = "brightness(1.04)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = `rotate(${tilt}deg)`;
        e.currentTarget.style.filter = "";
      }}
      style={{
        appearance: "none",
        border: 0,
        font: "inherit",
        textAlign: "left",
        cursor: "pointer",
        padding: 0,
        background: "transparent",
        position: "relative",
        transform: `rotate(${tilt}deg)`,
        transition: "transform .25s ease, filter .25s ease",
      }}
    >
      <Envelope accent={accent}>
        <Stamp author={note.author} year={wYear} />
        <Postmark place={note.place} date={wLabel} accent={accent} />

        <div style={{ position: "absolute", left: 24, top: 88, right: 120, zIndex: 2 }}>
          <div className="small-caps" style={{ color: "var(--gold-deep)", marginBottom: 6 }}>
            {lang === "zh" ? "致" : "to"}
          </div>
          <div
            className="script"
            style={{ fontSize: 32, color: "var(--ink)", lineHeight: 1, marginBottom: 14 }}
          >
            {toName}
          </div>
          <div
            style={{
              fontFamily: "var(--display)",
              fontStyle: "italic",
              fontSize: 19,
              color: "var(--ink)",
              lineHeight: 1.25,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {sealed
              ? lang === "zh"
                ? "—  一份封存的惊喜  —"
                : "—  a sealed surprise  —"
              : titleOf(note)}
          </div>
        </div>

        {sealed ? (
          <div
            style={{
              position: "absolute",
              left: "50%",
              bottom: 22,
              transform: "translateX(-50%)",
              zIndex: 3,
              filter: "drop-shadow(0 4px 6px #0006)",
            }}
          >
            <WaxSeal size={64} letter={note.author === "you" ? "T" : "N"} color={accent} />
          </div>
        ) : (
          <div
            style={{
              position: "absolute",
              right: 22,
              bottom: 18,
              zIndex: 3,
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: "var(--ink-soft)",
              fontFamily: "var(--display)",
              fontStyle: "italic",
              fontSize: 14,
            }}
          >
            {photoCount > 0 && (
              <span
                style={{ display: "inline-flex", alignItems: "center", gap: 4, opacity: 0.8 }}
              >
                <Paperclip size={14} />
                {photoCount}{" "}
                {lang === "zh" ? "张照片" : photoCount === 1 ? "photo" : "photos"}
              </span>
            )}
            <span className="hand" style={{ color: accent, fontSize: 18 }}>
              {lang === "zh" ? "读我 →" : "read me →"}
            </span>
          </div>
        )}

        {sealed && note.unsealAt && (
          <div
            style={{
              position: "absolute",
              left: 24,
              right: 24,
              bottom: 22,
              zIndex: 2,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              color: "var(--rose-deep)",
              fontFamily: "var(--display)",
              fontStyle: "italic",
              fontSize: 13,
            }}
          >
            <span>
              {lang === "zh" ? "开启于 " : "opens "}
              {new Date(note.unsealAt).toLocaleDateString(
                lang === "zh" ? "zh-CN" : "en-US",
                { month: "short", day: "numeric", year: "numeric" }
              )}
            </span>
            <span className="hand" style={{ fontSize: 16 }}>
              {daysToUnlock(note.unsealAt, lang)}
            </span>
          </div>
        )}

        {/* Hidden helper so screen readers know who it's from */}
        <span style={{ position: "absolute", left: -9999, top: 0 }}>
          {lang === "zh" ? `自 ${fromName}` : `from ${fromName}`}
        </span>
      </Envelope>
    </button>
  );
}

function Envelope({ accent, children }: { accent: string; children: ReactNode }) {
  return (
    <div
      className="paper"
      style={{
        position: "relative",
        aspectRatio: "1.55 / 1",
        minHeight: 230,
        padding: 0,
        borderRadius: 6,
        overflow: "hidden",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 14,
          background: `repeating-linear-gradient(135deg,
            ${accent}cc 0 6px,
            transparent 6px 12px,
            var(--ink) 12px 18px,
            transparent 18px 24px)`,
          opacity: 0.45,
          zIndex: 1,
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 72,
          background:
            "linear-gradient(180deg, rgba(255,255,255,.18) 0%, transparent 72%)",
          pointerEvents: "none",
          zIndex: 1,
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 14,
          right: 0,
          top: 0,
          height: 1,
          background:
            "linear-gradient(90deg, transparent, #6b471e44 40%, #6b471e44 60%, transparent)",
          zIndex: 2,
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 40,
          background: "linear-gradient(0deg, #00000022 0%, transparent 100%)",
          pointerEvents: "none",
          zIndex: 1,
        }}
      />
      {children}
    </div>
  );
}

function Stamp({ author, year }: { author: Author; year: number }) {
  const isNora = author === "her";
  const color = isNora ? "#c47a73" : "#8e4a4a";
  return (
    <div
      style={{
        position: "absolute",
        top: 18,
        right: 22,
        zIndex: 2,
        width: 70,
        height: 84,
        background: "var(--paper-light)",
        padding: 4,
        filter: "drop-shadow(0 2px 4px #0003)",
        WebkitMaskImage:
          "radial-gradient(circle 3px at 7px 7px, transparent 99%, #000 100%)",
        WebkitMaskSize: "14px 14px",
        transform: "rotate(2.5deg)",
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          border: `1px solid ${color}55`,
          background: `linear-gradient(160deg, ${color}22, transparent 60%), var(--paper-light)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
        }}
      >
        <div style={{ color, fontFamily: "var(--script)", fontSize: 26, lineHeight: 1 }}>
          {isNora ? NORA.charAt(0) : TIMMY.charAt(0)}
        </div>
        <div
          style={{
            fontFamily: "var(--display)",
            fontSize: 8,
            letterSpacing: ".15em",
            color: `${color}cc`,
            textTransform: "uppercase",
          }}
        >
          {isNora ? "中国邮政" : "U.S. POSTAGE"}
        </div>
        <div
          style={{
            color: `${color}99`,
            fontFamily: "var(--display)",
            fontSize: 9,
            fontStyle: "italic",
          }}
        >
          {year}
        </div>
      </div>
    </div>
  );
}

function Postmark({
  place,
  date,
  accent,
}: {
  place?: string;
  date: string;
  accent: string;
}) {
  if (!place) return null;
  return (
    <div
      style={{
        position: "absolute",
        top: 30,
        right: 56,
        zIndex: 3,
        width: 92,
        height: 92,
        borderRadius: "50%",
        border: `1.4px solid ${accent}88`,
        color: `${accent}cc`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        transform: "rotate(-8deg)",
        opacity: 0.75,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontFamily: "var(--display)",
          fontStyle: "italic",
          fontSize: 10,
          letterSpacing: ".18em",
          textTransform: "uppercase",
          lineHeight: 1,
          textAlign: "center",
        }}
      >
        {place}
      </div>
      <div
        style={{
          margin: "5px 0 4px",
          width: "60%",
          height: 1,
          background: `linear-gradient(90deg, transparent, ${accent}88, transparent)`,
        }}
      />
      <div style={{ fontFamily: "var(--display)", fontStyle: "italic", fontSize: 11, lineHeight: 1 }}>
        {date}
      </div>
    </div>
  );
}

function WaxSeal({ size = 64, letter = "T", color = "#8e4a4a" }: { size?: number; letter?: string; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      <defs>
        <radialGradient id={`wax-${color}`} cx="35%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#ffd6c5" stopOpacity="0.9" />
          <stop offset="40%" stopColor={color} />
          <stop offset="100%" stopColor="#3b1b1b" />
        </radialGradient>
      </defs>
      <g transform="translate(32 32)">
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const r1 = 24;
          const r2 = 30;
          return (
            <circle
              key={i}
              cx={Math.cos(a) * r1}
              cy={Math.sin(a) * r1}
              r={r2 - r1 + 2}
              fill={`url(#wax-${color})`}
              opacity="0.95"
            />
          );
        })}
        <circle r="24" fill={`url(#wax-${color})`} />
      </g>
      <text
        x="32"
        y="38"
        textAnchor="middle"
        fontFamily="var(--script), serif"
        fontStyle="italic"
        fontSize="26"
        fill="#fff2e6"
        opacity="0.92"
      >
        {letter}
      </text>
    </svg>
  );
}

function Paperclip({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <path
        d="M11 4 L6 9 a2 2 0 0 0 2.8 2.8 L13 7.6 a3.6 3.6 0 0 0 -5 -5 L4 6.6 a5 5 0 0 0 7 7 L14 11"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function daysToUnlock(ts: number, lang: "en" | "zh"): string {
  const d = Math.max(0, Math.floor((ts - Date.now()) / 86_400_000));
  if (d === 0) return lang === "zh" ? "随时" : "any moment now";
  if (d === 1) return lang === "zh" ? "明天" : "tomorrow";
  return lang === "zh" ? `还有 ${d} 天` : `${d} days away`;
}

// ─── Reading view ──────────────────────────────────────────────────────────

function LetterModal({
  note,
  unlocked,
  onClose,
  lang,
}: {
  note: Note;
  unlocked: boolean;
  onClose: () => void;
  lang: "en" | "zh";
}) {
  const accent = accentFor(note.author);
  const written = new Date(note.createdAt);
  const photos = note.photos ?? [];
  const fromName = displayName(note.author);
  const toName = displayName(note.author === "you" ? "her" : "you");

  if (!unlocked) {
    return (
      <ModalShell onClose={onClose}>
        <div
          className="paper"
          style={{ maxWidth: 480, margin: "0 auto", padding: "48px 36px", textAlign: "center" }}
        >
          <div style={{ position: "relative", zIndex: 1 }}>
            <div className="small-caps" style={{ color: "var(--gold-deep)" }}>
              {lang === "zh" ? "封存中" : "still sealed"}
            </div>
            <div style={{ display: "flex", justifyContent: "center", margin: "20px 0" }}>
              <WaxSeal size={96} letter={note.author === "you" ? "T" : "N"} color={accent} />
            </div>
            <h2 style={{ fontStyle: "italic", color: "var(--ink)" }}>
              {lang === "zh" ? "请耐心等等" : "a little longer to wait"}
            </h2>
            <p
              style={{
                marginTop: 14,
                color: "var(--ink-soft)",
                fontStyle: "italic",
                fontFamily: "var(--display)",
                fontSize: 16,
              }}
            >
              {lang === "zh" ? "开启于 " : "opens "}
              {note.unsealAt &&
                new Date(note.unsealAt).toLocaleDateString(
                  lang === "zh" ? "zh-CN" : "en-US",
                  { month: "long", day: "numeric", year: "numeric" }
                )}{" "}
              · {note.unsealAt ? daysToUnlock(note.unsealAt, lang) : ""}
            </p>
            <button
              onClick={onClose}
              aria-label="close"
              style={closeBtnStyle}
            >
              ×
            </button>
          </div>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell onClose={onClose}>
      <div style={{ position: "relative" }}>
        <div
          className="paper"
          style={{
            maxWidth: 740,
            margin: "0 auto",
            padding: "56px 64px 56px",
            position: "relative",
          }}
        >
          <div style={{ position: "absolute", top: 22, left: 28, zIndex: 2 }}>
            <Postmark
              place={note.place}
              date={written.toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US", {
                month: "short",
                day: "numeric",
              })}
              accent={accent}
            />
          </div>

          <div
            style={{
              position: "relative",
              zIndex: 1,
              textAlign: "center",
              marginBottom: 24,
              paddingTop: 16,
            }}
          >
            <div className="small-caps" style={{ color: "var(--gold-deep)" }}>
              {lang === "zh"
                ? `自 ${fromName}  ·  致 ${toName}`
                : `from ${fromName} · to ${toName}`}
            </div>
            <h2 style={{ fontStyle: "italic", marginTop: 12, color: "var(--ink)" }}>
              {titleOf(note)}
            </h2>
            <div style={{ display: "flex", justifyContent: "center", marginTop: 14 }}>
              <Flourish />
            </div>
          </div>

          <div
            style={{
              position: "relative",
              zIndex: 1,
              fontFamily: "var(--script)",
              fontSize: 30,
              color: "var(--ink)",
              marginBottom: 16,
              lineHeight: 1,
            }}
          >
            {lang === "zh" ? `亲爱的 ${toName},` : `Dear ${toName},`}
          </div>

          <div
            style={{
              position: "relative",
              zIndex: 1,
              fontFamily: "var(--body)",
              fontSize: 18,
              lineHeight: 1.75,
              color: "var(--ink)",
              whiteSpace: "pre-wrap",
            }}
          >
            {note.body}
          </div>

          {photos.length > 0 && (
            <div
              style={{
                position: "relative",
                zIndex: 1,
                marginTop: 36,
                paddingTop: 28,
                borderTop: "1px dashed #2a1f3d33",
              }}
            >
              <div
                className="small-caps"
                style={{
                  color: "var(--gold-deep)",
                  marginBottom: 18,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  justifyContent: "center",
                }}
              >
                <Paperclip size={12} />
                {lang === "zh" ? "夹在里面" : "tucked inside"}
              </div>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  gap: 28,
                  padding: "10px 8px 6px",
                }}
              >
                {photos.map((p, i) => (
                  <Polaroid key={p.id || i} photo={p} index={i} />
                ))}
              </div>
            </div>
          )}

          <div
            style={{
              position: "relative",
              zIndex: 1,
              textAlign: "right",
              marginTop: 36,
            }}
          >
            <div
              className="script"
              style={{ fontSize: 42, color: "var(--ink)", lineHeight: 1 }}
            >
              — {fromName}
            </div>
            <div
              style={{
                fontStyle: "italic",
                marginTop: 6,
                fontSize: 13,
                color: "var(--ink-faint)",
              }}
            >
              {written.toLocaleString(lang === "zh" ? "zh-CN" : "en-US", {
                dateStyle: "long",
                timeStyle: "short",
              })}
              {note.place && (
                <>
                  &nbsp;·&nbsp;
                  {note.place}
                </>
              )}
            </div>
          </div>

          <div
            style={{
              position: "absolute",
              top: 14,
              right: 18,
              zIndex: 4,
              display: "flex",
              gap: 8,
            }}
          >
            <button
              onClick={() => {
                if (
                  confirm(
                    lang === "zh" ? "删除这封信吗?" : "remove this letter?"
                  )
                ) {
                  deleteNote(note.id);
                  onClose();
                }
              }}
              aria-label="remove letter"
              style={{
                background: "transparent",
                border: 0,
                cursor: "pointer",
                color: "var(--rose-deep)",
                fontFamily: "var(--display)",
                fontStyle: "italic",
                fontSize: 13,
                padding: "6px 10px",
                opacity: 0.6,
              }}
            >
              {lang === "zh" ? "删除" : "remove"}
            </button>
            <button
              onClick={onClose}
              aria-label="close"
              style={closeBtnStyle}
            >
              ×
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function Polaroid({ photo, index }: { photo: LetterPhoto; index: number }) {
  const tilt = ((index * 53) % 100) / 100 * 8 - 4;
  return (
    <figure
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = `rotate(${tilt * 0.3}deg) scale(1.03)`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = `rotate(${tilt}deg)`;
      }}
      style={{
        margin: 0,
        width: 200,
        background: "#fbf5e6",
        padding: "12px 12px 16px",
        boxShadow: "0 8px 18px -10px #0008, 0 1px 0 #fff inset",
        transform: `rotate(${tilt}deg)`,
        position: "relative",
        transition: "transform .2s ease",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: -10,
          left: "50%",
          transform: "translateX(-50%) rotate(-2deg)",
          width: 56,
          height: 18,
          background: "linear-gradient(180deg, #fff7d655 0%, #f3e3a866 100%)",
          border: "1px solid #d9c47e44",
          boxShadow: "0 1px 2px #0002",
        }}
      />
      <PhotoImg photo={photo} />
      <figcaption
        className="hand"
        style={{
          marginTop: 10,
          color: "var(--ink)",
          fontSize: 16,
          textAlign: "center",
          lineHeight: 1.2,
          minHeight: 22,
          opacity: 0.92,
        }}
      >
        {photo.caption || " "}
      </figcaption>
    </figure>
  );
}

function PhotoImg({ photo }: { photo: LetterPhoto }) {
  if (photo.dataUrl) {
    return (
      <div
        style={{
          aspectRatio: "1 / 1",
          overflow: "hidden",
          background: "#1a1430",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.dataUrl}
          alt={photo.caption || "photo"}
          style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }}
        />
      </div>
    );
  }
  return <PhotoPlaceholder kind={photo.placeholder ?? "default"} />;
}

function PhotoPlaceholder({ kind = "default", label }: { kind?: string; label?: string }) {
  const palettes: Record<string, [string, string, string]> = {
    moon: ["#2a1d4a", "#6e3c63", "#e9a567"],
    interior: ["#3a2a1a", "#6b4a32", "#c79a4a"],
    window: ["#1c1a3e", "#3d2553", "#b4685e"],
    default: ["#3d2553", "#6e3c63", "#b4685e"],
  };
  const [a, b, c] = palettes[kind] || palettes.default;
  return (
    <div
      style={{
        aspectRatio: "1 / 1",
        background: `
          repeating-linear-gradient(135deg, ${a}88 0 6px, ${b}88 6px 12px),
          linear-gradient(160deg, ${a}, ${c})
        `,
        backgroundBlendMode: "overlay",
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div style={{ position: "absolute", inset: 6, border: "1px dashed #ffffff33" }} />
      <div
        style={{
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 10,
          letterSpacing: ".18em",
          textTransform: "uppercase",
          color: "#ffffff99",
          textAlign: "center",
          padding: "0 10px",
        }}
      >
        {label || "photo"}
      </div>
    </div>
  );
}

// ─── Compose ───────────────────────────────────────────────────────────────

function ComposeModal({ onCancel, lang }: { onCancel: () => void; lang: "en" | "zh" }) {
  const [author] = useAuthor();
  const from: Author = author;
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [place, setPlace] = useState("");
  const [seal, setSeal] = useState(false);
  const [unlock, setUnlock] = useState("");
  const [photos, setPhotos] = useState<LetterPhoto[]>([]);

  const accent = accentFor(from);
  const fromName = displayName(from);
  const toName = displayName(from === "you" ? "her" : "you");

  const addPhotos = (files: FileList | File[]) => {
    const remaining = 4 - photos.length;
    const slice = Array.from(files).slice(0, remaining);
    slice.forEach((file) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        const img = new Image();
        img.onload = () => {
          const max = 800;
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const cv = document.createElement("canvas");
          cv.width = w;
          cv.height = h;
          const ctx = cv.getContext("2d");
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = cv.toDataURL("image/jpeg", 0.82);
          setPhotos((prev) => [
            ...prev,
            {
              id: "ph" + Date.now() + Math.random().toString(36).slice(2, 6),
              dataUrl,
              caption: "",
            },
          ]);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (id: string) =>
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  const setCaption = (id: string, caption: string) =>
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, caption } : p)));

  const submit = () => {
    if (!body.trim()) return;
    addNote({
      author: from,
      body: body.trim(),
      kind: "letter",
      title: title.trim() || undefined,
      place: place.trim() || undefined,
      photos: photos.length > 0 ? photos : undefined,
      unsealAt: seal && unlock ? new Date(unlock).getTime() : null,
    });
    onCancel();
  };

  return (
    <ModalShell onClose={onCancel}>
      <div
        className="paper"
        style={{
          maxWidth: 680,
          margin: "0 auto",
          padding: "44px 48px 36px",
        }}
      >
        <div style={{ position: "relative", zIndex: 1 }}>
          <div
            className="small-caps"
            style={{ color: "var(--gold-deep)", textAlign: "center" }}
          >
            {lang === "zh" ? "写一封新信" : "writing a new letter"}
          </div>
          <h2
            style={{
              fontStyle: "italic",
              textAlign: "center",
              marginTop: 10,
              color: "var(--ink)",
            }}
          >
            {lang === "zh" ? "亲爱的 —" : "Dear —"}
          </h2>
          <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
            <Flourish />
          </div>

          <div
            className="small-caps"
            style={{
              textAlign: "center",
              margin: "20px 0 18px",
              color: "var(--gold-deep)",
              opacity: 0.9,
            }}
          >
            {lang === "zh"
              ? `自 ${fromName}  ·  致 ${toName}`
              : `from ${fromName} · to ${toName}`}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
            <LabeledInput label={lang === "zh" ? "标题" : "A title"}>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  lang === "zh"
                    ? "为你早晨读到的那一刻…"
                    : "for the morning you read this…"
                }
                style={inputStyle}
              />
            </LabeledInput>
            <LabeledInput label={lang === "zh" ? "从哪里写的" : "From where"}>
              <input
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder={from === "her" ? config.her.city : config.you.city}
                style={inputStyle}
              />
            </LabeledInput>
          </div>

          <LabeledInput label={lang === "zh" ? "你的信" : "Your letter"}>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                lang === "zh"
                  ? "想说什么都可以 — 真的什么都行"
                  : "say anything — really anything"
              }
              rows={7}
              style={{
                ...inputStyle,
                resize: "vertical",
                minHeight: 160,
                fontFamily: "var(--body)",
                fontStyle: "italic",
              }}
            />
          </LabeledInput>

          <div style={{ marginTop: 18 }}>
            <div
              className="small-caps"
              style={{
                color: "var(--gold-deep)",
                marginBottom: 10,
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>{lang === "zh" ? "夹一张照片" : "tuck in some photos"}</span>
              <span
                style={{
                  opacity: 0.55,
                  letterSpacing: 0,
                  textTransform: "none",
                  fontStyle: "italic",
                }}
              >
                {photos.length}/4
              </span>
            </div>
            <PhotoDropZone
              onFiles={addPhotos}
              disabled={photos.length >= 4}
              accent={accent}
              lang={lang}
            />
            {photos.length > 0 && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                  gap: 14,
                  marginTop: 16,
                }}
              >
                {photos.map((p) => (
                  <ComposePhotoChip
                    key={p.id}
                    photo={p}
                    onRemove={() => removePhoto(p.id)}
                    onCaption={(c) => setCaption(p.id, c)}
                    lang={lang}
                  />
                ))}
              </div>
            )}
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginTop: 22,
              color: "var(--ink-soft)",
              fontStyle: "italic",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={seal}
              onChange={(e) => setSeal(e.target.checked)}
            />
            {lang === "zh" ? "封存起来,留作惊喜" : "Seal it for later (a surprise)"}
          </label>
          {seal && (
            <LabeledInput label={lang === "zh" ? "开启于" : "Opens on"}>
              <input
                type="datetime-local"
                value={unlock}
                onChange={(e) => setUnlock(e.target.value)}
                style={inputStyle}
              />
            </LabeledInput>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 12,
              marginTop: 24,
            }}
          >
            <button onClick={onCancel} style={ghostBtnStyle}>
              {lang === "zh" ? "取消" : "cancel"}
            </button>
            <button
              onClick={submit}
              disabled={!body.trim()}
              style={{
                ...primaryBtnStyle,
                opacity: !body.trim() ? 0.45 : 1,
                cursor: !body.trim() ? "default" : "pointer",
              }}
            >
              {seal
                ? lang === "zh"
                  ? "封存 & 送出"
                  : "seal & send"
                : lang === "zh"
                  ? "送出"
                  : "send it"}
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function PhotoDropZone({
  onFiles,
  disabled,
  accent,
  lang,
}: {
  onFiles: (files: FileList | File[]) => void;
  disabled: boolean;
  accent: string;
  lang: "en" | "zh";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [hover, setHover] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setHover(false);
    if (disabled) return;
    if (e.dataTransfer.files?.length) onFiles(e.dataTransfer.files);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setHover(true);
      }}
      onDragLeave={() => setHover(false)}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      style={{
        border: `1.4px dashed ${hover ? accent : "#2a1f3d44"}`,
        borderRadius: 4,
        padding: "22px 18px",
        textAlign: "center",
        cursor: disabled ? "not-allowed" : "pointer",
        background: hover ? `${accent}11` : "transparent",
        transition: "all .15s ease",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          color: "var(--ink-soft)",
        }}
      >
        <Paperclip size={16} />
        <span style={{ fontFamily: "var(--display)", fontStyle: "italic", fontSize: 15 }}>
          {disabled
            ? lang === "zh"
              ? "四张已经很多啦"
              : "four photos is a lot — that's plenty"
            : lang === "zh"
              ? "拖一张照片到这里,或点击选择"
              : "drop a photo here, or click to pick"}
        </span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: "none" }}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (e.target.files) onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function ComposePhotoChip({
  photo,
  onRemove,
  onCaption,
  lang,
}: {
  photo: LetterPhoto;
  onRemove: () => void;
  onCaption: (c: string) => void;
  lang: "en" | "zh";
}) {
  return (
    <div
      style={{
        background: "#fbf5e6",
        padding: 8,
        boxShadow: "0 4px 10px -6px #0007",
        position: "relative",
      }}
    >
      <PhotoImg photo={photo} />
      <input
        value={photo.caption || ""}
        onChange={(e) => onCaption(e.target.value)}
        placeholder={lang === "zh" ? "写一句说明…" : "a caption…"}
        style={{
          width: "100%",
          marginTop: 6,
          padding: "4px 2px",
          background: "transparent",
          border: 0,
          borderBottom: "1px solid #2a1f3d22",
          fontFamily: "var(--hand)",
          fontSize: 14,
          color: "var(--ink)",
          outline: "none",
          textAlign: "center",
        }}
      />
      <button
        onClick={onRemove}
        aria-label="remove photo"
        style={{
          position: "absolute",
          top: -8,
          right: -8,
          width: 22,
          height: 22,
          borderRadius: "50%",
          background: "var(--ink)",
          color: "var(--paper-light)",
          border: "1.5px solid var(--paper-light)",
          cursor: "pointer",
          fontSize: 14,
          lineHeight: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 2px 4px #0006",
        }}
      >
        ×
      </button>
    </div>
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

const inputStyle: CSSProperties = {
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

const primaryBtnStyle: CSSProperties = {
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

const ghostBtnStyle: CSSProperties = {
  appearance: "none",
  cursor: "pointer",
  fontFamily: "var(--display)",
  fontStyle: "italic",
  fontSize: 15,
  letterSpacing: ".04em",
  padding: "10px 22px",
  borderRadius: 999,
  background: "transparent",
  color: "var(--ink)",
  border: "1px solid #2a1f3d44",
};

const closeBtnStyle: CSSProperties = {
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
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 800 }}
      >
        {children}
      </div>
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

// Re-export config so other modules pulling from Whispers stay happy.
export { config };
