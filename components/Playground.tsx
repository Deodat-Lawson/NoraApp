"use client";

// The Playground — the light-hearted half of the app. Re-imagined as a bento
// dashboard of games:
//   • a "Next up" featured card that surfaces the game most worth your time
//     right now (your turn in a live game ◊ your partner waiting ◊ etc.)
//   • a grid of tiles, each with live status, score, and last-activity hint
//   • clicking a tile opens that game with a small "back to dashboard" header
//
// All status detection is read-only — every game still owns its own state.

import { useEffect, useMemo, useState } from "react";
import { useT } from "@/lib/i18n";
import { readLatest } from "@/lib/sync";
import { RoomShell } from "./RoomShell";
import {
  todayISO,
  useAuthor,
  useCoupons,
  useDailyAnswers,
  useDateIdeas,
  useQuizAttempts,
  useQuizQuestions,
  useScratches,
  type Author,
} from "@/lib/store";
import { ConstellationConnect } from "./play/ConstellationConnect";
import { Coupons } from "./play/Coupons";
import { DailyQuestion } from "./play/DailyQuestion";
import { DateJar } from "./play/DateJar";
import { Quiz } from "./play/Quiz";
import { ScratchCardRoom } from "./play/ScratchCard";
import { SkyPainter } from "./play/SkyPainter";
import { StarMiner } from "./play/StarMiner";
import { TicTacToe } from "./play/TicTacToe";
import { TwoTruths } from "./play/TwoTruths";

type Game =
  | "skypainter"
  | "tictactoe"
  | "connect"
  | "starminer"
  | "twotruths"
  | "quiz"
  | "daily"
  | "jar"
  | "coupons"
  | "scratch";

type Group = "live" | "async" | "gifts";

type Tile = {
  id: Game;
  // i18n key prefix — .title / .tag / .desc are appended
  i18n: string;
  symbol: string;
  group: Group;
  live?: boolean;
  accent: string;
};

const TILES: Tile[] = [
  { id: "skypainter", i18n: "play.game.skypainter", symbol: "✦", group: "live", live: true, accent: "#FFD3A5" },
  { id: "starminer",  i18n: "play.game.starminer",  symbol: "⛏", group: "live", live: true, accent: "#F2C75C" },
  { id: "connect",    i18n: "play.game.connect",    symbol: "✷", group: "live", live: true, accent: "#F2C75C" },
  { id: "tictactoe",  i18n: "play.game.tictactoe",  symbol: "✕", group: "live", live: true, accent: "#C9B8E8" },
  { id: "daily",      i18n: "play.game.daily",      symbol: "✺", group: "async",            accent: "#FFD3A5" },
  { id: "twotruths",  i18n: "play.game.twotruths",  symbol: "✶", group: "async",            accent: "#F4A7B9" },
  { id: "quiz",       i18n: "play.game.quiz",       symbol: "?", group: "async",            accent: "#C9B8E8" },
  { id: "jar",        i18n: "play.game.jar",        symbol: "✶", group: "async",            accent: "#FFD3A5" },
  { id: "coupons",    i18n: "play.game.coupons",    symbol: "✤", group: "gifts",            accent: "#F4A7B9" },
  { id: "scratch",    i18n: "play.game.scratch",    symbol: "✧", group: "gifts",            accent: "#F2C75C" },
];

export function Playground() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState<Game | null>(null);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="script text-2xl" style={{ color: "var(--paper-light)" }}>
          playground…
        </p>
      </main>
    );
  }

  if (open) {
    return (
      <main className="relative min-h-screen pt-2 pb-28 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <GameView game={open} onBack={() => setOpen(null)} />
        </div>
      </main>
    );
  }

  return (
    <RoomShell
      roomNumber="03"
      eyebrow={{ en: "your move, then mine", zh: "你走一步，我走一步" }}
      title={{ en: "Slow Games", zh: "慢慢游戏" }}
      invitation={{ en: "your move", zh: "该你了" }}
      maxWidth={1200}
    >
      <Dashboard onOpen={setOpen} />
    </RoomShell>
  );
}

// ── Dashboard ──────────────────────────────────────────────────────────────

function Dashboard({ onOpen }: { onOpen: (g: Game) => void }) {
  const [author] = useAuthor();
  const t = useT();
  const statuses = useAllStatuses(author);

  // Suggest the most urgent thing: an "your-turn" live game beats a "fresh"
  // async beats anything. Falls back to the most recent activity.
  const featured = useMemo(() => {
    const priority = (s: GameStatus) =>
      s.state === "your-turn"
        ? 0
        : s.state === "their-turn"
        ? 1
        : s.state === "fresh"
        ? 2
        : s.state === "in-progress"
        ? 3
        : 4;
    let best: { tile: Tile; status: GameStatus } | null = null;
    for (const tile of TILES) {
      const status = statuses[tile.id];
      if (!status) continue;
      if (!best || priority(status) < priority(best.status)) {
        best = { tile, status };
      } else if (
        priority(status) === priority(best.status) &&
        (status.lastActivity ?? 0) > (best.status.lastActivity ?? 0)
      ) {
        best = { tile, status };
      }
    }
    return best;
  }, [statuses]);

  const byGroup = useMemo(() => {
    const out: Record<Group, Tile[]> = { live: [], async: [], gifts: [] };
    for (const t of TILES) out[t.group].push(t);
    return out;
  }, []);

  return (
    <>
      <p
        className="text-center mb-10"
        style={{
          fontFamily: "var(--display)",
          fontStyle: "italic",
          color: "#f7ecd2cc",
          maxWidth: 520,
          margin: "0 auto 40px",
        }}
      >
        {t("play.subtitle")}
      </p>

      {featured && (
        <FeaturedCard
          tile={featured.tile}
          status={featured.status}
          onOpen={() => onOpen(featured.tile.id)}
        />
      )}

      <Section
        title={t("play.section.live.title")}
        subtitle={t("play.section.live.sub")}
      >
        <TileGrid tiles={byGroup.live} statuses={statuses} onOpen={onOpen} />
      </Section>

      <Section
        title={t("play.section.async.title")}
        subtitle={t("play.section.async.sub")}
      >
        <TileGrid tiles={byGroup.async} statuses={statuses} onOpen={onOpen} />
      </Section>

      <Section
        title={t("play.section.gifts.title")}
        subtitle={t("play.section.gifts.sub")}
      >
        <TileGrid tiles={byGroup.gifts} statuses={statuses} onOpen={onOpen} />
      </Section>

      <footer className="mt-16 text-center text-cream/45 text-xs uppercase tracking-[0.4em]">
        ✦ · ✶ · ✦
      </footer>
    </>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12">
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="font-serif text-xl md:text-2xl text-cream">{title}</h2>
        <span className="text-[10px] uppercase tracking-[0.3em] text-cream/50">
          {subtitle}
        </span>
      </div>
      {children}
    </section>
  );
}

function TileGrid({
  tiles,
  statuses,
  onOpen,
}: {
  tiles: Tile[];
  statuses: Record<Game, GameStatus>;
  onOpen: (g: Game) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
      {tiles.map((t) => (
        <GameTile
          key={t.id}
          tile={t}
          status={statuses[t.id]}
          onOpen={() => onOpen(t.id)}
        />
      ))}
    </div>
  );
}

// ── Tile ───────────────────────────────────────────────────────────────────

function GameTile({
  tile,
  status,
  onOpen,
}: {
  tile: Tile;
  status: GameStatus;
  onOpen: () => void;
}) {
  const t = useT();
  // The i18n keys are templated — typed as plain string here so dynamic key
  // lookup is allowed. The translator falls back gracefully if a key is missing.
  const tt = t as unknown as (key: string, vars?: Record<string, string | number>) => string;
  const title = tt(`${tile.i18n}.title`);
  const tagline = tt(`${tile.i18n}.tag`);
  const description = tt(`${tile.i18n}.desc`);
  return (
    <button
      onClick={onOpen}
      className="group relative card-surface text-left p-5 transition hover:scale-[1.015] hover:border-rose/30 overflow-hidden"
      style={{
        borderColor:
          status.state === "your-turn"
            ? "rgba(242,199,92,0.55)"
            : status.state === "their-turn"
            ? `${tile.accent}55`
            : `${tile.accent}22`,
        boxShadow:
          status.state === "your-turn"
            ? "0 0 28px rgba(242,199,92,0.3)"
            : "none",
      }}
    >
      {/* Corner glow */}
      <div
        className="absolute -top-10 -right-10 w-28 h-28 rounded-full pointer-events-none opacity-50 transition group-hover:opacity-80"
        style={{
          background: `radial-gradient(circle, ${tile.accent}55 0%, transparent 70%)`,
          filter: "blur(6px)",
        }}
        aria-hidden
      />

      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div
            className="text-2xl shrink-0"
            style={{
              color: tile.accent,
              filter: `drop-shadow(0 0 10px ${tile.accent}aa)`,
            }}
          >
            {tile.symbol}
          </div>
          <StatusChip status={status} live={tile.live} />
        </div>

        <h3 className="mt-3 font-serif text-lg text-cream leading-tight">
          {title}
        </h3>
        <p className="mt-0.5 text-xs uppercase tracking-[0.25em] text-cream/55">
          {tagline}
        </p>
        <p className="mt-3 text-sm text-cream/75 line-clamp-2">
          {description}
        </p>

        {/* Bottom row: detail (score, ago, etc.) + arrow */}
        <div className="mt-4 flex items-center justify-between text-xs">
          <span className="text-cream/60">{status.detail ?? " "}</span>
          <span
            className="text-cream/45 group-hover:text-rose transition"
            aria-hidden
          >
            {t("play.tile.open")}
          </span>
        </div>
      </div>
    </button>
  );
}

function StatusChip({
  status,
  live,
}: {
  status: GameStatus;
  live?: boolean;
}) {
  const t = useT();
  // "Live" badge alone if game is real-time and currently idle, otherwise
  // show whatever state pip is most useful.
  if (status.state === "your-turn") {
    return (
      <span
        className="text-[9px] uppercase tracking-[0.25em] px-2 py-0.5 rounded-full font-medium"
        style={{
          background: "rgba(242,199,92,0.22)",
          color: "#F2C75C",
          boxShadow: "0 0 14px rgba(242,199,92,0.4)",
        }}
      >
        {t("play.status.yourTurn")}
      </span>
    );
  }
  if (status.state === "their-turn") {
    return (
      <span
        className="text-[9px] uppercase tracking-[0.25em] px-2 py-0.5 rounded-full"
        style={{
          background: "rgba(244,167,185,0.18)",
          color: "#F4A7B9",
        }}
      >
        {t("play.status.theirTurn")}
      </span>
    );
  }
  if (status.state === "fresh") {
    return (
      <span
        className="text-[9px] uppercase tracking-[0.25em] px-2 py-0.5 rounded-full"
        style={{
          background: "rgba(244,167,185,0.18)",
          color: "#F4A7B9",
        }}
      >
        {t("play.status.new")}
      </span>
    );
  }
  if (status.state === "in-progress") {
    return (
      <span
        className="text-[9px] uppercase tracking-[0.25em] px-2 py-0.5 rounded-full"
        style={{
          background: "rgba(201,184,232,0.18)",
          color: "#C9B8E8",
        }}
      >
        {t("play.status.ongoing")}
      </span>
    );
  }
  if (live) {
    return (
      <span
        className="text-[9px] uppercase tracking-[0.25em] px-2 py-0.5 rounded-full"
        style={{
          background: "rgba(242,199,92,0.16)",
          color: "#F2C75C",
        }}
      >
        {t("play.status.live")}
      </span>
    );
  }
  return null;
}

// ── Featured "next up" ─────────────────────────────────────────────────────

function FeaturedCard({
  tile,
  status,
  onOpen,
}: {
  tile: Tile;
  status: GameStatus;
  onOpen: () => void;
}) {
  const t = useT();
  const tt = t as unknown as (key: string, vars?: Record<string, string | number>) => string;
  const label = tt(`${tile.i18n}.title`);
  const cta =
    status.state === "your-turn"
      ? t("play.featured.cta.yourTurn")
      : status.state === "their-turn"
      ? t("play.featured.cta.theirTurn")
      : status.state === "fresh"
      ? t("play.featured.cta.fresh")
      : status.state === "in-progress"
      ? t("play.featured.cta.inProgress")
      : t("play.featured.cta.idle");
  const headlineKey =
    status.state === "your-turn"
      ? "play.featured.headline.yourTurn"
      : status.state === "their-turn"
      ? "play.featured.headline.theirTurn"
      : status.state === "fresh"
      ? "play.featured.headline.fresh"
      : status.state === "in-progress"
      ? "play.featured.headline.inProgress"
      : "play.featured.headline.idle";
  const headline = tt(headlineKey, { label: label.toLowerCase() });
  return (
    <section
      className="relative card-surface p-4 sm:p-6 md:p-7 overflow-hidden animate-fade-in"
      style={{
        borderColor:
          status.state === "your-turn"
            ? "rgba(242,199,92,0.55)"
            : `${tile.accent}55`,
        boxShadow:
          status.state === "your-turn"
            ? "0 0 50px rgba(242,199,92,0.3)"
            : `0 0 40px ${tile.accent}33`,
      }}
    >
      <div
        className="absolute -top-16 -right-16 w-48 h-48 rounded-full pointer-events-none opacity-60"
        style={{
          background: `radial-gradient(circle, ${tile.accent}77 0%, transparent 70%)`,
          filter: "blur(10px)",
        }}
        aria-hidden
      />
      <div className="relative flex flex-wrap items-center gap-3 sm:gap-5">
        <div
          className="shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center text-2xl sm:text-3xl"
          style={{
            background: `radial-gradient(circle, ${tile.accent}66 0%, ${tile.accent}11 70%, transparent 100%)`,
            color: tile.accent,
            filter: `drop-shadow(0 0 14px ${tile.accent})`,
          }}
        >
          {tile.symbol}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] uppercase tracking-[0.3em] sm:tracking-[0.4em] text-gold/90">
            {t("play.nextUp")}
          </div>
          <h2 className="mt-1 font-serif text-cream text-xl sm:text-2xl md:text-3xl">
            {headline}
          </h2>
          {status.detail && (
            <p className="mt-1 text-sm text-cream/70">{status.detail}</p>
          )}
        </div>
        <button
          onClick={onOpen}
          className="w-full sm:w-auto sm:ml-auto rounded-full px-5 sm:px-6 py-3 text-sm font-medium text-midnight transition hover:scale-[1.03]"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
            boxShadow: "0 0 24px rgba(244,167,185,0.4)",
          }}
        >
          {cta}
        </button>
      </div>
    </section>
  );
}

// ── Game view (one open game + a back button) ─────────────────────────────

function GameView({ game, onBack }: { game: Game; onBack: () => void }) {
  const tile = TILES.find((tt) => tt.id === game)!;
  const t = useT();
  const tt = t as unknown as (key: string, vars?: Record<string, string | number>) => string;
  const tagline = tt(`${tile.i18n}.tag`);
  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-8">
        <button
          onClick={onBack}
          className="group inline-flex items-center gap-2 text-sm text-cream/65 hover:text-cream transition"
        >
          <span
            className="inline-block transition group-hover:-translate-x-0.5"
            aria-hidden
          >
            ←
          </span>
          {t("play.allGames")}
        </button>
        <div className="text-[10px] uppercase tracking-[0.4em] text-cream/45">
          {tagline}
        </div>
      </div>

      <div key={game}>
        {game === "skypainter" && <SkyPainter />}
        {game === "starminer" && <StarMiner />}
        {game === "connect" && <ConstellationConnect />}
        {game === "tictactoe" && <TicTacToe />}
        {game === "twotruths" && <TwoTruths />}
        {game === "quiz" && <Quiz />}
        {game === "daily" && <DailyQuestion />}
        {game === "jar" && <DateJar />}
        {game === "coupons" && <Coupons />}
        {game === "scratch" && <ScratchCardRoom />}
      </div>
    </div>
  );
}

// ── Status engine ──────────────────────────────────────────────────────────
// Lightweight, read-only inspection of each game's stored state. None of these
// mutate — they exist purely to drive the dashboard.

type StatusState =
  | "your-turn"
  | "their-turn"
  | "in-progress"
  | "fresh"
  | "idle";

type GameStatus = {
  state: StatusState;
  detail?: string;
  lastActivity?: number;
};

function useAllStatuses(author: Author): Record<Game, GameStatus> {
  // Re-read on every render — these are cheap localStorage reads — but rerender
  // when the data the dashboard already subscribes to changes (coupons, quiz,
  // etc.) plus a heartbeat so live channels are picked up too.
  const [, setTick] = useState(0);
  useEffect(() => {
    const onChange = () => setTick((x) => x + 1);
    window.addEventListener("uos:change", onChange);
    window.addEventListener("storage", onChange);
    const interval = window.setInterval(() => setTick((x) => x + 1), 6000);
    return () => {
      window.removeEventListener("uos:change", onChange);
      window.removeEventListener("storage", onChange);
      window.clearInterval(interval);
    };
  }, []);

  // Pull stores the dashboard would have to read anyway.
  const coupons = useCoupons();
  const questions = useQuizQuestions();
  const attempts = useQuizAttempts();
  const ideas = useDateIdeas();
  const scratches = useScratches();
  const dailyAnswers = useDailyAnswers();
  const partner: Author = author === "you" ? "her" : "you";

  return useMemo<Record<Game, GameStatus>>(() => {
    return {
      skypainter: liveTurnStatus("sky-painter", author),
      starminer: starMinerStatus(author),
      connect: connectStatus(author),
      tictactoe: ticTacToeStatus(author),
      twotruths: twoTruthsStatus(author),
      quiz: quizStatus(questions, attempts, author, partner),
      daily: dailyQuestionStatus(dailyAnswers, author, partner),
      jar: jarStatus(ideas),
      coupons: couponsStatus(coupons, author, partner),
      scratch: scratchStatus(scratches),
    };
  // attempts/coupons/etc. cover the rerender for those games; the tick covers live ones.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [author, partner, coupons, questions, attempts, ideas, scratches, dailyAnswers]);
}

// ── Live channel status helpers ────────────────────────────────────────────

function ago(ms: number | undefined | null): string {
  if (!ms) return "";
  const diff = Date.now() - ms;
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

// Generic "live game with .turn = Author and a winner" inspector. Used by
// Connect 4 and TwoTruths (which also has phase semantics, so we treat that
// separately below).
function liveTurnStatus(topic: string, author: Author): GameStatus {
  const msg = readLatest<{
    turn?: Author;
    winner?: unknown;
    lastMoveAt?: number;
    startedAt?: number;
    scoreX?: number;
    scoreO?: number;
    scoreYou?: number;
    scoreHer?: number;
    xAuthor?: Author | null;
    oAuthor?: Author | null;
  }>(topic);
  if (!msg?.data) return { state: "idle" };
  const data = msg.data;
  const last = data.lastMoveAt || msg.at;
  if (data.winner) {
    return {
      state: "in-progress",
      detail: `round just ended · ${ago(last)}`,
      lastActivity: last,
    };
  }
  if (data.turn === author) {
    return {
      state: "your-turn",
      detail: `your move · since ${ago(last)}`,
      lastActivity: last,
    };
  }
  if (data.turn) {
    return {
      state: "their-turn",
      detail: `their move · since ${ago(last)}`,
      lastActivity: last,
    };
  }
  return { state: "idle", lastActivity: last };
}

function connectStatus(author: Author): GameStatus {
  const msg = readLatest<{
    board?: unknown[];
    turn?: Author;
    winner?: unknown;
    lastMoveAt?: number;
    scoreYou?: number;
    scoreHer?: number;
  }>("constellation-connect");
  if (!msg?.data || !msg.data.board) return { state: "idle" };
  const data = msg.data;
  const last = data.lastMoveAt || msg.at;
  const score = `${data.scoreYou ?? 0} – ${data.scoreHer ?? 0}`;
  if (data.winner) {
    return {
      state: "in-progress",
      detail: `last round just ended · ${score}`,
      lastActivity: last,
    };
  }
  const anyMove = (data.board as Array<unknown>).some((c) => c != null);
  if (!anyMove) {
    return { state: "idle", detail: `score ${score}` };
  }
  if (data.turn === author) {
    return {
      state: "your-turn",
      detail: `${score} · drop a star`,
      lastActivity: last,
    };
  }
  return {
    state: "their-turn",
    detail: `${score} · waiting on them`,
    lastActivity: last,
  };
}

function ticTacToeStatus(author: Author): GameStatus {
  const msg = readLatest<{
    board?: unknown[];
    turn?: "X" | "O";
    winner?: unknown;
    xAuthor?: Author | null;
    oAuthor?: Author | null;
    lastMoveAt?: number;
    scoreX?: number;
    scoreO?: number;
    scoreDraw?: number;
  }>("tic-tac-toe");
  if (!msg?.data) return { state: "idle" };
  const d = msg.data;
  const last = d.lastMoveAt || msg.at;
  const myMark: "X" | "O" | null =
    d.xAuthor === author ? "X" : d.oAuthor === author ? "O" : null;
  const total = (d.scoreX ?? 0) + (d.scoreO ?? 0) + (d.scoreDraw ?? 0);
  const score = total > 0 ? `${d.scoreX ?? 0}–${d.scoreO ?? 0}` : null;
  if (d.winner) {
    return {
      state: "in-progress",
      detail: score ? `last round just ended · ${score}` : "round just ended",
      lastActivity: last,
    };
  }
  if (myMark && d.turn === myMark) {
    return {
      state: "your-turn",
      detail: score ? `your move · ${score}` : "your move",
      lastActivity: last,
    };
  }
  if (myMark && d.turn !== myMark) {
    return {
      state: "their-turn",
      detail: score ? `their move · ${score}` : "their move",
      lastActivity: last,
    };
  }
  return { state: "idle", detail: score ? `score ${score}` : undefined };
}

function twoTruthsStatus(author: Author): GameStatus {
  const msg = readLatest<{
    phase?: string;
    current?: { prompter?: Author; guesser?: Author; composedAt?: number } | null;
    scoreYou?: number;
    scoreHer?: number;
    round?: number;
  }>("two-truths");
  const score = msg?.data
    ? `${msg.data.scoreYou ?? 0}–${msg.data.scoreHer ?? 0}`
    : "0–0";
  const phase = msg?.data?.phase;
  const last = msg?.data?.current?.composedAt || msg?.at;
  if (phase === "composing" && msg?.data?.current) {
    if (msg.data.current.prompter === author) {
      return {
        state: "your-turn",
        detail: `you're writing · ${score}`,
        lastActivity: last,
      };
    }
    return {
      state: "their-turn",
      detail: `they're writing · ${score}`,
      lastActivity: last,
    };
  }
  if (phase === "guessing" && msg?.data?.current) {
    if (msg.data.current.guesser === author) {
      return {
        state: "your-turn",
        detail: `your guess · ${score}`,
        lastActivity: last,
      };
    }
    return {
      state: "their-turn",
      detail: `they're guessing · ${score}`,
      lastActivity: last,
    };
  }
  if (phase === "revealed") {
    return {
      state: "in-progress",
      detail: `round revealed · ${score}`,
      lastActivity: last,
    };
  }
  // idle — surface as "fresh" only if you've never played; otherwise plain idle.
  if ((msg?.data?.round ?? 0) === 0) {
    return { state: "fresh", detail: "no rounds yet · try one" };
  }
  return { state: "idle", detail: `score ${score}` };
}

function quizStatus(
  questions: Array<{ about: Author; createdAt: number }>,
  attempts: Array<{ about: Author; taker: Author; takenAt: number }>,
  author: Author,
  partner: Author
): GameStatus {
  // Questions you can take (about your partner) you haven't taken yet count as
  // "your turn" — there's something to do.
  const aboutPartner = questions.filter((q) => q.about === partner);
  const aboutMe = questions.filter((q) => q.about === author);
  const myLastTake = attempts
    .filter((a) => a.taker === author)
    .sort((a, b) => b.takenAt - a.takenAt)[0];
  const newSincePartnerLastTook = aboutMe.some((q) => {
    const partnerLast = attempts
      .filter((a) => a.taker === partner && a.about === author)
      .sort((x, y) => y.takenAt - x.takenAt)[0];
    return !partnerLast || q.createdAt > partnerLast.takenAt;
  });
  if (aboutPartner.length === 0 && aboutMe.length === 0) {
    return { state: "fresh", detail: "no questions yet · write the first" };
  }
  if (aboutPartner.length >= 3 && (!myLastTake || aboutPartner.some((q) => q.createdAt > myLastTake.takenAt))) {
    return {
      state: "your-turn",
      detail: `${aboutPartner.length} questions waiting for you`,
    };
  }
  if (newSincePartnerLastTook) {
    return {
      state: "their-turn",
      detail: "they have new questions to take",
    };
  }
  return {
    state: "idle",
    detail: `${questions.length} questions in play`,
  };
}

function jarStatus(ideas: Array<{ author: string | Author }>): GameStatus {
  if (ideas.length === 0) {
    return { state: "fresh", detail: "drop the first idea" };
  }
  return {
    state: "idle",
    detail: `${ideas.length} idea${ideas.length === 1 ? "" : "s"} in the jar`,
  };
}

function couponsStatus(
  coupons: Array<{ from: Author; redeemed: boolean; expiresOn?: string; createdAt: number }>,
  author: Author,
  partner: Author
): GameStatus {
  const forMe = coupons.filter(
    (c) =>
      c.from === partner &&
      !c.redeemed &&
      (!c.expiresOn || new Date(c.expiresOn + "T23:59:59") >= new Date())
  );
  if (forMe.length > 0) {
    return {
      state: "your-turn",
      detail: `${forMe.length} for you to redeem`,
      lastActivity: Math.max(...forMe.map((c) => c.createdAt)),
    };
  }
  const sent = coupons.filter((c) => c.from === author);
  if (sent.length === 0) {
    return { state: "fresh", detail: "issue your first" };
  }
  return {
    state: "idle",
    detail: `${sent.length} you've sent`,
  };
}

function starMinerStatus(author: Author): GameStatus {
  const msg = readLatest<{
    phase?: "lobby" | "playing" | "results";
    endsAt?: number;
    totalYou?: number;
    totalHer?: number;
    scoreYou?: number;
    scoreHer?: number;
    round?: number;
  }>("star-miner");
  if (!msg?.data) {
    return { state: "fresh", detail: "first round is on the house" };
  }
  const d = msg.data;
  const mine = author === "you" ? d.totalYou ?? 0 : d.totalHer ?? 0;
  const theirs = author === "you" ? d.totalHer ?? 0 : d.totalYou ?? 0;
  const tally = `lifetime ${mine} – ${theirs}`;
  if (d.phase === "playing") {
    const left = Math.max(0, Math.ceil(((d.endsAt ?? 0) - Date.now()) / 1000));
    return {
      state: "in-progress",
      detail: `live · ${left}s left`,
      lastActivity: Date.now(),
    };
  }
  if (d.phase === "results") {
    return {
      state: "in-progress",
      detail: `last round ended · ${tally}`,
      lastActivity: msg.at,
    };
  }
  if ((d.round ?? 0) === 0) {
    return { state: "fresh", detail: "first round is on the house" };
  }
  return { state: "idle", detail: tally };
}

function dailyQuestionStatus(
  answers: Record<string, { you?: { at: number }; her?: { at: number } }>,
  author: Author,
  partner: Author
): GameStatus {
  const today = todayISO();
  const todayAnswers = answers[today] ?? {};
  const mine = todayAnswers[author];
  const theirs = todayAnswers[partner];
  if (!mine && !theirs) {
    return { state: "fresh", detail: "today's question is up" };
  }
  if (!mine) {
    return {
      state: "your-turn",
      detail: "they answered — your turn",
      lastActivity: theirs?.at,
    };
  }
  if (!theirs) {
    return {
      state: "their-turn",
      detail: "waiting on their answer",
      lastActivity: mine.at,
    };
  }
  return {
    state: "in-progress",
    detail: "both answered today",
    lastActivity: Math.max(mine.at, theirs.at),
  };
}

function scratchStatus(scratches: Array<{ at: number }>): GameStatus {
  if (scratches.length === 0) {
    return { state: "fresh", detail: "tap to scratch your first" };
  }
  const last = scratches[0]?.at;
  return {
    state: "idle",
    detail: `last scratched ${ago(last)}`,
    lastActivity: last,
  };
}
