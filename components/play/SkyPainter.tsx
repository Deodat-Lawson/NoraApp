"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playChime } from "@/lib/sound";
import { isCorrectGuess, pickWord, type WordTier } from "@/lib/skypainter-words";
import { readLatest, useChannel } from "@/lib/sync";
import { authorName, useAuthor, useSettings, type Author } from "@/lib/store";

// ── Game model ─────────────────────────────────────────────────────────────

type Stroke = {
  // hex
  color: string;
  // pixels
  size: number;
  // flat array of [x, y, x, y, ...] in canvas coords (relative to BASE_W x BASE_H)
  points: number[];
};

type GuessEntry = {
  author: Author;
  text: string;
  at: number;
  correct?: boolean;
};

type Phase = "lobby" | "drawing" | "results";

type GameState = {
  phase: Phase;
  drawer: Author | null;
  // The word the drawer is drawing. Hidden from the guesser.
  word: string | null;
  tier: WordTier;
  strokes: Stroke[];
  guesses: GuessEntry[];
  startedAt: number;
  // Drawing-phase deadline in ms epoch.
  endsAt: number;
  // Set when the round ends. "drawer" means time ran out; an Author means they guessed.
  outcome: "drawer" | Author | "skipped" | null;
  scoreYou: number;
  scoreHer: number;
  recentWords: string[];
};

const TOPIC = "sky-painter";

const BASE_W = 720;
const BASE_H = 480;

const ROUND_SECONDS = 90;

const INITIAL: GameState = {
  phase: "lobby",
  drawer: null,
  word: null,
  tier: "easy",
  strokes: [],
  guesses: [],
  startedAt: 0,
  endsAt: 0,
  outcome: null,
  scoreYou: 0,
  scoreHer: 0,
  recentWords: [],
};

const PALETTE = [
  "#FFF6EC", // cream
  "#FFD3A5", // peach
  "#F4A7B9", // rose
  "#C9B8E8", // lavender
  "#F2C75C", // gold
  "#6B5B95", // dusk
];

// ── Main component ─────────────────────────────────────────────────────────

export function SkyPainter() {
  const [author] = useAuthor();
  const settings = useSettings();
  const { send, latest } = useChannel<GameState>(TOPIC);

  const stored = useMemo(() => readLatest<GameState>(TOPIC)?.data ?? null, []);
  const state: GameState = latest?.data ?? stored ?? INITIAL;

  // Tick the clock for the round timer.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (state.phase !== "drawing") return;
    const t = window.setInterval(() => setTick((x) => x + 1), 500);
    return () => window.clearInterval(t);
  }, [state.phase]);

  // Time-up: when the deadline passes and we're still in drawing, end the round.
  // Only the drawer's tab does this, to avoid races.
  useEffect(() => {
    if (state.phase !== "drawing") return;
    if (state.drawer !== author) return;
    if (Date.now() < state.endsAt) return;
    finishRound(state, "drawer", send);
  }, [state, author, send, tick]);

  const startRound = useCallback(
    (tier: WordTier) => {
      const drawer: Author = state.drawer
        ? state.drawer === "you"
          ? "her"
          : "you"
        : author;
      const word = pickWord(tier, state.recentWords);
      const next: GameState = {
        ...state,
        phase: "drawing",
        drawer,
        word,
        tier,
        strokes: [],
        guesses: [],
        startedAt: Date.now(),
        endsAt: Date.now() + ROUND_SECONDS * 1000,
        outcome: null,
        recentWords: [...state.recentWords, word].slice(-30),
      };
      send(next);
    },
    [state, author, send]
  );

  const nextRound = useCallback(() => {
    send({
      ...state,
      phase: "lobby",
      word: null,
      strokes: [],
      guesses: [],
      outcome: null,
    });
  }, [state, send]);

  const submitGuess = useCallback(
    (text: string) => {
      if (state.phase !== "drawing") return;
      if (state.drawer === author) return; // drawers don't guess
      const correct = isCorrectGuess(text, state.word ?? "");
      const next: GameState = {
        ...state,
        guesses: [
          ...state.guesses,
          { author, text, at: Date.now(), correct },
        ].slice(-50),
      };
      if (correct) {
        // The guesser scored. End the round in their favour.
        finishRound(next, author, send);
        if (settings.chime) playChime("milestone");
      } else {
        send(next);
      }
    },
    [state, author, send, settings.chime]
  );

  const updateStrokes = useCallback(
    (strokes: Stroke[]) => {
      if (state.phase !== "drawing") return;
      if (state.drawer !== author) return;
      send({ ...state, strokes });
    },
    [state, author, send]
  );

  const isDrawer = state.drawer === author;
  const partner: Author = author === "you" ? "her" : "you";

  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">Sky Painter</h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          one draws, the other guesses. ninety seconds, no words allowed on the
          canvas. winner picks the next round.
        </p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-cream/40">
          {process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_NEON_DATABASE_URL
            ? "live sync across devices"
            : "syncing across browser tabs · multi-device after backend wires"}
        </p>
      </header>

      <Scoreboard state={state} />

      {state.phase === "lobby" && (
        <Lobby state={state} author={author} onStart={startRound} />
      )}

      {state.phase === "drawing" && (
        <DrawingPhase
          state={state}
          author={author}
          isDrawer={isDrawer}
          onStrokes={updateStrokes}
          onGuess={submitGuess}
          onSkip={() => {
            if (!isDrawer) return;
            finishRound(state, "skipped", send);
          }}
        />
      )}

      {state.phase === "results" && (
        <Results state={state} author={author} partner={partner} onNext={nextRound} />
      )}
    </div>
  );
}

function finishRound(
  state: GameState,
  outcome: "drawer" | Author | "skipped",
  send: (s: GameState) => void
) {
  const scoreYou =
    state.scoreYou +
    (outcome === "you" ? 2 : outcome === "drawer" && state.drawer === "you" ? 0 : 0);
  const scoreHer =
    state.scoreHer +
    (outcome === "her" ? 2 : outcome === "drawer" && state.drawer === "her" ? 0 : 0);
  // The drawer also earns a point if the partner guesses (assist credit).
  let bonusYou = 0;
  let bonusHer = 0;
  if (outcome === "you" && state.drawer === "her") bonusHer = 1;
  if (outcome === "her" && state.drawer === "you") bonusYou = 1;
  send({
    ...state,
    phase: "results",
    outcome,
    scoreYou: scoreYou + bonusYou,
    scoreHer: scoreHer + bonusHer,
  });
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function Scoreboard({ state }: { state: GameState }) {
  return (
    <div className="grid grid-cols-2 gap-3 mb-5 max-w-md mx-auto">
      <ScoreCard label="timothy" score={state.scoreYou} accent="#FFD3A5" active={state.drawer === "you"} />
      <ScoreCard label="nora" score={state.scoreHer} accent="#F4A7B9" active={state.drawer === "her"} />
    </div>
  );
}

function ScoreCard({
  label,
  score,
  accent,
  active,
}: {
  label: string;
  score: number;
  accent: string;
  active: boolean;
}) {
  return (
    <div
      className="card-surface p-3 flex items-center gap-3 transition"
      style={{
        borderColor: active ? `${accent}aa` : `${accent}22`,
        boxShadow: active ? `0 0 20px ${accent}44` : "none",
      }}
    >
      <span
        className="w-3 h-3 rounded-full"
        style={{
          background: accent,
          boxShadow: active ? `0 0 10px ${accent}` : "none",
          opacity: active ? 1 : 0.4,
        }}
      />
      <div className="flex-1 min-w-0 flex items-center justify-between">
        <span className="text-cream/85 text-sm">{label}</span>
        <span className="font-serif text-cream text-xl tabular-nums leading-none">
          {score}
        </span>
      </div>
      {active && (
        <span className="text-[9px] uppercase tracking-[0.25em]" style={{ color: accent }}>
          drawing
        </span>
      )}
    </div>
  );
}

// ── Lobby ──────────────────────────────────────────────────────────────────

function Lobby({
  state,
  author,
  onStart,
}: {
  state: GameState;
  author: Author;
  onStart: (tier: WordTier) => void;
}) {
  // Whoever didn't draw last goes next. The first round of all, current author draws.
  const nextDrawer: Author = state.drawer
    ? state.drawer === "you"
      ? "her"
      : "you"
    : author;
  const youAreUp = nextDrawer === author;

  return (
    <div className="text-center py-8 max-w-md mx-auto">
      <p className="font-serif text-cream/85 text-lg mb-2">
        {youAreUp ? "you're drawing this round." : `${authorName(nextDrawer).toLowerCase()} draws this round.`}
      </p>
      <p className="text-cream/55 text-sm mb-6">
        pick a difficulty — harder words give the guesser more to puzzle out,
        and you both earn more if they get it.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {(["easy", "medium", "hard"] as const).map((t) => (
          <button
            key={t}
            onClick={() => onStart(t)}
            className="rounded-full px-5 py-2.5 text-sm font-medium text-midnight transition hover:scale-[1.03]"
            style={{
              background:
                t === "easy"
                  ? "linear-gradient(135deg, #C9B8E8 0%, #FFD3A5 100%)"
                  : t === "medium"
                  ? "linear-gradient(135deg, #FFD3A5 0%, #F4A7B9 100%)"
                  : "linear-gradient(135deg, #F4A7B9 0%, #F2C75C 100%)",
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-cream/40">
        90 seconds per round
      </p>
    </div>
  );
}

// ── Drawing phase ──────────────────────────────────────────────────────────

function DrawingPhase({
  state,
  author,
  isDrawer,
  onStrokes,
  onGuess,
  onSkip,
}: {
  state: GameState;
  author: Author;
  isDrawer: boolean;
  onStrokes: (strokes: Stroke[]) => void;
  onGuess: (text: string) => void;
  onSkip: () => void;
}) {
  const secondsLeft = Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000));
  const partner: Author = author === "you" ? "her" : "you";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between max-w-3xl mx-auto">
        <div className="text-sm">
          {isDrawer ? (
            <span>
              <span className="text-cream/55 mr-2">your word:</span>
              <span className="font-serif text-cream text-xl">{state.word}</span>
            </span>
          ) : (
            <span className="text-cream/85">
              <span className="text-cream/55 mr-2">drawing:</span>
              <span className="font-serif text-cream/95">
                {authorName(state.drawer ?? partner).toLowerCase()}
              </span>
            </span>
          )}
        </div>
        <Timer seconds={secondsLeft} />
      </div>

      <DrawingCanvas
        strokes={state.strokes}
        editable={isDrawer}
        onStrokesChange={onStrokes}
      />

      {isDrawer ? (
        <DrawerControls
          onClear={() => onStrokes([])}
          onSkip={onSkip}
          guesses={state.guesses}
        />
      ) : (
        <GuesserControls
          word={state.word ?? ""}
          guesses={state.guesses}
          author={author}
          onSubmit={onGuess}
        />
      )}
    </div>
  );
}

function Timer({ seconds }: { seconds: number }) {
  const warn = seconds <= 10;
  return (
    <div
      className="font-serif text-3xl tabular-nums leading-none"
      style={{
        color: warn ? "#F4A7B9" : "#FFF6EC",
        textShadow: warn ? "0 0 16px rgba(244,167,185,0.7)" : "none",
      }}
    >
      0:{String(seconds).padStart(2, "0")}
    </div>
  );
}

function DrawerControls({
  onClear,
  onSkip,
  guesses,
}: {
  onClear: () => void;
  onSkip: () => void;
  guesses: GuessEntry[];
}) {
  return (
    <div className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="card-surface p-3">
        <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-2">
          their guesses, live
        </div>
        <GuessList guesses={guesses} fromMe={false} />
      </div>
      <div className="card-surface p-3 flex flex-col gap-2">
        <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-1">
          tools
        </div>
        <button
          onClick={onClear}
          className="rounded-full bg-twilight/60 hover:bg-twilight px-4 py-2 text-sm text-cream/90 transition"
        >
          clear the canvas
        </button>
        <button
          onClick={() => {
            if (confirm("skip this word? no points for either of you.")) onSkip();
          }}
          className="rounded-full border border-rose/40 text-rose/90 hover:bg-rose/10 px-4 py-2 text-sm transition"
        >
          skip word
        </button>
      </div>
    </div>
  );
}

function GuesserControls({
  word,
  guesses,
  author,
  onSubmit,
}: {
  word: string;
  guesses: GuessEntry[];
  author: Author;
  onSubmit: (g: string) => void;
}) {
  const [text, setText] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSubmit(text.trim());
    setText("");
  };
  return (
    <div className="max-w-3xl mx-auto card-surface p-4">
      <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-3">
        your guesses
      </div>
      <GuessList guesses={guesses} fromMe={true} myAuthor={author} />
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="type your guess..."
          autoComplete="off"
          className="flex-1 bg-midnight/40 border border-lavender/20 rounded-full px-4 py-2 text-cream placeholder:text-cream/30 outline-none focus:border-rose/40 transition"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="rounded-full px-5 py-2 text-sm font-medium text-midnight disabled:opacity-40"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          }}
        >
          guess
        </button>
      </form>
      <div className="mt-2 text-[10px] text-cream/35">
        the answer has {word.length} characters and {word.split(" ").length} word{word.split(" ").length === 1 ? "" : "s"}.
      </div>
    </div>
  );
}

function GuessList({
  guesses,
  fromMe,
  myAuthor,
}: {
  guesses: GuessEntry[];
  fromMe: boolean;
  myAuthor?: Author;
}) {
  if (guesses.length === 0) {
    return (
      <p className="text-cream/45 italic text-sm">no guesses yet.</p>
    );
  }
  // For the drawer: show only the guesser's guesses (not theirs — they don't make any).
  // For the guesser: show only their own.
  const shown = guesses
    .filter((g) => (fromMe ? g.author === myAuthor : g.author !== myAuthor))
    .slice(-6);
  return (
    <ul className="space-y-1 text-sm">
      {shown.map((g, i) => (
        <li
          key={i}
          className={`px-2 py-1 rounded-md ${
            g.correct ? "text-gold bg-gold/10" : "text-cream/80"
          }`}
        >
          {g.correct && "✦ "}
          {g.text}
        </li>
      ))}
    </ul>
  );
}

// ── Canvas ─────────────────────────────────────────────────────────────────

function DrawingCanvas({
  strokes,
  editable,
  onStrokesChange,
}: {
  strokes: Stroke[];
  editable: boolean;
  onStrokesChange: (s: Stroke[]) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const localStrokes = useRef<Stroke[]>(strokes);
  // For batched sync — don't fire on every pixel.
  const lastSendAt = useRef(0);
  const pendingSend = useRef<number | null>(null);

  const [color, setColor] = useState("#FFF6EC");
  const [size, setSize] = useState(4);

  // Keep local mirror in sync with incoming state. If we're the drawer and
  // already have more recent state, ignore.
  useEffect(() => {
    if (drawing.current) return;
    localStrokes.current = strokes;
    redraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokes]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== BASE_W * dpr) {
      canvas.width = BASE_W * dpr;
      canvas.height = BASE_H * dpr;
      ctx.scale(dpr, dpr);
    }
    ctx.clearRect(0, 0, BASE_W, BASE_H);
    // Paint a soft sky-canvas background.
    const grad = ctx.createLinearGradient(0, 0, 0, BASE_H);
    grad.addColorStop(0, "#0a0820");
    grad.addColorStop(1, "#1B1438");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    for (const s of localStrokes.current) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // A subtle glow.
      ctx.shadowColor = s.color;
      ctx.shadowBlur = Math.max(4, s.size * 1.4);
      ctx.beginPath();
      for (let i = 0; i < s.points.length; i += 2) {
        const x = s.points[i];
        const y = s.points[i + 1];
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }, []);

  // Initial paint.
  useEffect(() => {
    redraw();
    // re-resize / re-init on dpr change
  }, [redraw]);

  // ── Pointer handlers ────────────────────────────────────────────────────
  useEffect(() => {
    if (!editable) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scheduleSend = () => {
      if (pendingSend.current != null) return;
      const since = Date.now() - lastSendAt.current;
      const delay = Math.max(0, 120 - since);
      pendingSend.current = window.setTimeout(() => {
        pendingSend.current = null;
        lastSendAt.current = Date.now();
        onStrokesChange(localStrokes.current.map(cloneStroke));
      }, delay);
    };

    const pos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * BASE_W,
        y: ((e.clientY - rect.top) / rect.height) * BASE_H,
      };
    };

    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      drawing.current = true;
      canvas.setPointerCapture(e.pointerId);
      const p = pos(e);
      const stroke: Stroke = { color, size, points: [p.x, p.y] };
      localStrokes.current = [...localStrokes.current, stroke];
      redraw();
      scheduleSend();
    };
    const onMove = (e: PointerEvent) => {
      if (!drawing.current) return;
      const p = pos(e);
      const last = localStrokes.current[localStrokes.current.length - 1];
      if (!last) return;
      // Quantize to 1px to keep the payload small.
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      const lx = last.points[last.points.length - 2];
      const ly = last.points[last.points.length - 1];
      if (Math.abs(px - lx) < 1.5 && Math.abs(py - ly) < 1.5) return;
      last.points.push(px, py);
      redraw();
      scheduleSend();
    };
    const onUp = (e: PointerEvent) => {
      drawing.current = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {}
      onStrokesChange(localStrokes.current.map(cloneStroke));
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
  }, [editable, color, size, onStrokesChange, redraw]);

  return (
    <div className="max-w-3xl mx-auto">
      <div
        className="relative rounded-2xl overflow-hidden"
        style={{
          aspectRatio: `${BASE_W} / ${BASE_H}`,
          border: "1px solid rgba(201,184,232,0.18)",
          boxShadow: "0 0 40px rgba(244,167,185,0.12)",
        }}
      >
        <canvas
          ref={canvasRef}
          className={`w-full h-full block touch-none ${editable ? "cursor-crosshair" : "cursor-default"}`}
        />
        {!editable && (
          <div className="absolute top-2 left-2 text-[10px] uppercase tracking-[0.3em] text-cream/55 bg-midnight/55 backdrop-blur-sm rounded-full px-2 py-1">
            watching live
          </div>
        )}
      </div>

      {editable && (
        <div className="mt-3 flex items-center justify-center gap-3 flex-wrap">
          <div className="flex gap-1.5">
            {PALETTE.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                aria-label={`color ${c}`}
                className={`w-6 h-6 rounded-full transition ${
                  color === c ? "ring-2 ring-cream scale-110" : "opacity-80 hover:opacity-100"
                }`}
                style={{
                  background: c,
                  boxShadow: `0 0 12px ${c}`,
                }}
              />
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-cream/65">
            <span>thickness</span>
            <input
              type="range"
              min={2}
              max={16}
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="accent-rose w-24"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function cloneStroke(s: Stroke): Stroke {
  return { color: s.color, size: s.size, points: s.points.slice() };
}

// ── Results ────────────────────────────────────────────────────────────────

function Results({
  state,
  author,
  partner,
  onNext,
}: {
  state: GameState;
  author: Author;
  partner: Author;
  onNext: () => void;
}) {
  const isDrawer = state.drawer === author;
  let line: string;

  if (state.outcome === "drawer" || state.outcome === "skipped") {
    line =
      state.outcome === "skipped"
        ? "skipped. next round."
        : "time ran out. tough word.";
  } else if (state.outcome === author) {
    line = "you got it — well drawn, well guessed.";
  } else if (state.outcome === partner) {
    line = isDrawer
      ? `${authorName(partner).toLowerCase()} guessed it. nice draw.`
      : `${authorName(partner).toLowerCase()} guessed it before you.`;
  } else {
    line = "round over.";
  }

  return (
    <div className="text-center max-w-md mx-auto">
      <div className="card-surface p-6 animate-fade-in">
        <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-2">
          the word was
        </div>
        <div
          className="font-serif text-3xl mb-3"
          style={{
            color: "#FFD3A5",
            textShadow: "0 0 24px rgba(255,211,165,0.4)",
          }}
        >
          {state.word}
        </div>
        <p className="text-cream/90 font-serif italic">{line}</p>
      </div>

      <button
        onClick={onNext}
        className="mt-6 rounded-full px-6 py-3 text-sm font-medium text-midnight"
        style={{
          background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
        }}
      >
        next round
      </button>
    </div>
  );
}
