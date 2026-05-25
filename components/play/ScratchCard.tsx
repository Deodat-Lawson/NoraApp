"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { COMPLIMENTS_SEED } from "@/lib/playground-seed";
import {
  recordScratch,
  useAuthor,
  useScratches,
} from "@/lib/store";

// A scratch card draws a metallic-foil layer over the message and lets you
// drag your finger / cursor to scratch it off. We hold the foil on a separate
// <canvas> using destination-out composite — circles drawn there cut holes.

const FOIL_COLOR = "#3A2E6E";
const FOIL_HIGHLIGHT = "#6B5B95";

export function ScratchCardRoom() {
  const [author] = useAuthor();
  const recent = useScratches();
  const [card, setCard] = useState<string | null>(null);

  const drawNew = () => {
    // Pick a compliment that hasn't appeared recently for this taker.
    const recentBodies = new Set(
      recent.filter((r) => r.taker === author).slice(0, 8).map((r) => r.body)
    );
    const fresh = COMPLIMENTS_SEED.filter((c) => !recentBodies.has(c));
    const pool = fresh.length > 0 ? fresh : COMPLIMENTS_SEED;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setCard(pick);
  };

  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">Scratch Cards</h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          a small surprise hiding under a foil. drag to scratch it off — the
          compliment is real, even if the foil isn't.
        </p>
      </header>

      <div className="flex flex-col items-center gap-6">
        {card ? (
          <Card
            body={card}
            onRevealed={() => {
              recordScratch(author, card);
            }}
            onClose={() => setCard(null)}
          />
        ) : (
          <button
            onClick={drawNew}
            className="rounded-full px-7 py-3 text-base font-medium text-midnight transition hover:scale-[1.02]"
            style={{
              background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
              boxShadow: "0 0 40px rgba(244,167,185,0.4)",
            }}
          >
            draw a card
          </button>
        )}

        {recent.length > 0 && (
          <details className="w-full max-w-lg">
            <summary className="cursor-pointer text-xs uppercase tracking-[0.3em] text-lavender/80 text-center list-none">
              ✦ {recent.length} card{recent.length === 1 ? "" : "s"} you've scratched
            </summary>
            <ul className="mt-4 space-y-2 text-sm">
              {recent.slice(0, 12).map((r) => (
                <li key={r.id} className="card-surface px-4 py-2">
                  <span className="text-cream/85 font-serif italic">{r.body}</span>
                  <span className="ml-2 text-xs text-cream/40">
                    {new Date(r.at).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}

function Card({
  body,
  onRevealed,
  onClose,
}: {
  body: string;
  onRevealed: () => void;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [revealedPct, setRevealedPct] = useState(0);
  const [done, setDone] = useState(false);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);

  const W = 420;
  const H = 240;

  // Paint the foil layer once on mount.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Crisp on HiDPI. We size the drawing buffer at the design dimensions ×
    // dpr — CSS handles fitting it into the responsive wrapper.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    // Background fill with a soft gradient + sparkle dots so it looks foil-y.
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, FOIL_COLOR);
    grad.addColorStop(0.5, FOIL_HIGHLIGHT);
    grad.addColorStop(1, FOIL_COLOR);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Sparkles.
    for (let i = 0; i < 80; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      const r = Math.random() * 1.2 + 0.3;
      ctx.fillStyle = `rgba(255,246,236,${0.2 + Math.random() * 0.4})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // A faint "scratch here" line.
    ctx.fillStyle = "rgba(255,246,236,0.7)";
    ctx.font = "11px var(--font-nunito), sans-serif";
    ctx.textAlign = "center";
    ctx.letterSpacing = "0.4em";
    ctx.fillText("S C R A T C H   H E R E", W / 2, H / 2);
  }, []);

  // The scratching itself. We listen on the canvas with pointer events.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const onDown = (e: PointerEvent) => {
      drawing.current = true;
      const p = pos(e);
      last.current = p;
      scratch(ctx, p.x, p.y, p.x, p.y);
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!drawing.current) return;
      const p = pos(e);
      if (last.current) scratch(ctx, last.current.x, last.current.y, p.x, p.y);
      last.current = p;
    };
    const onUp = (e: PointerEvent) => {
      drawing.current = false;
      last.current = null;
      canvas.releasePointerCapture(e.pointerId);
      // Sample to compute how much is scratched off.
      const pct = sampleRevealed(ctx, W, H);
      setRevealedPct(pct);
      if (pct > 0.55 && !done) {
        setDone(true);
        // Clear the rest with a soft fade for closure.
        window.setTimeout(() => {
          ctx.save();
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = "rgba(0,0,0,1)";
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
          onRevealed();
        }, 250);
      }
    };

    const pos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (W / rect.width),
        y: (e.clientY - rect.top) * (H / rect.height),
      };
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, [done, onRevealed]);

  return (
    <div
      className="relative w-full"
      style={{ maxWidth: W, aspectRatio: `${W} / ${H}` }}
    >
      {/* The hidden compliment underneath */}
      <div
        className="absolute inset-0 rounded-2xl flex items-center justify-center p-6 sm:p-8 text-center"
        style={{
          background: "linear-gradient(135deg, #FFD3A5 0%, #F4A7B9 100%)",
        }}
      >
        <p
          className="font-hand text-2xl sm:text-3xl md:text-4xl leading-tight"
          style={{ color: "#1B1438" }}
        >
          {body}
        </p>
      </div>

      {/* The foil on top */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full rounded-2xl touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Progress + dismiss */}
      <div className="absolute -bottom-8 inset-x-0 flex items-center justify-center gap-4 text-xs text-cream/60">
        {!done && (
          <span>{Math.round(revealedPct * 100)}% scratched</span>
        )}
        {done && <span className="text-gold">✦ revealed</span>}
        <button
          onClick={onClose}
          className="underline-offset-4 hover:underline"
        >
          {done ? "draw another" : "put it back"}
        </button>
      </div>
    </div>
  );
}

function scratch(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number
) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineWidth = 36;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(0,0,0,1)";
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.restore();
}

// Sample alpha at a sparse grid to estimate how much of the foil is gone.
function sampleRevealed(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): number {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  try {
    const data = ctx.getImageData(0, 0, w * dpr, h * dpr).data;
    let transparent = 0;
    let count = 0;
    // Step large to keep this cheap.
    for (let y = 0; y < h * dpr; y += 12) {
      for (let x = 0; x < w * dpr; x += 12) {
        const i = (y * w * dpr + x) * 4 + 3;
        if (data[i] < 40) transparent++;
        count++;
      }
    }
    return count > 0 ? transparent / count : 0;
  } catch {
    return 0;
  }
}
