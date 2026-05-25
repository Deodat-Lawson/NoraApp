"use client";

// Star Miner. A competitive, real-time gold-miner game themed for the sky:
// each player has their own canvas, a swinging hook, and a field of glowing
// stars and gems to grab. Coins earned are spent at the shop — on self-buffs
// (faster claw, magnet, double score) or sabotage (slow their claw, fog their
// view, drop a bomb in their field). 60-second rounds, lifetime tally.
//
// Sync model: a single channel carries the round metadata (phase, timing,
// per-player score, lifetime totals) plus an append-only effect log. Each
// client renders its own field locally; only the shared state and effect
// casts cross the wire.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playChime } from "@/lib/sound";
import { readLatest, useChannel } from "@/lib/sync";
import { authorName, useAuthor, useSettings, type Author } from "@/lib/store";

// ── Constants ─────────────────────────────────────────────────────────────

const W = 720;
const H = 460;
const ANCHOR_X = W / 2;
const ANCHOR_Y = 40;
const SWING_MIN = -Math.PI / 2.4;
const SWING_MAX = Math.PI / 2.4;
const SWING_SPEED_BASE = 1.4; // rad/s
const DROP_SPEED_BASE = 380;  // px/s
const RETRIEVE_SPEED_BASE = 280; // px/s
const ROUND_SECONDS = 60;

const TOPIC = "star-miner";

type ItemKind =
  | "gold-large"
  | "gold-small"
  | "coin"
  | "rose-gem"
  | "lavender-crystal"
  | "mystery"
  | "rock"
  | "bomb";

type Item = {
  id: string;
  kind: ItemKind;
  x: number;
  y: number;
  // For mystery items: actual reward decided at grab time. -1 means unrevealed.
  resolvedValue?: number;
  grabbed: boolean;
};

type ItemSpec = {
  value: number;
  weightMul: number; // > 1 = slower retrieve
  radius: number;
  color: string;
  glow: string;
  rarity: number;
  label: string;
};

const SPECS: Record<ItemKind, ItemSpec> = {
  "gold-large":       { value: 260, weightMul: 2.6, radius: 24, color: "#F2C75C", glow: "rgba(242,199,92,0.9)",   rarity: 0.06, label: "gold star" },
  "gold-small":       { value: 60,  weightMul: 1.0, radius: 12, color: "#FFD3A5", glow: "rgba(255,211,165,0.85)", rarity: 0.20, label: "small star" },
  "coin":             { value: 35,  weightMul: 0.6, radius: 14, color: "#E89A2C", glow: "rgba(255,184,77,0.9)",   rarity: 0.30, label: "coin" },
  "rose-gem":         { value: 140, weightMul: 0.9, radius: 16, color: "#F4A7B9", glow: "rgba(244,167,185,0.85)", rarity: 0.14, label: "rose gem" },
  "lavender-crystal": { value: 90,  weightMul: 1.2, radius: 15, color: "#C9B8E8", glow: "rgba(201,184,232,0.85)", rarity: 0.16, label: "lavender shard" },
  "mystery":          { value: 0,   weightMul: 1.4, radius: 18, color: "#FFF6EC", glow: "rgba(255,246,236,0.9)",  rarity: 0.05, label: "mystery" },
  "rock":             { value: 8,   weightMul: 3.6, radius: 22, color: "#6B5B95", glow: "rgba(107,91,149,0.7)",   rarity: 0.19, label: "rock" },
  "bomb":             { value: -120, weightMul: 1.8, radius: 18, color: "#8A2B3E", glow: "rgba(244,80,90,0.85)",  rarity: 0,    label: "bomb" },
};

// ── Effects ───────────────────────────────────────────────────────────────

type EffectKind =
  | "speed-claw"
  | "double-next"
  | "magnet"
  | "extend-time"
  | "slow-them"
  | "fog-them"
  | "shake-them"
  | "bomb-them";

type ShopItem = {
  kind: EffectKind;
  cost: number;
  label: string;
  description: string;
  durationMs: number;     // for timed effects
  target: "self" | "opponent";
  icon: string;
};

const SHOP: ShopItem[] = [
  { kind: "speed-claw",  cost: 100, label: "Speed Claw",  description: "+50% claw speed for 10s",   durationMs: 10_000, target: "self",     icon: "⟿" },
  { kind: "magnet",      cost: 150, label: "Magnet",      description: "small items drift to your hook",  durationMs: 12_000, target: "self",     icon: "◎" },
  { kind: "double-next", cost: 80,  label: "Double Next", description: "next grab is worth 2×",      durationMs: 60_000, target: "self",     icon: "×2" },
  { kind: "extend-time", cost: 220, label: "Stretch Time",description: "+10 seconds to the round",   durationMs: 0,      target: "self",     icon: "+s" },
  { kind: "slow-them",   cost: 120, label: "Slow Them",   description: "their claw at 60% speed, 10s",durationMs: 10_000, target: "opponent", icon: "↺" },
  { kind: "shake-them",  cost: 90,  label: "Shake View",  description: "jitter their view, 6s",      durationMs: 6_000,  target: "opponent", icon: "≋" },
  { kind: "fog-them",    cost: 110, label: "Sky Fog",     description: "dim their field, 8s",        durationMs: 8_000,  target: "opponent", icon: "☁" },
  { kind: "bomb-them",   cost: 160, label: "Drop a Bomb", description: "plant a bomb in their field",durationMs: 0,      target: "opponent", icon: "✺" },
];

// ── Shared state ──────────────────────────────────────────────────────────

type Phase = "lobby" | "playing" | "results";

type EffectCast = {
  id: string;
  from: Author;
  to: Author;
  kind: EffectKind;
  at: number;
};

type SharedState = {
  phase: Phase;
  host: Author | null;
  round: number;
  startedAt: number;
  endsAt: number;
  // Per-round live scores.
  scoreYou: number;
  scoreHer: number;
  // Lifetime tally across all rounds.
  totalYou: number;
  totalHer: number;
  // Effect log; append-only, both clients dedupe by id.
  effects: EffectCast[];
};

const INITIAL_SHARED: SharedState = {
  phase: "lobby",
  host: null,
  round: 0,
  startedAt: 0,
  endsAt: 0,
  scoreYou: 0,
  scoreHer: 0,
  totalYou: 0,
  totalHer: 0,
  effects: [],
};

// ── Helpers ───────────────────────────────────────────────────────────────

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Per-level difficulty curve. Each level shifts the distribution: coins and
// small stars thin out, rocks creep in, but rare treasures (big gold + mystery)
// also become a little more common. The numbers are intentionally gentle —
// 60s rounds need to feel doable at every level.
function rarityTableForLevel(level: number): Record<ItemKind, number> {
  const k = Math.min(8, Math.max(0, level - 1));
  const easy = Math.max(0.4, 1 - k * 0.07);   // bread-and-butter income
  const med  = 1;                              // gems hold steady
  const hard = 1 + k * 0.12;                   // rocks
  const rare = 1 + k * 0.10;                   // gold-large + mystery
  return {
    "coin":             SPECS.coin.rarity * easy,
    "gold-small":       SPECS["gold-small"].rarity * easy,
    "lavender-crystal": SPECS["lavender-crystal"].rarity * med,
    "rose-gem":         SPECS["rose-gem"].rarity * med,
    "gold-large":       SPECS["gold-large"].rarity * rare,
    "mystery":          SPECS.mystery.rarity * rare,
    "rock":             SPECS.rock.rarity * hard,
    "bomb":             0,
  };
}

// Items per field grows slightly with level — denser sky, more to pick from.
function itemCountForLevel(level: number): number {
  return Math.min(34, 22 + Math.floor((level - 1) * 1.4));
}

// Some levels guarantee a "boss" drop so high-stakes plays still appear even
// when RNG is unkind.
function bossDropsForLevel(level: number): ItemKind[] {
  const out: ItemKind[] = [];
  if (level >= 3 && level % 3 === 0) out.push("gold-large");
  if (level >= 5 && level % 5 === 0) out.push("mystery", "gold-large");
  return out;
}

// Generate the starting items deterministically from the round seed + player.
// Each player has a different seed so the fields aren't identical, and each
// level produces a different distribution (more rocks, rarer treasures).
function generateItems(seed: number, salt: number, level: number): Item[] {
  // Mix level into the seed so consecutive rounds at the same time stamp don't
  // produce visually similar fields.
  const rand = mulberry32(seed + salt * 9173 + level * 1259);
  const items: Item[] = [];
  const N = itemCountForLevel(level);

  // Weighted rarity bag for this level.
  const rarity = rarityTableForLevel(level);
  const KINDS: ItemKind[] = [];
  for (const [kind, weight] of Object.entries(rarity) as [ItemKind, number][]) {
    const slots = Math.max(0, Math.round(weight * 100));
    for (let i = 0; i < slots; i++) KINDS.push(kind);
  }

  // Place guaranteed boss drops first so they almost certainly fit.
  const queue: ItemKind[] = [...bossDropsForLevel(level)];

  let attempts = 0;
  while (items.length < N && attempts < 800) {
    attempts++;
    const kind = queue.shift() ?? KINDS[Math.floor(rand() * KINDS.length)];
    const spec = SPECS[kind];
    const x = 60 + rand() * (W - 120);
    const y = 140 + rand() * (H - 180);
    const tooClose = items.some((it) => {
      const dx = it.x - x;
      const dy = it.y - y;
      return Math.hypot(dx, dy) < SPECS[it.kind].radius + spec.radius + 6;
    });
    if (tooClose) {
      // If a boss drop didn't fit, put it back at the head of the queue.
      if (queue.length === 0 && bossDropsForLevel(level).includes(kind) &&
          !items.some((it) => it.kind === kind)) {
        queue.unshift(kind);
      }
      continue;
    }
    items.push({
      id: `${seed}-${items.length}`,
      kind,
      x,
      y,
      grabbed: false,
    });
  }
  return items;
}

// ── Main component ────────────────────────────────────────────────────────

export function StarMiner() {
  const [author] = useAuthor();
  const partner: Author = author === "you" ? "her" : "you";
  const settings = useSettings();
  const { send, latest } = useChannel<SharedState>(TOPIC);

  const stored = useMemo(() => readLatest<SharedState>(TOPIC)?.data ?? null, []);
  const shared: SharedState = latest?.data ?? stored ?? INITIAL_SHARED;

  // ── Local game state (this player only) ───────────────────────────────
  const [items, setItems] = useState<Item[]>([]);
  const [money, setMoney] = useState(0);
  const hookRef = useRef({
    angle: 0,
    dir: 1 as 1 | -1,
    state: "swinging" as "swinging" | "dropping" | "retrieving",
    length: 0,
    grabbedId: null as string | null,
    grabbedKind: null as ItemKind | null,
  });
  // Active effects on THIS player, with expiry.
  const [activeEffects, setActiveEffects] = useState<{ kind: EffectKind; expiresAt: number; from: Author }[]>([]);
  // Effects we've already consumed (so the same broadcast doesn't apply twice).
  const consumedEffectIds = useRef<Set<string>>(new Set());
  // Floating coin popups.
  const [popups, setPopups] = useState<{ id: number; x: number; y: number; value: number; born: number }[]>([]);
  // Local "shake offset" for the screen-shake effect.
  const shakeRef = useRef(0);

  // Apply incoming effect casts targeted at us.
  useEffect(() => {
    if (shared.phase !== "playing") return;
    for (const cast of shared.effects) {
      if (cast.to !== author) continue;
      if (consumedEffectIds.current.has(cast.id)) continue;
      consumedEffectIds.current.add(cast.id);
      applyIncomingEffect(cast);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared.effects, shared.phase, author]);

  const applyIncomingEffect = useCallback((cast: EffectCast) => {
    const shop = SHOP.find((s) => s.kind === cast.kind);
    if (!shop) return;
    if (cast.kind === "bomb-them") {
      // Place a bomb at a random open spot in our field.
      setItems((prev) => {
        const spec = SPECS.bomb;
        for (let i = 0; i < 50; i++) {
          const x = 60 + Math.random() * (W - 120);
          const y = 160 + Math.random() * (H - 180);
          const clash = prev.some((it) => {
            const dx = it.x - x;
            const dy = it.y - y;
            return Math.hypot(dx, dy) < SPECS[it.kind].radius + spec.radius + 4;
          });
          if (clash) continue;
          return [
            ...prev,
            { id: `bomb-${cast.id}`, kind: "bomb", x, y, grabbed: false },
          ];
        }
        return prev;
      });
    } else if (shop.durationMs > 0) {
      setActiveEffects((prev) => [
        ...prev.filter((e) => e.kind !== cast.kind),
        {
          kind: cast.kind,
          expiresAt: Date.now() + shop.durationMs,
          from: cast.from,
        },
      ]);
    }
  }, []);

  // ── Round start / end ─────────────────────────────────────────────────

  const startRound = useCallback(() => {
    const startedAt = Date.now();
    const next: SharedState = {
      ...shared,
      phase: "playing",
      host: author,
      round: shared.round + 1,
      startedAt,
      endsAt: startedAt + ROUND_SECONDS * 1000,
      scoreYou: 0,
      scoreHer: 0,
      effects: [],
    };
    send(next);
  }, [shared, author, send]);

  const endRound = useCallback(
    (finalYou: number, finalHer: number) => {
      send({
        ...shared,
        phase: "results",
        scoreYou: finalYou,
        scoreHer: finalHer,
        totalYou: shared.totalYou + finalYou,
        totalHer: shared.totalHer + finalHer,
      });
    },
    [shared, send]
  );

  const resetToLobby = useCallback(() => {
    send({
      ...shared,
      phase: "lobby",
      scoreYou: 0,
      scoreHer: 0,
      effects: [],
    });
  }, [shared, send]);

  const resetAll = useCallback(() => {
    if (!confirm("reset all lifetime scores?")) return;
    send({ ...INITIAL_SHARED });
  }, [send]);

  // ── On phase=playing: reset local field ───────────────────────────────

  useEffect(() => {
    if (shared.phase !== "playing") return;
    // Re-init local state every time a new round starts.
    setMoney(0);
    setActiveEffects([]);
    consumedEffectIds.current = new Set();
    setPopups([]);
    hookRef.current = {
      angle: 0,
      dir: 1,
      state: "swinging",
      length: 0,
      grabbedId: null,
      grabbedKind: null,
    };
    // Different seed per player so fields differ; level controls the rarity
    // distribution and density.
    const playerSalt = author === "you" ? 1 : 2;
    setItems(generateItems(shared.startedAt, playerSalt, shared.round));
    shakeRef.current = 0;
  }, [shared.startedAt, shared.phase, shared.round, author]);

  // ── Animation loop ────────────────────────────────────────────────────

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastFrame = useRef<number>(0);
  const myScoreRef = useRef<number>(0);
  const lastScorePushRef = useRef<number>(0);
  const myPopupId = useRef(1);

  useEffect(() => {
    if (shared.phase !== "playing") return;
    let raf = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - lastFrame.current) / 1000 || 0);
      lastFrame.current = t;
      step(dt);
      raf = requestAnimationFrame(tick);
    };
    lastFrame.current = performance.now();
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared.phase]);

  // Effects that influence per-tick math.
  const now = Date.now();
  const hasEffect = (k: EffectKind) =>
    activeEffects.some((e) => e.kind === k && e.expiresAt > now);

  const step = useCallback(
    (dt: number) => {
      const hk = hookRef.current;
      const speedMul =
        (hasEffect("speed-claw") ? 1.5 : 1) *
        (hasEffect("slow-them") ? 0.6 : 1);

      if (hk.state === "swinging") {
        hk.angle += hk.dir * SWING_SPEED_BASE * speedMul * dt;
        if (hk.angle > SWING_MAX) {
          hk.angle = SWING_MAX;
          hk.dir = -1;
        } else if (hk.angle < SWING_MIN) {
          hk.angle = SWING_MIN;
          hk.dir = 1;
        }
        hk.length = 0;
      } else if (hk.state === "dropping") {
        hk.length += DROP_SPEED_BASE * speedMul * dt;
        // Did the tip hit any item?
        const tip = tipPosition(hk.angle, hk.length);
        // Magnet: nudge small items toward our tip.
        if (hasEffect("magnet")) {
          setItems((prev) =>
            prev.map((it) => {
              if (it.grabbed) return it;
              const s = SPECS[it.kind];
              if (s.radius > 18) return it; // only small/medium items
              const dx = tip.x - it.x;
              const dy = tip.y - it.y;
              const d = Math.hypot(dx, dy);
              if (d > 110 || d < 1) return it;
              const pull = (90 * dt) / d;
              return { ...it, x: it.x + dx * pull, y: it.y + dy * pull };
            })
          );
        }
        // Hit detection.
        let hit: Item | null = null;
        for (const it of items) {
          if (it.grabbed) continue;
          const s = SPECS[it.kind];
          if (Math.hypot(it.x - tip.x, it.y - tip.y) < s.radius + 6) {
            hit = it;
            break;
          }
        }
        if (hit) {
          hk.state = "retrieving";
          hk.grabbedId = hit.id;
          hk.grabbedKind = hit.kind;
          setItems((prev) =>
            prev.map((it) => (it.id === hit!.id ? { ...it, grabbed: true } : it))
          );
        } else {
          // Out of bounds — bounce back.
          if (
            tip.x < -10 ||
            tip.x > W + 10 ||
            tip.y > H - 10 ||
            hk.length > 700
          ) {
            hk.state = "retrieving";
          }
        }
      } else if (hk.state === "retrieving") {
        const weight = hk.grabbedKind ? SPECS[hk.grabbedKind].weightMul : 1;
        const retrieveSpeed = (RETRIEVE_SPEED_BASE / weight) * speedMul;
        hk.length -= retrieveSpeed * dt;
        if (hk.length <= 0) {
          hk.length = 0;
          // Award score (if any).
          if (hk.grabbedId && hk.grabbedKind) {
            const spec = SPECS[hk.grabbedKind];
            let value = spec.value;
            if (hk.grabbedKind === "mystery") {
              // 50/50 between a small treat and a fat reward.
              value = Math.random() < 0.5
                ? 100 + Math.floor(Math.random() * 80)
                : 220 + Math.floor(Math.random() * 200);
            }
            if (hasEffect("double-next") && value > 0) {
              value *= 2;
              // Consume the buff.
              setActiveEffects((prev) => prev.filter((e) => e.kind !== "double-next"));
            }
            // Pop floating coin label.
            const tip = tipPosition(hk.angle, 0);
            const pid = myPopupId.current++;
            setPopups((p) => [
              ...p,
              { id: pid, x: tip.x, y: ANCHOR_Y + 12, value, born: performance.now() },
            ]);
            setMoney((m) => Math.max(0, m + value));
            myScoreRef.current = Math.max(0, myScoreRef.current + value);
            if (settings.chime) playChime(value < 0 ? "soft" : "heart");
            // Remove the item from the field (if it's a regular grab).
            setItems((prev) => prev.filter((it) => it.id !== hk.grabbedId));
          }
          hk.grabbedId = null;
          hk.grabbedKind = null;
          hk.state = "swinging";
        }
      }

      // Push score to channel about once a second.
      const t = performance.now();
      if (t - lastScorePushRef.current > 900) {
        lastScorePushRef.current = t;
        const cur = readLatest<SharedState>(TOPIC)?.data ?? shared;
        if (cur.phase === "playing") {
          const nextScoreYou = author === "you" ? myScoreRef.current : cur.scoreYou;
          const nextScoreHer = author === "her" ? myScoreRef.current : cur.scoreHer;
          if (cur.scoreYou !== nextScoreYou || cur.scoreHer !== nextScoreHer) {
            send({ ...cur, scoreYou: nextScoreYou, scoreHer: nextScoreHer });
          }
        }
      }

      // Shake decay.
      if (hasEffect("shake-them")) {
        shakeRef.current = 6 + Math.random() * 6;
      } else {
        shakeRef.current *= 0.85;
      }

      // Garbage-collect old popups.
      setPopups((p) => p.filter((x) => performance.now() - x.born < 1200));

      // Garbage-collect expired effects (for the visible chips).
      const tnow = Date.now();
      setActiveEffects((prev) => prev.filter((e) => e.expiresAt > tnow));

      // Render
      draw();
    },
    [items, hasEffect, settings.chime, send, shared, author]
  );

  // ── Drawing ───────────────────────────────────────────────────────────

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.scale(dpr, dpr);
    }

    // Background — deep night sky gradient.
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0a0820");
    bg.addColorStop(0.6, "#1B1438");
    bg.addColorStop(1, "#3A2E6E");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Scattered background stars (deterministic by position).
    for (let i = 0; i < 60; i++) {
      const x = ((i * 137) % W);
      const y = ((i * 89) % H);
      const r = 0.6 + ((i * 7) % 3) * 0.4;
      ctx.fillStyle = `rgba(255,246,236,${0.25 + ((i * 3) % 5) * 0.07})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Items.
    for (const it of items) {
      if (it.grabbed && hookRef.current.grabbedId !== it.id) continue;
      const spec = SPECS[it.kind];
      // Glow
      const grd = ctx.createRadialGradient(it.x, it.y, 0, it.x, it.y, spec.radius * 2.4);
      grd.addColorStop(0, spec.glow);
      grd.addColorStop(0.4, hexToRgba(spec.color, 0.35));
      grd.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(it.x, it.y, spec.radius * 2.4, 0, Math.PI * 2);
      ctx.fill();
      // Core
      ctx.fillStyle = spec.color;
      drawShape(ctx, it.kind, it.x, it.y, spec.radius);
      // Bomb marker
      if (it.kind === "bomb") {
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(it.x - 6, it.y);
        ctx.lineTo(it.x + 6, it.y);
        ctx.moveTo(it.x, it.y - 6);
        ctx.lineTo(it.x, it.y + 6);
        ctx.stroke();
      }
    }

    // Hook line + grappling tip.
    const hk = hookRef.current;
    const tip = tipPosition(hk.angle, hk.length);

    // Chain (segmented dots)
    const segments = Math.max(2, Math.floor(hk.length / 14) + 6);
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const x = ANCHOR_X + (tip.x - ANCHOR_X) * t;
      const y = ANCHOR_Y + (tip.y - ANCHOR_Y) * t;
      ctx.fillStyle = "rgba(255,246,236,0.55)";
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hook anchor
    ctx.fillStyle = "rgba(201,184,232,0.9)";
    ctx.beginPath();
    ctx.arc(ANCHOR_X, ANCHOR_Y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(201,184,232,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ANCHOR_X - 22, ANCHOR_Y);
    ctx.lineTo(ANCHOR_X + 22, ANCHOR_Y);
    ctx.stroke();

    // Claw — a small triangle that opens / closes
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(hk.angle);
    const open = hk.state === "swinging" || hk.state === "dropping";
    const w = 14;
    ctx.strokeStyle = "#FFF6EC";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.lineTo(0, open ? -2 : -8);
    ctx.lineTo(w, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w + 2, 0);
    ctx.lineTo(-w + 6, open ? 8 : 2);
    ctx.moveTo(w - 2, 0);
    ctx.lineTo(w - 6, open ? 8 : 2);
    ctx.stroke();
    ctx.restore();

    // If holding an item, draw it under the claw
    if (hk.state === "retrieving" && hk.grabbedKind) {
      const spec = SPECS[hk.grabbedKind];
      ctx.fillStyle = spec.color;
      drawShape(ctx, hk.grabbedKind, tip.x, tip.y + 14, spec.radius * 0.8);
    }

    // Magnet ring
    if (hasEffect("magnet")) {
      ctx.strokeStyle = "rgba(242,199,92,0.5)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 90, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Fog
    if (hasEffect("fog-them")) {
      const fg = ctx.createLinearGradient(0, 0, 0, H);
      fg.addColorStop(0, "rgba(13,10,38,0.75)");
      fg.addColorStop(1, "rgba(58,46,110,0.45)");
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, W, H);
    }

    // Floating coin popups
    const pn = performance.now();
    for (const p of popups) {
      const age = (pn - p.born) / 1200;
      if (age >= 1) continue;
      const y = p.y - age * 50;
      ctx.fillStyle = `rgba(${p.value < 0 ? "244,167,185" : "242,199,92"},${1 - age})`;
      ctx.font = "600 18px Fraunces, Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(`${p.value > 0 ? "+" : ""}${p.value}`, p.x, y);
    }
  }, [items, popups, hasEffect]);

  // ── Input ─────────────────────────────────────────────────────────────

  const drop = useCallback(() => {
    const hk = hookRef.current;
    if (hk.state !== "swinging") return;
    hk.state = "dropping";
  }, []);

  useEffect(() => {
    if (shared.phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowDown" || e.code === "Enter") {
        e.preventDefault();
        drop();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shared.phase, drop]);

  // ── Round timer ───────────────────────────────────────────────────────

  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  useEffect(() => {
    if (shared.phase !== "playing") return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((shared.endsAt - Date.now()) / 1000));
      setTimeLeft(left);
      if (left === 0) {
        // The host transitions to results; both clients see phase=results
        // through the shared state. Either side can be host depending on who
        // pressed start.
        if (shared.host === author) {
          const finalYou = author === "you" ? myScoreRef.current : shared.scoreYou;
          const finalHer = author === "her" ? myScoreRef.current : shared.scoreHer;
          endRound(finalYou, finalHer);
        }
      }
    };
    const id = window.setInterval(tick, 250);
    tick();
    return () => window.clearInterval(id);
  }, [shared.phase, shared.endsAt, shared.host, shared.scoreHer, shared.scoreYou, author, endRound]);

  // ── Spend in shop ─────────────────────────────────────────────────────
  const EXTEND_MS = 10_000;

  const buy = useCallback(
    (item: ShopItem) => {
      if (money < item.cost) return;
      setMoney((m) => m - item.cost);
      myScoreRef.current = Math.max(0, myScoreRef.current - item.cost);
      const cur = readLatest<SharedState>(TOPIC)?.data ?? shared;

      // Local effect on this player.
      if (item.target === "self" && item.kind !== "extend-time") {
        setActiveEffects((prev) => [
          ...prev.filter((e) => e.kind !== item.kind),
          {
            kind: item.kind,
            expiresAt: Date.now() + item.durationMs,
            from: author,
          },
        ]);
      }

      // Build the shared-state patch: always reflect the score deduction so
      // the opponent sees the spend. Add extend-time to endsAt; append an
      // effect cast if it targets the partner.
      const after = Math.max(0, myScoreRef.current);
      const patch: SharedState = {
        ...cur,
        scoreYou: author === "you" ? after : cur.scoreYou,
        scoreHer: author === "her" ? after : cur.scoreHer,
      };
      if (item.kind === "extend-time") {
        patch.endsAt = cur.endsAt + EXTEND_MS;
      }
      if (item.target === "opponent") {
        const cast: EffectCast = {
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : Math.random().toString(36).slice(2),
          from: author,
          to: partner,
          kind: item.kind,
          at: Date.now(),
        };
        patch.effects = [...cur.effects, cast].slice(-50);
      }
      send(patch);
      if (settings.chime) playChime("soft");
    },
    [money, send, shared, partner, author, settings.chime]
  );

  // ── Derived ───────────────────────────────────────────────────────────

  const myScore = author === "you" ? shared.scoreYou : shared.scoreHer;
  const theirScore = author === "you" ? shared.scoreHer : shared.scoreYou;
  const isHost = shared.host === author;

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">Star Miner</h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          drop the claw on the timing, grab gold stars and gems, spend your
          coins to speed yourself up — or slow them down.
        </p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-cream/40">
          press space (or tap drop) to dive · 60 seconds per round
        </p>
      </header>

      <LifetimeBoard shared={shared} author={author} />

      {shared.phase === "lobby" && (
        <Lobby
          shared={shared}
          author={author}
          partner={partner}
          onStart={startRound}
          onReset={resetAll}
        />
      )}

      {shared.phase === "playing" && (
        <Playing
          canvasRef={canvasRef}
          shakeRef={shakeRef}
          activeEffects={activeEffects}
          money={money}
          myScore={Math.max(myScore, myScoreRef.current)}
          theirScore={theirScore}
          timeLeft={timeLeft}
          author={author}
          partner={partner}
          onDrop={drop}
          shopItems={SHOP}
          onBuy={buy}
          hookState={hookRef.current.state}
          level={shared.round}
        />
      )}

      {shared.phase === "results" && (
        <Results
          shared={shared}
          author={author}
          onAgain={startRound}
          onLobby={resetToLobby}
        />
      )}
    </div>
  );
}

// ── Helpers (shapes, etc.) ────────────────────────────────────────────────

function tipPosition(angle: number, length: number) {
  return {
    x: ANCHOR_X + Math.sin(angle) * length,
    y: ANCHOR_Y + Math.cos(angle) * length,
  };
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  kind: ItemKind,
  x: number,
  y: number,
  r: number
) {
  switch (kind) {
    case "gold-large":
    case "gold-small":
      drawStar(ctx, x, y, r, 5, 0.45);
      break;
    case "coin":
      drawCoin(ctx, x, y, r);
      break;
    case "rose-gem":
      drawDiamond(ctx, x, y, r);
      break;
    case "lavender-crystal":
      drawTriangle(ctx, x, y, r);
      break;
    case "mystery":
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1B1438";
      ctx.font = `600 ${Math.round(r * 0.9)}px Fraunces, Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("?", x, y + 1);
      break;
    case "rock":
      drawRock(ctx, x, y, r);
      break;
    case "bomb":
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  points: number,
  innerRatio: number
) {
  const inner = outer * innerRatio;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  // A stylised metallic disc with a raised rim and an embossed "$" centre —
  // distinct on sight from the peach/gold stars so it's obvious these are
  // the bread-and-butter pickups.
  const baseFill = ctx.fillStyle as string;
  // Rim — deeper bronze
  ctx.fillStyle = "#A86614";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Inner face — the main coin colour, slightly inset
  ctx.fillStyle = baseFill;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  // Specular highlight (top-left ellipse) for the metallic feel
  ctx.fillStyle = "rgba(255,246,236,0.55)";
  ctx.beginPath();
  ctx.ellipse(
    x - r * 0.25,
    y - r * 0.3,
    r * 0.42,
    r * 0.18,
    -Math.PI / 4,
    0,
    Math.PI * 2
  );
  ctx.fill();
  // Embossed "$" in the centre
  ctx.fillStyle = "#5C3A0A";
  ctx.font = `800 ${Math.round(r * 1.15)}px Fraunces, Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("$", x, y + 1);
  ctx.fillStyle = baseFill;
}

function drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.75, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.75, y);
  ctx.closePath();
  ctx.fill();
}

function drawTriangle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.9, y + r * 0.7);
  ctx.lineTo(x - r * 0.9, y + r * 0.7);
  ctx.closePath();
  ctx.fill();
}

function drawRock(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x - r, y - r * 0.2);
  ctx.lineTo(x - r * 0.4, y - r);
  ctx.lineTo(x + r * 0.5, y - r * 0.7);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.6, y + r);
  ctx.lineTo(x - r * 0.6, y + r * 0.9);
  ctx.closePath();
  ctx.fill();
}

function hexToRgba(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// ── Subcomponents ─────────────────────────────────────────────────────────

function LifetimeBoard({ shared, author }: { shared: SharedState; author: Author }) {
  const totalSelf = author === "you" ? shared.totalYou : shared.totalHer;
  const totalPart = author === "you" ? shared.totalHer : shared.totalYou;
  return (
    <div className="grid grid-cols-3 gap-3 mb-5 max-w-md mx-auto">
      <div
        className="card-surface p-3 text-center"
        style={{ borderColor: "rgba(255,211,165,0.4)" }}
      >
        <div className="text-[9px] uppercase tracking-[0.3em] text-cream/55">
          you · lifetime
        </div>
        <div
          className="font-serif text-2xl tabular-nums leading-none mt-1"
          style={{ color: "#FFD3A5" }}
        >
          {totalSelf.toLocaleString()}
        </div>
      </div>
      <div
        className="card-surface p-3 text-center flex flex-col justify-center"
        style={{ borderColor: "rgba(242,199,92,0.35)" }}
      >
        <div className="text-[9px] uppercase tracking-[0.3em] text-cream/45">
          level
        </div>
        <div
          className="font-serif text-xl leading-none mt-0.5 tabular-nums"
          style={{ color: "#F2C75C" }}
        >
          {shared.round || "—"}
        </div>
      </div>
      <div
        className="card-surface p-3 text-center"
        style={{ borderColor: "rgba(244,167,185,0.4)" }}
      >
        <div className="text-[9px] uppercase tracking-[0.3em] text-cream/55">
          her · lifetime
        </div>
        <div
          className="font-serif text-2xl tabular-nums leading-none mt-1"
          style={{ color: "#F4A7B9" }}
        >
          {totalPart.toLocaleString()}
        </div>
      </div>
    </div>
  );
}

function Lobby({
  shared,
  onStart,
  onReset,
}: {
  shared: SharedState;
  author: Author;
  partner: Author;
  onStart: () => void;
  onReset: () => void;
}) {
  const nextLevel = shared.round + 1;
  const preview = levelPreview(nextLevel);
  return (
    <div className="max-w-xl mx-auto text-center py-6">
      <div
        className="inline-block px-5 py-2 rounded-full mb-4"
        style={{
          background:
            "linear-gradient(135deg, rgba(242,199,92,0.18) 0%, rgba(244,167,185,0.18) 100%)",
          border: "1px solid rgba(242,199,92,0.4)",
        }}
      >
        <span className="text-[10px] uppercase tracking-[0.4em] text-gold/85 mr-2">
          next up
        </span>
        <span
          className="font-serif text-xl tabular-nums"
          style={{ color: "#F2C75C", textShadow: "0 0 14px rgba(242,199,92,0.6)" }}
        >
          Level {nextLevel}
        </span>
      </div>
      <p className="font-serif text-cream/85 text-lg mb-2">
        ready to mine the sky?
      </p>
      <p className="text-cream/60 text-sm max-w-md mx-auto">
        you each get your own field. drop the claw with{" "}
        <kbd className="px-1.5 py-0.5 rounded bg-midnight/60 border border-lavender/30 text-cream/85 text-xs">space</kbd>{" "}
        or the drop button. coins you earn double as your sabotage budget.
      </p>

      <div className="mt-5 mx-auto max-w-sm card-surface px-4 py-3 text-left text-xs text-cream/75">
        <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-1.5">
          what to expect
        </div>
        <ul className="space-y-1">
          <li>· {preview.density} items in the sky</li>
          <li>· {preview.flavour}</li>
          {preview.boss && (
            <li style={{ color: "#F2C75C" }}>· ✦ {preview.boss}</li>
          )}
        </ul>
      </div>

      <button
        onClick={onStart}
        className="mt-6 rounded-full px-7 py-3 text-base font-medium text-midnight transition hover:scale-[1.03]"
        style={{
          background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          boxShadow: "0 0 30px rgba(244,167,185,0.45), 0 0 80px rgba(242,199,92,0.2)",
        }}
      >
        ✦ start Level {nextLevel}
      </button>
      <div className="mt-4 text-[10px] uppercase tracking-[0.3em] text-cream/40">
        either of you can press start
      </div>
      <button
        onClick={onReset}
        className="block mx-auto mt-10 text-xs text-cream/45 hover:text-rose transition"
      >
        reset lifetime score
      </button>
    </div>
  );
}

// Short copy describing what's different about a given level, used in the
// lobby preview card. Lightweight on purpose — the actual numbers come from
// rarityTableForLevel/itemCountForLevel/bossDropsForLevel.
function levelPreview(level: number): {
  density: number;
  flavour: string;
  boss: string | null;
} {
  const density = itemCountForLevel(level);
  const flavour =
    level <= 2
      ? "loose coins everywhere, easy to chain grabs"
      : level <= 4
      ? "fewer coins, more gems and rocks in the mix"
      : level <= 6
      ? "the sky gets crowded — bigger gold, denser rock"
      : "a sparse, expensive field. timing matters.";
  const drops = bossDropsForLevel(level);
  const boss = drops.length === 0
    ? null
    : drops.length === 1
    ? "a guaranteed large gold star is hiding"
    : "two large gold stars and a mystery box are in play";
  return { density, flavour, boss };
}

function Playing({
  canvasRef,
  shakeRef,
  activeEffects,
  money,
  myScore,
  theirScore,
  timeLeft,
  author,
  partner,
  onDrop,
  shopItems,
  onBuy,
  hookState,
  level,
}: {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  shakeRef: React.MutableRefObject<number>;
  activeEffects: { kind: EffectKind; expiresAt: number; from: Author }[];
  money: number;
  myScore: number;
  theirScore: number;
  timeLeft: number;
  author: Author;
  partner: Author;
  onDrop: () => void;
  shopItems: ShopItem[];
  onBuy: (s: ShopItem) => void;
  hookState: "swinging" | "dropping" | "retrieving";
  level: number;
}) {
  const [, force] = useState(0);
  // Re-render to animate the shake. Cheap — every 50ms.
  useEffect(() => {
    const id = window.setInterval(() => force((x) => x + 1), 50);
    return () => window.clearInterval(id);
  }, []);
  const shake = shakeRef.current;
  const sx = shake > 0.1 ? (Math.random() - 0.5) * shake : 0;
  const sy = shake > 0.1 ? (Math.random() - 0.5) * shake : 0;
  const warn = timeLeft <= 10;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4 max-w-5xl mx-auto">
      <div>
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between mb-3 px-1 gap-3">
          <div
            className="font-serif tabular-nums text-2xl sm:text-3xl leading-none shrink-0"
            style={{
              color: warn ? "#F4A7B9" : "#FFF6EC",
              textShadow: warn ? "0 0 16px rgba(244,167,185,0.7)" : "none",
            }}
          >
            0:{String(timeLeft).padStart(2, "0")}
          </div>
          <div
            className="px-3 py-1 rounded-full text-xs uppercase tracking-[0.25em] font-medium shrink-0"
            style={{
              background: "rgba(242,199,92,0.15)",
              color: "#F2C75C",
              border: "1px solid rgba(242,199,92,0.4)",
            }}
          >
            Level {level}
          </div>
          <Scorebar myScore={myScore} theirScore={theirScore} author={author} partner={partner} hookState={hookState} />
        </div>

        {/* Canvas */}
        <div
          className="relative rounded-2xl overflow-hidden"
          style={{
            transform: `translate(${sx}px, ${sy}px)`,
            transition: "transform 50ms linear",
            aspectRatio: `${W} / ${H}`,
            border: "1px solid rgba(201,184,232,0.18)",
            boxShadow: "0 0 40px rgba(244,167,185,0.12)",
          }}
        >
          <canvas ref={canvasRef} className="block w-full h-full" />
          <ActiveEffectsOverlay effects={activeEffects} />
        </div>

        {/* Drop + money */}
        <div className="mt-3 flex items-center justify-between">
          <div className="text-cream/75 text-sm">
            <span className="text-[10px] uppercase tracking-[0.3em] text-cream/55 mr-2">
              coins
            </span>
            <span className="font-serif text-2xl tabular-nums" style={{ color: "#F2C75C" }}>
              {money}
            </span>
          </div>
          <button
            onClick={onDrop}
            disabled={hookState !== "swinging"}
            className="rounded-full px-7 py-3 text-base font-medium text-midnight transition disabled:opacity-40 hover:scale-[1.03] active:scale-[0.98]"
            style={{
              background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
              boxShadow: "0 0 24px rgba(244,167,185,0.45)",
            }}
          >
            DROP ↓
          </button>
        </div>
      </div>

      {/* Shop side panel */}
      <aside className="card-surface p-3 flex flex-col">
        <div className="text-[10px] uppercase tracking-[0.3em] text-gold/90 mb-3 text-center">
          the shop
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {shopItems.map((it) => (
            <ShopButton
              key={it.kind}
              item={it}
              affordable={money >= it.cost}
              onBuy={() => onBuy(it)}
            />
          ))}
        </div>
        <div className="mt-3 text-[10px] uppercase tracking-[0.25em] text-cream/45 text-center">
          gold = you. rose = sabotage.
        </div>
      </aside>
    </div>
  );
}

function Scorebar({
  myScore,
  theirScore,
  author,
  partner,
  hookState,
}: {
  myScore: number;
  theirScore: number;
  author: Author;
  partner: Author;
  hookState: "swinging" | "dropping" | "retrieving";
}) {
  const youColor = "#FFD3A5";
  const herColor = "#F4A7B9";
  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="text-right">
        <div className="text-[9px] uppercase tracking-[0.3em] text-cream/55">
          {authorName(author).toLowerCase()}
        </div>
        <div
          className="font-serif text-xl tabular-nums leading-none"
          style={{ color: youColor }}
        >
          {myScore}
        </div>
        <div className="text-[9px] tracking-[0.2em] text-cream/45 mt-0.5">
          {hookState}
        </div>
      </div>
      <div className="h-7 w-px bg-cream/15" />
      <div>
        <div className="text-[9px] uppercase tracking-[0.3em] text-cream/55">
          {authorName(partner).toLowerCase()}
        </div>
        <div
          className="font-serif text-xl tabular-nums leading-none"
          style={{ color: herColor }}
        >
          {theirScore}
        </div>
        <div className="text-[9px] tracking-[0.2em] text-cream/45 mt-0.5">
          live
        </div>
      </div>
    </div>
  );
}

function ActiveEffectsOverlay({
  effects,
}: {
  effects: { kind: EffectKind; expiresAt: number; from: Author }[];
}) {
  if (effects.length === 0) return null;
  const now = Date.now();
  return (
    <div className="absolute top-2 left-2 flex flex-wrap gap-1.5 max-w-[80%]">
      {effects.map((e) => {
        const shop = SHOP.find((s) => s.kind === e.kind);
        if (!shop) return null;
        const sec = Math.max(0, Math.ceil((e.expiresAt - now) / 1000));
        const fromMe = shop.target === "self";
        return (
          <span
            key={e.kind}
            className="text-[10px] uppercase tracking-[0.2em] px-2 py-1 rounded-full bg-midnight/70 backdrop-blur-sm border"
            style={{
              borderColor: fromMe ? "rgba(242,199,92,0.6)" : "rgba(244,167,185,0.6)",
              color: fromMe ? "#F2C75C" : "#F4A7B9",
            }}
          >
            {shop.icon} {shop.label} · {sec}s
          </span>
        );
      })}
    </div>
  );
}

function ShopButton({
  item,
  affordable,
  onBuy,
}: {
  item: ShopItem;
  affordable: boolean;
  onBuy: () => void;
}) {
  const isSelf = item.target === "self";
  return (
    <button
      onClick={onBuy}
      disabled={!affordable}
      className="w-full text-left rounded-lg p-2 transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
      style={{
        border: `1px solid ${isSelf ? "rgba(242,199,92,0.3)" : "rgba(244,167,185,0.3)"}`,
        background: isSelf ? "rgba(242,199,92,0.06)" : "rgba(244,167,185,0.06)",
      }}
    >
      <span
        className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-medium"
        style={{
          background: isSelf ? "rgba(242,199,92,0.2)" : "rgba(244,167,185,0.2)",
          color: isSelf ? "#F2C75C" : "#F4A7B9",
        }}
      >
        {item.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-cream text-sm leading-tight">{item.label}</div>
        <div className="text-[10px] text-cream/55 truncate">{item.description}</div>
      </div>
      <div
        className="shrink-0 text-xs font-medium tabular-nums"
        style={{ color: isSelf ? "#F2C75C" : "#F4A7B9" }}
      >
        {item.cost}
      </div>
    </button>
  );
}

function Results({
  shared,
  author,
  onAgain,
  onLobby,
}: {
  shared: SharedState;
  author: Author;
  onAgain: () => void;
  onLobby: () => void;
}) {
  const myScore = author === "you" ? shared.scoreYou : shared.scoreHer;
  const theirScore = author === "you" ? shared.scoreHer : shared.scoreYou;
  const partner: Author = author === "you" ? "her" : "you";
  const won = myScore > theirScore;
  const draw = myScore === theirScore;
  const line = draw
    ? "a clean tie. play it again."
    : won
    ? "you out-mined them. nicely done."
    : `${authorName(partner).toLowerCase()} mined more this time.`;
  return (
    <div className="max-w-md mx-auto text-center">
      <div
        className="card-surface p-7"
        style={{
          borderColor: won ? "rgba(242,199,92,0.55)" : "rgba(201,184,232,0.3)",
          boxShadow: won ? "0 0 50px rgba(242,199,92,0.25)" : "none",
        }}
      >
        <div className="text-[10px] uppercase tracking-[0.4em] text-gold/90 mb-2">
          Level {shared.round} · cleared
        </div>
        <div
          className="font-serif text-3xl"
          style={{
            color: won ? "#F2C75C" : draw ? "#C9B8E8" : "#F4A7B9",
            textShadow: won ? "0 0 24px rgba(242,199,92,0.6)" : "none",
          }}
        >
          {line}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-midnight/40 p-3" style={{ border: "1px solid rgba(255,211,165,0.3)" }}>
            <div className="text-[10px] uppercase tracking-[0.3em]" style={{ color: "#FFD3A5" }}>
              {authorName(author).toLowerCase()}
            </div>
            <div className="font-serif text-2xl text-cream tabular-nums mt-1">
              {myScore}
            </div>
          </div>
          <div className="rounded-xl bg-midnight/40 p-3" style={{ border: "1px solid rgba(244,167,185,0.3)" }}>
            <div className="text-[10px] uppercase tracking-[0.3em]" style={{ color: "#F4A7B9" }}>
              {authorName(partner).toLowerCase()}
            </div>
            <div className="font-serif text-2xl text-cream tabular-nums mt-1">
              {theirScore}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          onClick={onAgain}
          className="rounded-full px-5 py-2.5 text-sm font-medium text-midnight transition hover:scale-[1.03]"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          }}
        >
          Level {shared.round + 1} →
        </button>
        <button
          onClick={onLobby}
          className="rounded-full px-4 py-2.5 text-sm text-cream/70 border border-lavender/25 hover:text-cream hover:border-rose/40 transition"
        >
          back to lobby
        </button>
      </div>
    </div>
  );
}
