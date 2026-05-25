"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { playChime } from "@/lib/sound";
import { readLatest, useChannel } from "@/lib/sync";
import {
  authorName,
  useAuthor,
  useSettings,
  type Author,
} from "@/lib/store";

// Real-time tic-tac-toe. The game lives in a sync channel — every move is a
// state replacement, broadcast cross-tab via BroadcastChannel. Once Supabase
// is wired into lib/sync.ts, the same code becomes truly cross-device with no
// changes here.
//
// Roles:
//   - Whoever starts the game first becomes X.
//   - The other player becomes O when they make their first move (or accept).
//   - You can only play on your own turn.

type Mark = "X" | "O" | null;

type GameState = {
  board: Mark[];               // length 9
  turn: "X" | "O";              // whose turn is next
  winner: "X" | "O" | "draw" | null;
  winningLine: number[] | null;
  // Author bindings — discovered as moves come in.
  xAuthor: Author | null;
  oAuthor: Author | null;
  startedAt: number;
  lastMoveAt: number;
  // Optional rolling tally.
  scoreX: number;
  scoreO: number;
  scoreDraw: number;
};

const TOPIC = "tic-tac-toe";

const EMPTY_BOARD: Mark[] = Array(9).fill(null);

const initialState: GameState = {
  board: EMPTY_BOARD,
  turn: "X",
  winner: null,
  winningLine: null,
  xAuthor: null,
  oAuthor: null,
  startedAt: 0,
  lastMoveAt: 0,
  scoreX: 0,
  scoreO: 0,
  scoreDraw: 0,
};

const LINES: number[][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function evaluate(board: Mark[]): { winner: GameState["winner"]; line: number[] | null } {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a] as "X" | "O", line };
    }
  }
  if (board.every(Boolean)) return { winner: "draw", line: null };
  return { winner: null, line: null };
}

export function TicTacToe() {
  const [author] = useAuthor();
  const settings = useSettings();
  const { send, latest } = useChannel<GameState>(TOPIC);

  // Pull initial state from localStorage so a fresh tab can see an in-progress game.
  const stored = useMemo(() => readLatest<GameState>(TOPIC)?.data ?? null, []);
  const state: GameState = latest?.data ?? stored ?? initialState;

  // My mark for this game. If I'm the xAuthor, I'm X. If I'm the oAuthor, I'm O.
  // Otherwise I'm "unjoined" — I claim a mark on my first move.
  const myMark: "X" | "O" | null =
    state.xAuthor === author ? "X" : state.oAuthor === author ? "O" : null;
  const myTurn = state.winner == null && state.turn === myMark;
  const partner: Author = author === "you" ? "her" : "you";
  const partnerMark: "X" | "O" | null =
    state.xAuthor === partner ? "X" : state.oAuthor === partner ? "O" : null;

  const tryMove = useCallback(
    (idx: number) => {
      if (state.winner != null) return;
      if (state.board[idx] != null) return;

      // Determine which mark I'm playing.
      let playMark: "X" | "O";
      let xAuthor = state.xAuthor;
      let oAuthor = state.oAuthor;

      if (myMark) {
        if (state.turn !== myMark) return;
        playMark = myMark;
      } else {
        // Unjoined. Claim the side that matches whose turn it is.
        if (state.turn === "X" && !xAuthor) {
          playMark = "X";
          xAuthor = author;
        } else if (state.turn === "O" && !oAuthor) {
          playMark = "O";
          oAuthor = author;
        } else {
          // Can't play yet.
          return;
        }
      }

      const board = state.board.slice();
      board[idx] = playMark;
      const { winner, line } = evaluate(board);
      const next: GameState = {
        ...state,
        board,
        turn: playMark === "X" ? "O" : "X",
        winner,
        winningLine: line,
        xAuthor,
        oAuthor,
        startedAt: state.startedAt || Date.now(),
        lastMoveAt: Date.now(),
        scoreX: winner === "X" ? state.scoreX + 1 : state.scoreX,
        scoreO: winner === "O" ? state.scoreO + 1 : state.scoreO,
        scoreDraw: winner === "draw" ? state.scoreDraw + 1 : state.scoreDraw,
      };
      send(next);
      if (settings.chime) {
        playChime(winner ? "milestone" : "soft");
      }
    },
    [state, author, myMark, send, settings.chime]
  );

  const newRound = useCallback(() => {
    // Keep the tally and the player bindings — just reset the board.
    // Loser starts next round (or the partner does on a draw).
    const startNext: "X" | "O" =
      state.winner === "X" ? "O" : state.winner === "O" ? "X" : state.turn;
    send({
      ...state,
      board: EMPTY_BOARD,
      turn: startNext,
      winner: null,
      winningLine: null,
      startedAt: Date.now(),
      lastMoveAt: 0,
    });
  }, [state, send]);

  const resetAll = useCallback(() => {
    send({
      ...initialState,
      startedAt: 0,
    });
  }, [send]);

  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">Tic-tac-toe</h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          a live game. it needs both of you online — every move shows up on
          the other side in real time.
        </p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-cream/40">
          {process.env.NEXT_PUBLIC_SUPABASE_URL
            ? "live sync via supabase"
            : "syncing across browser tabs · cross-device after supabase is wired"}
        </p>
      </header>

      <PlayerStripe state={state} author={author} myMark={myMark} partnerMark={partnerMark} />

      <Board state={state} onCellClick={tryMove} interactive={myTurn || !myMark} />

      <Status
        state={state}
        author={author}
        myMark={myMark}
        myTurn={myTurn}
        onNewRound={newRound}
      />

      <Tally state={state} onReset={resetAll} />
    </div>
  );
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function PlayerStripe({
  state,
  author,
  myMark,
  partnerMark,
}: {
  state: GameState;
  author: Author;
  myMark: "X" | "O" | null;
  partnerMark: "X" | "O" | null;
}) {
  return (
    <div className="grid grid-cols-2 gap-4 mb-6">
      <PlayerPill
        label={authorName(author)}
        sub={myMark ? `playing ${myMark}` : "unjoined"}
        accent="#FFD3A5"
        active={state.winner == null && state.turn === myMark && myMark != null}
      />
      <PlayerPill
        label={authorName(author === "you" ? "her" : "you")}
        sub={partnerMark ? `playing ${partnerMark}` : "waiting..."}
        accent="#F4A7B9"
        active={
          state.winner == null && state.turn === partnerMark && partnerMark != null
        }
      />
    </div>
  );
}

function PlayerPill({
  label,
  sub,
  accent,
  active,
}: {
  label: string;
  sub: string;
  accent: string;
  active: boolean;
}) {
  return (
    <div
      className="card-surface p-3 transition flex items-center gap-3"
      style={{
        borderColor: active ? `${accent}aa` : `${accent}22`,
        boxShadow: active ? `0 0 30px ${accent}55` : "none",
      }}
    >
      <span
        className="w-3 h-3 rounded-full shrink-0"
        style={{
          background: accent,
          boxShadow: active ? `0 0 12px ${accent}` : "none",
          opacity: active ? 1 : 0.4,
        }}
      />
      <div className="min-w-0 flex-1">
        <div className="font-serif text-cream text-base leading-tight">
          {label.toLowerCase()}
        </div>
        <div className="text-[10px] uppercase tracking-[0.25em] text-cream/55">
          {sub}
        </div>
      </div>
    </div>
  );
}

function Board({
  state,
  onCellClick,
  interactive,
}: {
  state: GameState;
  onCellClick: (i: number) => void;
  interactive: boolean;
}) {
  return (
    <div className="mx-auto" style={{ maxWidth: 360 }}>
      <div
        className="grid gap-2 p-3 rounded-2xl"
        style={{
          gridTemplateColumns: "repeat(3, 1fr)",
          background:
            "linear-gradient(135deg, rgba(27,20,56,0.85) 0%, rgba(58,46,110,0.55) 100%)",
          border: "1px solid rgba(201,184,232,0.18)",
        }}
      >
        {state.board.map((m, i) => {
          const inWin = state.winningLine?.includes(i);
          const empty = m == null;
          const accent = m === "X" ? "#FFD3A5" : "#F4A7B9";
          return (
            <button
              key={i}
              onClick={() => onCellClick(i)}
              disabled={!empty || !interactive || state.winner != null}
              className={`relative aspect-square rounded-xl flex items-center justify-center transition ${
                empty && interactive
                  ? "hover:bg-cream/5 cursor-pointer"
                  : "cursor-default"
              }`}
              style={{
                background: inWin
                  ? `radial-gradient(circle, ${accent}33 0%, transparent 70%)`
                  : "rgba(13,10,38,0.5)",
                border: inWin
                  ? `1px solid ${accent}aa`
                  : "1px solid rgba(201,184,232,0.1)",
              }}
              aria-label={`cell ${i + 1}`}
            >
              {m && (
                <span
                  className="font-serif select-none"
                  style={{
                    color: accent,
                    fontSize: "clamp(2.5rem, 8vw, 4rem)",
                    textShadow: `0 0 18px ${accent}88`,
                  }}
                >
                  {m}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Status({
  state,
  author,
  myMark,
  myTurn,
  onNewRound,
}: {
  state: GameState;
  author: Author;
  myMark: "X" | "O" | null;
  myTurn: boolean;
  onNewRound: () => void;
}) {
  const otherAuthor: Author = author === "you" ? "her" : "you";
  let line = "";
  if (state.winner === "draw") {
    line = "a draw — try again.";
  } else if (state.winner) {
    const winnerAuthor =
      state.winner === "X" ? state.xAuthor : state.oAuthor;
    if (winnerAuthor === author) line = "you won this one.";
    else if (winnerAuthor) line = `${authorName(winnerAuthor).toLowerCase()} won this one.`;
    else line = `${state.winner} won.`;
  } else if (!myMark && state.xAuthor && state.oAuthor) {
    line = "both seats are taken. watching this round.";
  } else if (!myMark) {
    line = state.turn === "X" && !state.xAuthor
      ? "tap any cell to start as X."
      : state.turn === "O" && !state.oAuthor
      ? "tap any cell to join as O."
      : `waiting for ${authorName(otherAuthor).toLowerCase()}...`;
  } else if (myTurn) {
    line = "your move.";
  } else {
    line = `${authorName(otherAuthor).toLowerCase()}'s move...`;
  }

  return (
    <div className="text-center mt-6 min-h-[2.5rem]">
      <p
        className="font-serif text-lg"
        style={{
          color: state.winner
            ? state.winner === "draw"
              ? "#C9B8E8"
              : "#F2C75C"
            : "#FFF6EC",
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
          another round
        </button>
      )}
    </div>
  );
}

function Tally({ state, onReset }: { state: GameState; onReset: () => void }) {
  const total = state.scoreX + state.scoreO + state.scoreDraw;
  if (total === 0) return null;
  const xName =
    state.xAuthor ? authorName(state.xAuthor).toLowerCase() : "X";
  const oName =
    state.oAuthor ? authorName(state.oAuthor).toLowerCase() : "O";

  return (
    <div className="mt-10 flex items-center justify-center gap-6 text-sm text-cream/75">
      <span>
        <span style={{ color: "#FFD3A5" }}>{xName}</span>{" "}
        <span className="tabular-nums text-cream">{state.scoreX}</span>
      </span>
      <span className="text-cream/35">·</span>
      <span>
        draws <span className="tabular-nums text-cream">{state.scoreDraw}</span>
      </span>
      <span className="text-cream/35">·</span>
      <span>
        <span style={{ color: "#F4A7B9" }}>{oName}</span>{" "}
        <span className="tabular-nums text-cream">{state.scoreO}</span>
      </span>
      <button
        onClick={() => {
          if (confirm("reset the game and clear the score?")) onReset();
        }}
        className="ml-4 text-xs text-cream/45 hover:text-rose"
      >
        reset
      </button>
    </div>
  );
}
