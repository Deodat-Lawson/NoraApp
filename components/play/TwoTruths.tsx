"use client";

// Two Truths and a Star. One of you writes three statements about themselves —
// two true, one secretly a lie. The other reads them and tries to spot the lie.
// Async by design: write in the morning, get answered by evening.

import { FormEvent, useCallback, useMemo, useState } from "react";
import { playChime } from "@/lib/sound";
import { readLatest, useChannel } from "@/lib/sync";
import { authorName, useAuthor, useSettings, type Author } from "@/lib/store";

type Phase = "idle" | "composing" | "guessing" | "revealed";

type Round = {
  id: number;
  prompter: Author;
  guesser: Author;
  statements: [string, string, string];
  // 0-2 — which one is the lie
  lieIndex: number;
  // null until guess submitted
  guessIndex: number | null;
  composedAt: number;
  guessedAt: number | null;
  // Optional explanation the prompter can add post-reveal.
  reveal?: string;
};

type GameState = {
  phase: Phase;
  current: Round | null;
  history: Round[];
  scoreYou: number; // points = correctly guessing the lie
  scoreHer: number;
  round: number;
};

const TOPIC = "two-truths";

const INITIAL: GameState = {
  phase: "idle",
  current: null,
  history: [],
  scoreYou: 0,
  scoreHer: 0,
  round: 0,
};

export function TwoTruths() {
  const [author] = useAuthor();
  const settings = useSettings();
  const { send, latest } = useChannel<GameState>(TOPIC);

  const stored = useMemo(() => readLatest<GameState>(TOPIC)?.data ?? null, []);
  const state: GameState = latest?.data ?? stored ?? INITIAL;
  const partner: Author = author === "you" ? "her" : "you";

  // The "next" prompter alternates — whoever didn't compose last goes next.
  const nextPrompter: Author =
    state.current?.prompter
      ? state.current.prompter === "you"
        ? "her"
        : "you"
      : author;

  const startCompose = useCallback(() => {
    const prompter = state.phase === "idle" ? nextPrompter : author;
    if (prompter !== author) return;
    send({
      ...state,
      phase: "composing",
      current: {
        id: Date.now(),
        prompter: author,
        guesser: partner,
        statements: ["", "", ""],
        lieIndex: 0,
        guessIndex: null,
        composedAt: Date.now(),
        guessedAt: null,
      },
    });
  }, [state, author, partner, nextPrompter, send]);

  const submitCompose = useCallback(
    (statements: [string, string, string], lieIndex: number) => {
      if (!state.current) return;
      send({
        ...state,
        phase: "guessing",
        current: {
          ...state.current,
          statements,
          lieIndex,
          composedAt: Date.now(),
        },
      });
      if (settings.chime) playChime("soft");
    },
    [state, send, settings.chime]
  );

  const cancelCompose = useCallback(() => {
    if (!state.current) return;
    send({ ...state, phase: "idle", current: null });
  }, [state, send]);

  const submitGuess = useCallback(
    (idx: number) => {
      if (!state.current) return;
      const correct = idx === state.current.lieIndex;
      const next: GameState = {
        ...state,
        phase: "revealed",
        current: {
          ...state.current,
          guessIndex: idx,
          guessedAt: Date.now(),
        },
        scoreYou: correct && author === "you" ? state.scoreYou + 1 : state.scoreYou,
        scoreHer: correct && author === "her" ? state.scoreHer + 1 : state.scoreHer,
      };
      send(next);
      if (settings.chime) playChime(correct ? "milestone" : "heart");
    },
    [state, author, send, settings.chime]
  );

  const nextRound = useCallback(() => {
    if (!state.current) return;
    const finishedRound = state.current;
    send({
      ...state,
      phase: "idle",
      current: null,
      history: [finishedRound, ...state.history].slice(0, 12),
      round: state.round + 1,
    });
  }, [state, send]);

  const addReveal = useCallback(
    (text: string) => {
      if (!state.current) return;
      send({
        ...state,
        current: { ...state.current, reveal: text },
      });
    },
    [state, send]
  );

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">Two Truths and a Star</h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          three statements about you. two are true. one is the small lie that
          shines like a star. can {authorName(partner).toLowerCase()} find it?
        </p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-cream/40">
          one round at a time · take your time
        </p>
      </header>

      <Scoreboard state={state} author={author} />

      {state.phase === "idle" && (
        <IdleScreen
          state={state}
          author={author}
          nextPrompter={nextPrompter}
          onStart={startCompose}
        />
      )}

      {state.phase === "composing" && state.current && (
        author === state.current.prompter ? (
          <ComposeScreen
            initial={state.current}
            onSubmit={submitCompose}
            onCancel={cancelCompose}
          />
        ) : (
          <WaitingScreen
            line={`${authorName(state.current.prompter).toLowerCase()} is writing three things about themselves...`}
            sub="come back when they're done."
          />
        )
      )}

      {state.phase === "guessing" && state.current && (
        author === state.current.guesser ? (
          <GuessScreen
            round={state.current}
            onGuess={submitGuess}
          />
        ) : (
          <WaitingScreen
            line={`${authorName(state.current.guesser).toLowerCase()} is reading them now.`}
            sub="they'll guess soon."
          />
        )
      )}

      {state.phase === "revealed" && state.current && (
        <RevealScreen
          round={state.current}
          author={author}
          onNext={nextRound}
          onReveal={addReveal}
        />
      )}

      {state.history.length > 0 && state.phase === "idle" && (
        <History rounds={state.history} />
      )}
    </div>
  );
}

// ── Scoreboard ─────────────────────────────────────────────────────────────

function Scoreboard({ state, author }: { state: GameState; author: Author }) {
  const otherAuthor: Author = author === "you" ? "her" : "you";
  return (
    <div className="grid grid-cols-2 gap-3 mb-5 max-w-md mx-auto">
      <ScorePill
        name={authorName(author)}
        score={author === "you" ? state.scoreYou : state.scoreHer}
        accent="#FFD3A5"
      />
      <ScorePill
        name={authorName(otherAuthor)}
        score={otherAuthor === "you" ? state.scoreYou : state.scoreHer}
        accent="#F4A7B9"
      />
    </div>
  );
}

function ScorePill({
  name,
  score,
  accent,
}: {
  name: string;
  score: number;
  accent: string;
}) {
  return (
    <div
      className="card-surface p-3 flex items-center gap-3"
      style={{ borderColor: `${accent}33` }}
    >
      <span
        className="w-3 h-3 rounded-full shrink-0"
        style={{ background: accent, opacity: 0.8 }}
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

// ── Idle ───────────────────────────────────────────────────────────────────

function IdleScreen({
  state,
  author,
  nextPrompter,
  onStart,
}: {
  state: GameState;
  author: Author;
  nextPrompter: Author;
  onStart: () => void;
}) {
  const youAreUp = nextPrompter === author;
  return (
    <div className="text-center py-8 max-w-md mx-auto">
      <p className="font-serif text-cream/85 text-lg mb-2">
        {youAreUp
          ? "your turn to write three things."
          : `${authorName(nextPrompter).toLowerCase()} writes the next round.`}
      </p>
      <p className="text-cream/55 text-sm mb-6">
        no time limit. write when you have a quiet moment.
      </p>
      {youAreUp ? (
        <button
          onClick={onStart}
          className="rounded-full px-6 py-3 text-base font-medium text-midnight transition hover:scale-[1.03]"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
            boxShadow: "0 0 30px rgba(244,167,185,0.45)",
          }}
        >
          ✦ start a round
        </button>
      ) : (
        <p className="font-serif italic text-cream/55 text-sm">
          tap the dashboard later — i'll wait.
        </p>
      )}
      {state.round > 0 && (
        <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-cream/40">
          {state.round} round{state.round === 1 ? "" : "s"} played
        </p>
      )}
    </div>
  );
}

// ── Compose ────────────────────────────────────────────────────────────────

function ComposeScreen({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: Round;
  onSubmit: (s: [string, string, string], lie: number) => void;
  onCancel: () => void;
}) {
  const [a, setA] = useState(initial.statements[0]);
  const [b, setB] = useState(initial.statements[1]);
  const [c, setC] = useState(initial.statements[2]);
  const [lie, setLie] = useState<number>(initial.lieIndex);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const all: [string, string, string] = [a.trim(), b.trim(), c.trim()];
    if (all.some((x) => x.length === 0)) return;
    onSubmit(all, lie);
  };

  return (
    <form onSubmit={submit} className="max-w-lg mx-auto card-surface p-5 md:p-6 space-y-3">
      <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 text-center">
        three things. tick the lie.
      </div>
      {[
        { idx: 0, val: a, set: setA },
        { idx: 1, val: b, set: setB },
        { idx: 2, val: c, set: setC },
      ].map(({ idx, val, set }) => (
        <div
          key={idx}
          className={`flex gap-3 items-start rounded-xl border p-3 transition ${
            lie === idx
              ? "border-rose/60 bg-rose/5"
              : "border-lavender/15 bg-midnight/40"
          }`}
        >
          <button
            type="button"
            onClick={() => setLie(idx)}
            aria-label={`mark statement ${idx + 1} as the lie`}
            className={`shrink-0 mt-1 w-5 h-5 rounded-full border-2 transition flex items-center justify-center ${
              lie === idx ? "border-rose bg-rose/30" : "border-lavender/40"
            }`}
          >
            {lie === idx && (
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: "#F4A7B9", boxShadow: "0 0 8px #F4A7B9" }}
              />
            )}
          </button>
          <textarea
            value={val}
            onChange={(e) => set(e.target.value)}
            rows={2}
            placeholder={`statement ${idx + 1}`}
            maxLength={200}
            className="flex-1 resize-none bg-transparent text-cream placeholder:text-cream/30 outline-none"
          />
        </div>
      ))}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="text-sm text-cream/55 hover:text-cream"
        >
          cancel
        </button>
        <button
          type="submit"
          disabled={!a.trim() || !b.trim() || !c.trim()}
          className="rounded-full px-5 py-2 text-sm font-medium text-midnight disabled:opacity-40 transition hover:scale-[1.02]"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          }}
        >
          send to them
        </button>
      </div>
    </form>
  );
}

// ── Guess ──────────────────────────────────────────────────────────────────

function GuessScreen({
  round,
  onGuess,
}: {
  round: Round;
  onGuess: (idx: number) => void;
}) {
  return (
    <div className="max-w-lg mx-auto">
      <p className="text-center font-serif italic text-cream/75 mb-5">
        three things {authorName(round.prompter).toLowerCase()} wrote. tap the
        one you think is the lie.
      </p>
      <div className="space-y-3">
        {round.statements.map((s, i) => (
          <button
            key={i}
            onClick={() => onGuess(i)}
            className="w-full text-left rounded-xl border border-lavender/15 bg-midnight/40 p-4 hover:border-rose/40 hover:bg-rose/5 transition"
          >
            <div className="flex items-start gap-3">
              <span
                className="shrink-0 mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium text-cream/85"
                style={{
                  border: "1px solid rgba(201,184,232,0.45)",
                  background: "rgba(27,20,56,0.6)",
                }}
              >
                {i + 1}
              </span>
              <p className="font-serif text-cream/95 leading-snug whitespace-pre-wrap">
                {s}
              </p>
            </div>
          </button>
        ))}
      </div>
      <p className="mt-4 text-[10px] uppercase tracking-[0.3em] text-cream/40 text-center">
        no take-backs. trust your instinct.
      </p>
    </div>
  );
}

// ── Reveal ─────────────────────────────────────────────────────────────────

function RevealScreen({
  round,
  author,
  onNext,
  onReveal,
}: {
  round: Round;
  author: Author;
  onNext: () => void;
  onReveal: (text: string) => void;
}) {
  const correct = round.guessIndex === round.lieIndex;
  const isGuesser = author === round.guesser;
  const isPrompter = author === round.prompter;
  const [draft, setDraft] = useState(round.reveal ?? "");
  const [editing, setEditing] = useState(false);

  const line = correct
    ? isGuesser
      ? "you found the lie."
      : `${authorName(round.guesser).toLowerCase()} saw right through it.`
    : isGuesser
    ? "not this time — that one was true."
    : `${authorName(round.guesser).toLowerCase()} fell for it.`;

  return (
    <div className="max-w-lg mx-auto">
      <div className="text-center mb-5">
        <div
          className="font-serif text-2xl"
          style={{
            color: correct ? "#F2C75C" : "#C9B8E8",
            textShadow: correct ? "0 0 18px rgba(242,199,92,0.55)" : "none",
          }}
        >
          {line}
        </div>
      </div>

      <div className="space-y-3">
        {round.statements.map((s, i) => {
          const isLie = i === round.lieIndex;
          const wasGuess = i === round.guessIndex;
          return (
            <div
              key={i}
              className="rounded-xl border p-4"
              style={{
                borderColor: isLie
                  ? "rgba(244,167,185,0.6)"
                  : "rgba(201,184,232,0.18)",
                background: isLie
                  ? "rgba(244,167,185,0.08)"
                  : "rgba(27,20,56,0.4)",
              }}
            >
              <div className="flex items-start gap-3">
                <span
                  className="shrink-0 mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium"
                  style={{
                    background: isLie ? "#F4A7B9" : "rgba(27,20,56,0.6)",
                    color: isLie ? "#1B1438" : "#FFF6EC",
                    border: isLie ? "none" : "1px solid rgba(201,184,232,0.45)",
                  }}
                >
                  {isLie ? "✦" : i + 1}
                </span>
                <div className="flex-1">
                  <p className="font-serif text-cream/95 whitespace-pre-wrap leading-snug">
                    {s}
                  </p>
                  <div className="mt-1 flex gap-2 text-[10px] uppercase tracking-[0.25em]">
                    {isLie && <span className="text-rose">the lie</span>}
                    {wasGuess && (
                      <span className="text-cream/55">
                        ← {authorName(round.guesser).toLowerCase()}'s guess
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Prompter can add a small note explaining the lie. */}
      {isPrompter && (editing || !round.reveal) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onReveal(draft.trim());
            setEditing(false);
          }}
          className="mt-4"
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            placeholder="add a small story behind it (optional)"
            maxLength={200}
            className="w-full bg-midnight/40 border border-lavender/15 rounded-xl p-3 text-cream placeholder:text-cream/30 outline-none focus:border-rose/40 transition resize-none text-sm"
          />
          <div className="flex justify-end mt-2">
            <button
              type="submit"
              disabled={!draft.trim()}
              className="rounded-full px-4 py-1.5 text-xs font-medium text-midnight disabled:opacity-40"
              style={{ background: "#C9B8E8" }}
            >
              save note
            </button>
          </div>
        </form>
      )}
      {round.reveal && !editing && (
        <div className="mt-4 rounded-xl bg-midnight/40 border border-lavender/15 p-3 text-sm">
          <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/70 mb-1">
            a small story
          </div>
          <p className="font-serif italic text-cream/90">{round.reveal}</p>
          {isPrompter && (
            <button
              onClick={() => setEditing(true)}
              className="mt-1 text-[10px] text-cream/45 hover:text-rose"
            >
              edit
            </button>
          )}
        </div>
      )}

      <div className="mt-6 text-center">
        <button
          onClick={onNext}
          className="rounded-full px-5 py-2 text-sm font-medium text-midnight"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          }}
        >
          next round
        </button>
      </div>
    </div>
  );
}

// ── Waiting ────────────────────────────────────────────────────────────────

function WaitingScreen({ line, sub }: { line: string; sub: string }) {
  return (
    <div className="text-center py-10 max-w-md mx-auto">
      <div className="text-3xl text-lavender/70 mb-3 animate-breathe">✶</div>
      <p className="font-serif text-cream/85 text-lg">{line}</p>
      <p className="mt-2 text-cream/55 text-sm">{sub}</p>
    </div>
  );
}

// ── History ────────────────────────────────────────────────────────────────

function History({ rounds }: { rounds: Round[] }) {
  return (
    <details className="mt-10 max-w-lg mx-auto">
      <summary className="cursor-pointer text-xs uppercase tracking-[0.3em] text-lavender/80 text-center list-none">
        ✦ {rounds.length} past round{rounds.length === 1 ? "" : "s"}
      </summary>
      <ul className="mt-4 space-y-3">
        {rounds.map((r) => {
          const correct = r.guessIndex === r.lieIndex;
          return (
            <li
              key={r.id}
              className="rounded-xl bg-midnight/40 border border-lavender/10 p-3 text-sm"
            >
              <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.25em]">
                <span className="text-cream/55">
                  {authorName(r.prompter).toLowerCase()} → {authorName(r.guesser).toLowerCase()}
                </span>
                <span style={{ color: correct ? "#F2C75C" : "#C9B8E8" }}>
                  {correct ? "guessed right" : "fell for it"}
                </span>
              </div>
              <div className="mt-2 text-cream/85 font-serif italic">
                the lie: <span className="text-rose">{r.statements[r.lieIndex]}</span>
              </div>
              {r.reveal && (
                <div className="mt-1 text-cream/65 text-xs">— {r.reveal}</div>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
