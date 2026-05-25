"use client";

// Connect 4, played with stars in the night sky. Real-time over the sync
// channel — works async too: drop a star, leave the page, come back when
// the other lights one up. Genuinely addictive in the way Connect 4 always is.

import { useCallback, useMemo } from "react";
import { playChime } from "@/lib/sound";
import { readLatest, useChannel } from "@/lib/sync";
import { authorName, useAuthor, useSettings, type Author } from "@/lib/store";

const COLS = 7;
const ROWS = 6;

type Cell = Author | null;

type GameState = {
  // Row-major board: ROWS * COLS cells. Index = row * COLS + col.
  // Row 0 is the TOP, row ROWS-1 is the BOTTOM.
  board: Cell[];
  // Whose turn is next.
  turn: Author;
  // First mover binding — locks once the first star drops.
  starter: Author | null;
  winner: Author | "draw" | null;
  // Indices of the 4-in-a-row (or 5 if extended), used to glow the win line.
  winningLine: number[] | null;
  // Last dropped index, used for the "fresh drop" pulse on the other side.
  lastDrop: number | null;
  lastMoveAt: number;
  scoreYou: number;
  scoreHer: number;
  scoreDraw: number;
  round: number;
};

const TOPIC = "constellation-connect";

const EMPTY_BOARD: Cell[] = Array(ROWS * COLS).fill(null);

const INITIAL: GameState = {
  board: EMPTY_BOARD,
  turn: "you",
  starter: null,
  winner: null,
  winningLine: null,
  lastDrop: null,
  lastMoveAt: 0,
  scoreYou: 0,
  scoreHer: 0,
  scoreDraw: 0,
  round: 1,
};

const ACCENT: Record<Author, string> = {
  you: "#FFD3A5", // peach
  her: "#F4A7B9", // rose
};

// All 4-in-a-row lines (horizontals, verticals, both diagonals).
const LINES: number[][] = (() => {
  const lines: number[][] = [];
  const idx = (r: number, c: number) => r * COLS + c;
  // Horizontals
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      lines.push([idx(r, c), idx(r, c + 1), idx(r, c + 2), idx(r, c + 3)]);
    }
  }
  // Verticals
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      lines.push([idx(r, c), idx(r + 1, c), idx(r + 2, c), idx(r + 3, c)]);
    }
  }
  // Diagonals ↘
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      lines.push([idx(r, c), idx(r + 1, c + 1), idx(r + 2, c + 2), idx(r + 3, c + 3)]);
    }
  }
  // Diagonals ↗
  for (let r = 3; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      lines.push([idx(r, c), idx(r - 1, c + 1), idx(r - 2, c + 2), idx(r - 3, c + 3)]);
    }
  }
  return lines;
})();

function evaluate(board: Cell[]): { winner: Author | "draw" | null; line: number[] | null } {
  for (const line of LINES) {
    const [a, b, c, d] = line;
    const v = board[a];
    if (v && board[b] === v && board[c] === v && board[d] === v) {
      return { winner: v, line };
    }
  }
  if (board.every((c) => c != null)) return { winner: "draw", line: null };
  return { winner: null, line: null };
}

// Lowest empty row in column `col`. Returns -1 if column is full.
function dropRow(board: Cell[], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r * COLS + col] == null) return r;
  }
  return -1;
}

export function ConstellationConnect() {
  const [author] = useAuthor();
  const settings = useSettings();
  const { send, latest } = useChannel<GameState>(TOPIC);

  const stored = useMemo(() => readLatest<GameState>(TOPIC)?.data ?? null, []);
  const state: GameState = latest?.data ?? stored ?? INITIAL;

  const myTurn = state.winner == null && state.turn === author;
  const partner: Author = author === "you" ? "her" : "you";

  const drop = useCallback(
    (col: number) => {
      if (state.winner != null) return;
      if (state.turn !== author) return;
      const row = dropRow(state.board, col);
      if (row < 0) return; // column full

      const board = state.board.slice();
      const idx = row * COLS + col;
      board[idx] = author;

      const { winner, line } = evaluate(board);
      const next: GameState = {
        ...state,
        board,
        turn: author === "you" ? "her" : "you",
        starter: state.starter ?? author,
        winner,
        winningLine: line,
        lastDrop: idx,
        lastMoveAt: Date.now(),
        scoreYou:
          winner === "you"
            ? state.scoreYou + 1
            : state.scoreYou,
        scoreHer:
          winner === "her"
            ? state.scoreHer + 1
            : state.scoreHer,
        scoreDraw: winner === "draw" ? state.scoreDraw + 1 : state.scoreDraw,
      };
      send(next);
      if (settings.chime) playChime(winner ? "milestone" : "soft");
    },
    [state, author, send, settings.chime]
  );

  const newRound = useCallback(() => {
    // Loser starts the next round (or the partner of the last mover on a draw)
    // to keep things fair. First-time round resets to the original starter.
    const nextStarter: Author =
      state.winner === "you"
        ? "her"
        : state.winner === "her"
        ? "you"
        : state.starter ?? author;
    send({
      ...state,
      board: EMPTY_BOARD,
      turn: nextStarter,
      starter: nextStarter,
      winner: null,
      winningLine: null,
      lastDrop: null,
      lastMoveAt: Date.now(),
      round: state.round + 1,
    });
  }, [state, author, send]);

  const resetAll = useCallback(() => {
    if (!confirm("reset the board and clear the score?")) return;
    send({ ...INITIAL, turn: author, starter: null, round: 1 });
  }, [author, send]);

  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">Constellation Connect</h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          drop stars into the sky. four in a row — across, up, or diagonal —
          wins the constellation. take a turn, walk away, come back.
        </p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-cream/40">
          {process.env.NEXT_PUBLIC_SUPABASE_URL
            ? "live sync across devices"
            : "syncing across browser tabs · multi-device after backend wires"}
        </p>
      </header>

      <Scoreboard state={state} author={author} />

      <Board state={state} myTurn={myTurn} onDrop={drop} />

      <Status
        state={state}
        author={author}
        partner={partner}
        myTurn={myTurn}
        onNewRound={newRound}
      />

      <div className="mt-8 text-center">
        <button
          onClick={resetAll}
          className="text-xs text-cream/45 hover:text-rose transition"
        >
          reset score
        </button>
      </div>
    </div>
  );
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function Scoreboard({ state, author }: { state: GameState; author: Author }) {
  const otherAuthor: Author = author === "you" ? "her" : "you";
  return (
    <div className="grid grid-cols-3 gap-3 mb-5 max-w-lg mx-auto">
      <ScorePill
        name={authorName(author)}
        score={author === "you" ? state.scoreYou : state.scoreHer}
        accent={ACCENT[author]}
        active={state.winner == null && state.turn === author}
      />
      <div className="card-surface flex items-center justify-center text-center px-2">
        <div>
          <div className="text-[9px] uppercase tracking-[0.3em] text-cream/45">round</div>
          <div className="font-serif text-cream text-2xl leading-none">
            {state.round}
          </div>
          {state.scoreDraw > 0 && (
            <div className="text-[9px] mt-1 text-cream/45">{state.scoreDraw} draws</div>
          )}
        </div>
      </div>
      <ScorePill
        name={authorName(otherAuthor)}
        score={otherAuthor === "you" ? state.scoreYou : state.scoreHer}
        accent={ACCENT[otherAuthor]}
        active={state.winner == null && state.turn === otherAuthor}
      />
    </div>
  );
}

function ScorePill({
  name,
  score,
  accent,
  active,
}: {
  name: string;
  score: number;
  accent: string;
  active: boolean;
}) {
  return (
    <div
      className="card-surface p-3 transition flex items-center gap-3"
      style={{
        borderColor: active ? `${accent}aa` : `${accent}22`,
        boxShadow: active ? `0 0 24px ${accent}55` : "none",
      }}
    >
      <span
        className="w-3 h-3 rounded-full shrink-0"
        style={{
          background: accent,
          boxShadow: active ? `0 0 14px ${accent}` : "none",
          opacity: active ? 1 : 0.4,
        }}
      />
      <div className="flex-1 min-w-0 flex items-baseline gap-2">
        <span className="text-cream/85 text-sm truncate">{name.toLowerCase()}</span>
        <span className="font-serif text-cream text-xl tabular-nums leading-none ml-auto">
          {score}
        </span>
      </div>
    </div>
  );
}

function Board({
  state,
  myTurn,
  onDrop,
}: {
  state: GameState;
  myTurn: boolean;
  onDrop: (col: number) => void;
}) {
  const winSet = useMemo(() => new Set(state.winningLine ?? []), [state.winningLine]);

  return (
    <div className="mx-auto" style={{ maxWidth: 520 }}>
      {/* Column hover/tap row — a thin "indicator" zone at the top, plus the
       *  cells beneath are also clickable for direct play. */}
      <div
        className="grid gap-1.5 p-3 rounded-2xl relative overflow-hidden"
        style={{
          gridTemplateColumns: `repeat(${COLS}, 1fr)`,
          background:
            "linear-gradient(to bottom, #0a0820 0%, #1B1438 60%, #3A2E6E 100%)",
          border: "1px solid rgba(201,184,232,0.18)",
          boxShadow: "0 0 40px rgba(244,167,185,0.1)",
        }}
      >
        {/* Background stars — a few scattered twinkles for atmosphere. */}
        <BackgroundTwinkles />

        {state.board.map((cell, i) => {
          const col = i % COLS;
          const isWin = winSet.has(i);
          const isLastDrop = state.lastDrop === i;
          const colIsFull = state.board[col] != null;
          const canPlay = myTurn && !colIsFull && state.winner == null;
          const accent = cell ? ACCENT[cell] : "rgba(201,184,232,0.18)";
          return (
            <button
              key={i}
              onClick={() => onDrop(col)}
              disabled={!canPlay && cell == null}
              aria-label={
                cell
                  ? `${cell} star at column ${col + 1}`
                  : `drop in column ${col + 1}`
              }
              className={`relative aspect-square rounded-full transition flex items-center justify-center ${
                canPlay && cell == null
                  ? "hover:bg-cream/5 cursor-pointer"
                  : "cursor-default"
              }`}
              style={{
                background: "rgba(13,10,38,0.6)",
                border: "1px solid rgba(201,184,232,0.08)",
              }}
            >
              {cell && (
                <span
                  className={`block rounded-full ${
                    isWin ? "animate-breathe" : isLastDrop ? "animate-burst" : ""
                  }`}
                  style={{
                    width: "78%",
                    height: "78%",
                    background: accent,
                    boxShadow: isWin
                      ? `0 0 22px ${accent}, 0 0 50px ${accent}99`
                      : `0 0 14px ${accent}aa`,
                  }}
                />
              )}
              {!cell && canPlay && (
                <span
                  className="absolute inset-0 m-auto rounded-full opacity-0 group-hover:opacity-100"
                  style={{
                    width: "60%",
                    height: "60%",
                    background:
                      "radial-gradient(circle, rgba(255,246,236,0.08) 0%, transparent 70%)",
                  }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Column-drop hint row, visible only on your turn */}
      {myTurn && state.winner == null && (
        <div
          className="mt-2 grid gap-1.5 px-3"
          style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}
        >
          {Array.from({ length: COLS }, (_, c) => {
            const full = state.board[c] != null;
            return (
              <button
                key={c}
                onClick={() => onDrop(c)}
                disabled={full}
                className={`text-[10px] uppercase tracking-[0.2em] py-1 rounded transition ${
                  full
                    ? "text-cream/20 cursor-not-allowed"
                    : "text-cream/55 hover:text-cream"
                }`}
              >
                {full ? "·" : "drop"}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BackgroundTwinkles() {
  // Deterministic positions so SSR/CSR agree and it doesn't reshuffle on every render.
  const dots = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        left: ((i * 137) % 100),
        top: ((i * 89) % 100),
        size: 1 + ((i * 7) % 3),
        delay: (i % 5) * 0.6,
      })),
    []
  );
  return (
    <div className="pointer-events-none absolute inset-0">
      {dots.map((d) => (
        <span
          key={d.id}
          className="absolute rounded-full bg-cream/70 animate-twinkle-slow"
          style={{
            left: `${d.left}%`,
            top: `${d.top}%`,
            width: d.size,
            height: d.size,
            animationDelay: `${d.delay}s`,
            boxShadow: "0 0 6px rgba(255,246,236,0.6)",
          }}
        />
      ))}
    </div>
  );
}

function Status({
  state,
  author,
  partner,
  myTurn,
  onNewRound,
}: {
  state: GameState;
  author: Author;
  partner: Author;
  myTurn: boolean;
  onNewRound: () => void;
}) {
  let line = "";
  if (state.winner === "draw") line = "the sky is full — a draw.";
  else if (state.winner === author) line = "you connected the constellation.";
  else if (state.winner === partner)
    line = `${authorName(partner).toLowerCase()} found the line first.`;
  else if (myTurn) line = "your turn — pick a column.";
  else line = `${authorName(partner).toLowerCase()}'s turn...`;

  return (
    <div className="text-center mt-6 min-h-[2.5rem]">
      <p
        className="font-serif text-lg"
        style={{
          color: state.winner
            ? state.winner === "draw"
              ? "#C9B8E8"
              : ACCENT[state.winner]
            : myTurn
            ? "#FFF6EC"
            : "rgba(255,246,236,0.7)",
          textShadow: state.winner && state.winner !== "draw"
            ? `0 0 18px ${ACCENT[state.winner]}66`
            : "none",
        }}
      >
        {line}
      </p>
      {state.winner && (
        <button
          onClick={onNewRound}
          className="mt-3 rounded-full px-5 py-2 text-sm font-medium text-midnight"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          }}
        >
          new sky
        </button>
      )}
    </div>
  );
}
