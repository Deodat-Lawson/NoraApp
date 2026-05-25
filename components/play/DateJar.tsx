"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  addDateIdea,
  authorName,
  deleteDateIdea,
  recordDateLanding,
  useAuthor,
  useDateIdeas,
  type DateIdea,
} from "@/lib/store";
import { DATE_IDEAS_SEED } from "@/lib/playground-seed";

export function DateJar() {
  const ideas = useDateIdeas(DATE_IDEAS_SEED);
  const [author] = useAuthor();
  const [spinning, setSpinning] = useState(false);
  const [angle, setAngle] = useState(0);
  const [landed, setLanded] = useState<DateIdea | null>(null);

  const spin = () => {
    if (spinning || ideas.length === 0) return;
    setSpinning(true);
    setLanded(null);

    // Prefer ideas we haven't landed on recently — soft de-dup.
    const weighted = ideas.map((i, idx) => {
      const age = i.lastLandedAt ? Date.now() - i.lastLandedAt : Infinity;
      const weight = Math.min(1, age / (1000 * 60 * 60 * 24 * 14)); // ramps over 2 weeks
      return { idx, w: 0.2 + weight };
    });
    const total = weighted.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total;
    let pickIdx = 0;
    for (const x of weighted) {
      r -= x.w;
      if (r <= 0) {
        pickIdx = x.idx;
        break;
      }
    }

    const wedgeSize = 360 / ideas.length;
    // The pointer is at the top (12 o'clock). To land wedge `pickIdx` under it,
    // we need the wheel rotated so wedge i's center sits at angle 0 (the top).
    // Wedge i starts at i*wedgeSize and is centered at i*wedgeSize + wedgeSize/2.
    // We want -(center) % 360 as the final rotation, plus a bunch of full spins.
    const center = pickIdx * wedgeSize + wedgeSize / 2;
    const spins = 5 + Math.floor(Math.random() * 3);
    const target = spins * 360 + (360 - center);

    // Build a wheel transition by setting the new angle. CSS transition handles
    // the easing. We snap angle modulo 360 once it settles to avoid wraparound bugs.
    setAngle((prev) => prev + target);

    window.setTimeout(() => {
      setSpinning(false);
      const idea = ideas[pickIdx];
      setLanded(idea);
      recordDateLanding(idea.id);
    }, 4200);
  };

  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">The Date Jar</h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          spin the sky when you don't know what to do tonight. each wedge is
          something you can do apart-together.
        </p>
      </header>

      <div className="flex flex-col items-center">
        <Wheel ideas={ideas} angle={angle} spinning={spinning} />

        <button
          onClick={spin}
          disabled={spinning || ideas.length === 0}
          className="mt-6 rounded-full px-7 py-3 text-base font-medium text-midnight disabled:opacity-40 transition hover:scale-[1.02]"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
            boxShadow: "0 0 40px rgba(244,167,185,0.4)",
          }}
        >
          {spinning ? "spinning..." : "spin the sky"}
        </button>

        {landed && !spinning && (
          <div className="mt-8 card-surface p-6 max-w-lg text-center animate-fade-in">
            <div className="text-xs uppercase tracking-[0.4em] text-gold mb-3">
              tonight:
            </div>
            <p className="font-serif text-cream text-xl leading-snug">
              {landed.body}
            </p>
            {landed.author !== "seed" && (
              <p className="mt-3 text-xs text-cream/55">
                added by {authorName(landed.author).toLowerCase()}
              </p>
            )}
          </div>
        )}
      </div>

      <IdeaList ideas={ideas} />

      <section className="mt-8 card-surface p-4">
        <Composer author={author} />
      </section>
    </div>
  );
}

function Wheel({
  ideas,
  angle,
  spinning,
}: {
  ideas: DateIdea[];
  angle: number;
  spinning: boolean;
}) {
  // Render the wheel as an SVG so wedge labels can curve along arcs.
  const size = 360;
  const r = size / 2;
  const cx = r;
  const cy = r;
  const wedgeSize = ideas.length > 0 ? 360 / ideas.length : 360;

  // Palette cycle — peach, rose, lavender, gold — soft and on-brand.
  const palette = ["#3A2E6E", "#6B5B95", "#3A2E6E", "#6B5B95"];

  return (
    <div
      className="relative w-full mx-auto"
      style={{ maxWidth: size, aspectRatio: "1 / 1" }}
    >
      {/* Pointer at top */}
      <div
        className="absolute left-1/2 -translate-x-1/2 z-10"
        style={{ top: -10 }}
      >
        <svg width={24} height={28} viewBox="0 0 24 28">
          <path
            d="M12 28 L0 6 Q12 -2 24 6 Z"
            fill="#F2C75C"
            style={{ filter: "drop-shadow(0 0 6px rgba(242,199,92,0.7))" }}
          />
        </svg>
      </div>

      <div
        className="relative w-full h-full rounded-full"
        style={{
          transform: `rotate(${angle}deg)`,
          transition: spinning
            ? "transform 4.2s cubic-bezier(0.16, 0.84, 0.18, 1.0)"
            : "transform 0.4s ease-out",
          filter: "drop-shadow(0 0 30px rgba(244,167,185,0.25))",
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${size} ${size}`}
          preserveAspectRatio="xMidYMid meet"
        >
          {ideas.length === 0 ? (
            <circle cx={cx} cy={cy} r={r - 2} fill="#1B1438" />
          ) : (
            ideas.map((idea, i) => {
              const a0 = (i * wedgeSize - 90) * (Math.PI / 180);
              const a1 = ((i + 1) * wedgeSize - 90) * (Math.PI / 180);
              const x0 = cx + r * Math.cos(a0);
              const y0 = cy + r * Math.sin(a0);
              const x1 = cx + r * Math.cos(a1);
              const y1 = cy + r * Math.sin(a1);
              const largeArc = wedgeSize > 180 ? 1 : 0;
              const path = `M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${largeArc} 1 ${x1} ${y1} Z`;
              const color = palette[i % palette.length];

              // Label position — radially out, at the center of the wedge.
              const midAngle = (a0 + a1) / 2;
              const labelR = r * 0.62;
              const lx = cx + labelR * Math.cos(midAngle);
              const ly = cy + labelR * Math.sin(midAngle);
              // Rotate label so it reads outward.
              const labelDeg = (midAngle * 180) / Math.PI;
              // Truncate long bodies for the wedge.
              const short =
                idea.body.length > 28 ? idea.body.slice(0, 26) + "…" : idea.body;

              return (
                <g key={idea.id}>
                  <path
                    d={path}
                    fill={color}
                    stroke="#C9B8E8"
                    strokeOpacity={0.18}
                    strokeWidth={1}
                  />
                  <text
                    x={lx}
                    y={ly}
                    transform={`rotate(${labelDeg}, ${lx}, ${ly})`}
                    fill="#FFF6EC"
                    fontSize={ideas.length > 16 ? 9 : 11}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    style={{
                      fontFamily: "var(--font-nunito), sans-serif",
                      opacity: 0.92,
                      pointerEvents: "none",
                    }}
                  >
                    {short}
                  </text>
                </g>
              );
            })
          )}

          {/* Central hub */}
          <circle
            cx={cx}
            cy={cy}
            r={28}
            fill="#1B1438"
            stroke="#F2C75C"
            strokeWidth={1.5}
          />
          <text
            x={cx}
            y={cy}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#F2C75C"
            fontSize={16}
          >
            ✦
          </text>
        </svg>
      </div>
    </div>
  );
}

function Composer({ author }: { author: "you" | "her" }) {
  const [body, setBody] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    addDateIdea(body.trim(), author);
    setBody("");
  };

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="add your own apart-together idea..."
        className="flex-1 bg-transparent text-cream placeholder:text-cream/30 outline-none"
      />
      <button
        type="submit"
        disabled={!body.trim()}
        className="rounded-full px-4 py-1.5 text-sm font-medium text-midnight disabled:opacity-40"
        style={{ background: "#C9B8E8" }}
      >
        add
      </button>
    </form>
  );
}

function IdeaList({ ideas }: { ideas: DateIdea[] }) {
  const userAdded = useMemo(
    () => ideas.filter((i) => i.author !== "seed"),
    [ideas]
  );
  if (userAdded.length === 0) return null;
  return (
    <details className="mt-8">
      <summary className="cursor-pointer text-xs uppercase tracking-[0.3em] text-lavender/80 text-center list-none">
        ✦ your additions ({userAdded.length})
      </summary>
      <ul className="mt-4 space-y-2">
        {userAdded.map((i) => (
          <li
            key={i.id}
            className="card-surface px-4 py-2 flex items-center gap-3 text-sm"
          >
            <span className="flex-1 text-cream/90">{i.body}</span>
            <span className="text-xs text-cream/45">
              {i.author !== "seed" && `by ${authorName(i.author).toLowerCase()}`}
            </span>
            <button
              onClick={() => {
                if (confirm("remove this from the jar?")) deleteDateIdea(i.id);
              }}
              className="text-cream/45 hover:text-rose"
              aria-label="remove"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
