"use client";

// The homepage — a single editorial scene with a hero wordmark, a two-cities
// horizon, a countdown ribbon, and an asymmetric grid of doors into the eight
// rooms. Ported from the design bundle (timmy-and-nora/project/sky.jsx).

import Link from "next/link";
import { useEffect, useState } from "react";
import { config } from "@/lib/config";
import { useLang } from "@/lib/i18n";
import { LangToggle } from "./LangToggle";
import { SettingsPanel } from "./SettingsPanel";
import {
  type Author,
  markCheckin,
  todayISO,
  useAuthor,
  useCheckins,
  useStreak,
} from "@/lib/store";
import {
  BeijingSkyline,
  countdown,
  daysBetween,
  FallingPetals,
  Fireflies,
  Flourish,
  LanternLights,
  NYCSkyline,
  partsInTZ,
  RedThread,
  RoomArt,
  SkyMoon,
  StarField,
  Sun,
  type CityParts,
} from "./sky-pieces";

// ─── Rooms mapped to the existing routes in this Next.js app ───────────────
type Variant = "paper-warm" | "paper-cool" | "night-soft" | "night-deep";
type ArtKind =
  | "envelope-stack"
  | "notebook-page"
  | "constellation"
  | "chessboard"
  | "postcard"
  | "sapling-star"
  | "sealed-jar"
  | "moon-pillow";

type Room = {
  id: string;
  href: string;
  span: number;
  variant: Variant;
  art: ArtKind;
  en: { title: string; sub: string; invite: string; status: string };
  zh: { title: string; sub: string; invite: string; status: string };
};

// Four rooms in a 12-column grid. Two rows of 7 + 5, the night-deep Star-Map
// anchoring the left of row two so the page reads warm → cool → dark → warm.
const ROOMS: Room[] = [
  {
    id: "letters",
    href: "/whispers",
    span: 7,
    variant: "paper-warm",
    art: "envelope-stack",
    en: { title: "Letters", sub: "love notes, sealed surprises &amp; the someday list", invite: "come read me", status: "whispers, on paper" },
    zh: { title: "信件", sub: "情话、封蜡惊喜与心愿清单", invite: "来读我", status: "纸上悄悄话" },
  },
  {
    id: "games",
    href: "/play",
    span: 5,
    variant: "paper-cool",
    art: "chessboard",
    en: { title: "Slow Games", sub: "your move, then mine — today's question lives here now", invite: "your move", status: "live and async" },
    zh: { title: "慢慢游戏", sub: "你走一步，我走一步 — 今日一问也在这里", invite: "该你了", status: "实时与异步" },
  },
  {
    id: "starmap",
    href: "/constellation",
    span: 7,
    variant: "night-deep",
    art: "constellation",
    en: { title: "Star-Map", sub: "our memories, hung in the sky", invite: "look up with me", status: "memories as constellations" },
    zh: { title: "星图", sub: "我们的记忆，悬于夜空", invite: "与我一同仰望", status: "回忆即星座" },
  },
  {
    id: "capsules",
    href: "/capsules",
    span: 5,
    variant: "paper-warm",
    art: "sealed-jar",
    en: { title: "Time Capsules", sub: "sealed until we meet", invite: "seal a moment", status: "waiting in the dark" },
    zh: { title: "时光胶囊", sub: "封存到我们重逢", invite: "封存此刻", status: "在黑暗中等待" },
  },
];

// Variant palettes — borrowed from the design.
const VARIANT_STYLES: Record<
  Variant,
  { bg: string; ink: string; soft: string; accent: string; number: string; artFill: string; artAccent: string }
> = {
  "paper-warm": {
    bg: `radial-gradient(ellipse 120% 80% at 30% 0%, #f8eed4 0%, transparent 55%),
         radial-gradient(ellipse 120% 80% at 80% 100%, #e3cf9f 0%, transparent 60%),
         #efe2c3`,
    ink: "#2a1f3d",
    soft: "#5a4860",
    accent: "#8e4a4a",
    number: "#c9b386",
    artFill: "#2a1f3d",
    artAccent: "#8e4a4a",
  },
  "paper-cool": {
    bg: `radial-gradient(ellipse 120% 80% at 30% 0%, #f0e9d8 0%, transparent 55%),
         radial-gradient(ellipse 120% 80% at 80% 100%, #d6c7a8 0%, transparent 60%),
         #e8ddc4`,
    ink: "#1c1a3e",
    soft: "#4a4368",
    accent: "#5b3c7a",
    number: "#b9a378",
    artFill: "#1c1a3e",
    artAccent: "#5b3c7a",
  },
  "night-soft": {
    bg: `radial-gradient(ellipse 90% 70% at 70% 0%, #5b2c5f 0%, transparent 55%),
         radial-gradient(ellipse 110% 90% at 30% 100%, #3d2553 0%, transparent 60%),
         #1c1a3e`,
    ink: "#fff5d0",
    soft: "#f7d9c6",
    accent: "#e8c875",
    number: "#f6e4ad33",
    artFill: "#f6e4ad",
    artAccent: "#e8c875",
  },
  "night-deep": {
    bg: `radial-gradient(ellipse 100% 70% at 50% 0%, #1c1a3e 0%, transparent 60%),
         radial-gradient(ellipse 120% 80% at 50% 100%, #0c0a22 0%, transparent 60%),
         #14112e`,
    ink: "#fff5d0",
    soft: "#e8d6a0",
    accent: "#f3c594",
    number: "#f6e4ad33",
    artFill: "#f6e4ad",
    artAccent: "#e8c875",
  },
};

export function LivingSky() {
  const lang = useLang();

  // Live clock + countdown tick. Start with null so SSR doesn't bake in a
  // specific moment — the clocks light up only after mount.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const baseDate = now ?? new Date(0);
  const tParts = partsInTZ(baseDate, config.you.timeZone);
  const nParts = partsInTZ(baseDate, config.her.timeZone);
  const reunion = new Date(`${config.reunionDate}T18:00:00-04:00`);
  const anniversary = new Date(`${config.anniversary}T00:00:00`);
  const cd = now ? countdown(reunion, now) : { d: 0, h: 0, m: 0, s: 0 };
  const sinceAnniv = now ? daysBetween(anniversary, now) : 0;

  const isNight = (h: number) => h < 6.5 || h >= 19;
  const tNight = isNight(tParts.hour24);
  const nNight = isNight(nParts.hour24);

  return (
    <section
      style={{
        position: "relative",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        paddingBottom: 40,
      }}
    >
      {/* Drifting petals across the page */}
      <div style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}>
        <FallingPetals count={10} />
      </div>

      {/* Top bar */}
      <div className="topbar">
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span className="small-caps" style={{ color: "var(--gold)" }}>
            {lang === "zh" ? "同一片天空下" : "Under One Sky"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div className="small-caps" style={{ color: "#f7ecd2bb" }}>
            {lang === "zh" ? "自 " : "since "}
            {anniversary.toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </div>
          <LangToggle tone="light" />
          <SettingsPanel />
        </div>
      </div>

      {/* Hero — names */}
      <div
        style={{
          textAlign: "center",
          padding: "20px 24px 36px",
          color: "var(--paper-light)",
          position: "relative",
          zIndex: 2,
        }}
      >
        <div className="small-caps" style={{ color: "var(--gold)", letterSpacing: ".4em" }}>
          ✶ &nbsp; {lang === "zh" ? "为两人的小天地" : "a place for two"} &nbsp; ✶
        </div>

        <div style={{ position: "relative", display: "inline-block", marginTop: 4 }}>
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: "-30% -10%",
              background:
                "radial-gradient(ellipse 60% 70% at 50% 50%, #f6e4ad33 0%, #f6e4ad11 40%, transparent 75%)",
              pointerEvents: "none",
              zIndex: 0,
            }}
          />
          <h1
            style={{
              fontFamily: "var(--display)",
              fontStyle: "italic",
              fontWeight: 500,
              fontSize: "clamp(56px, 9.5vw, 132px)",
              lineHeight: 1,
              color: "#fff8e2",
              position: "relative",
              zIndex: 1,
              textShadow: "0 0 30px #f6e4ad66, 0 0 60px #f6e4ad33, 0 2px 0 #00000055",
              letterSpacing: ".005em",
              display: "inline-flex",
              alignItems: "baseline",
              gap: ".03em",
              perspective: "800px",
            }}
          >
            <span style={{ display: "inline-block" }}>{config.you.petName ?? config.you.name}</span>
            <span
              style={{
                fontFamily: "var(--script)",
                color: "var(--gold)",
                fontStyle: "normal",
                fontWeight: 400,
                fontSize: "1.25em",
                lineHeight: 0.8,
                margin: "0 .12em",
                display: "inline-block",
                verticalAlign: "-0.05em",
                textShadow: "0 0 22px #e8c87599, 0 0 40px #e8c87555",
              }}
            >
              &amp;
            </span>
            <span style={{ display: "inline-block" }}>{config.her.petName ?? config.her.name}</span>
          </h1>
        </div>

        <div
          style={{
            marginTop: 14,
            fontFamily: "var(--script)",
            fontSize: "clamp(22px, 2.4vw, 32px)",
            color: "#f7d9c6",
            lineHeight: 1,
            textShadow: "0 1px 8px #00000080",
          }}
        >
          {lang === "zh" ? "我们之间的小小天空" : "our small sky, kept between us"}
        </div>

        <div
          style={{
            marginTop: 14,
            fontFamily: "var(--display)",
            fontStyle: "italic",
            fontSize: 18,
            color: "#f7ecd2dd",
            letterSpacing: ".01em",
            textShadow: "0 1px 6px #00000099",
          }}
        >
          <span suppressHydrationWarning>{sinceAnniv.toLocaleString()}</span>{" "}
          {lang === "zh" ? "天，同在一片天空下" : "days under the same sky"}
          <span style={{ color: "var(--gold)", margin: "0 12px" }}>·</span>
          <span className="cn" style={{ fontStyle: "normal" }}>
            {config.song}
          </span>
        </div>
      </div>

      {/* Two cities scene */}
      <TwoCitiesScene
        tParts={tParts}
        nParts={nParts}
        tNight={tNight}
        nNight={nNight}
        ready={now != null}
        lang={lang}
      />

      {/* Countdown ribbon */}
      <CountdownRibbon cd={cd} ready={now != null} reunion={reunion} lang={lang} />

      {/* The growing star — what we tend together */}
      <GrowingStarPanel lang={lang} />

      {/* The rooms */}
      <RoomsGarden lang={lang} />

      {/* Footer */}
      <footer
        style={{
          textAlign: "center",
          padding: "64px 24px 36px",
          color: "#f7ecd2cc",
          fontFamily: "var(--body)",
          fontStyle: "italic",
          fontSize: 15,
          position: "relative",
          zIndex: 2,
          textShadow: "0 1px 6px #00000088",
        }}
      >
        <div style={{ display: "flex", justifyContent: "center" }}>
          <Flourish color="#e8c875" />
        </div>
        <div style={{ marginTop: 16, fontSize: 17 }}>
          {lang === "zh" ? "无论多远，同一轮明月。" : "however far, the same moon."}
        </div>
        <div style={{ marginTop: 6, color: "#f7ecd299" }} className="cn">
          九万字的距离，一个天空
        </div>
        <div style={{ marginTop: 14, opacity: 0.65, fontSize: 13 }}>
          {lang === "zh" ? "为你们俩，静静建造。" : "built quietly, for the two of you."}
        </div>
      </footer>
    </section>
  );
}

// ─── Two cities scene ──────────────────────────────────────────────────────
function TwoCitiesScene({
  tParts,
  nParts,
  tNight,
  nNight,
  ready,
  lang,
}: {
  tParts: CityParts;
  nParts: CityParts;
  tNight: boolean;
  nNight: boolean;
  ready: boolean;
  lang: "en" | "zh";
}) {
  return (
    <div
      style={{
        position: "relative",
        height: "min(64vh, 620px)",
        margin: "20px 20px 0",
        borderRadius: 10,
        overflow: "hidden",
        isolation: "isolate",
        boxShadow:
          "0 40px 100px -30px #000c, inset 0 0 0 1px #ffffff10, inset 0 0 80px -20px #f6e4ad22",
      }}
    >
      {/* Layered romantic dusk gradient */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `
            radial-gradient(ellipse 70% 50% at 50% 100%, #f6c599cc 0%, transparent 65%),
            radial-gradient(ellipse 40% 40% at 50% 95%, #ffd9a888 0%, transparent 70%),
            linear-gradient(to bottom,
              #14112e 0%,
              #1c1a3e 18%,
              #3d2553 36%,
              #6e3c63 52%,
              #b4685e 70%,
              #d68a5d 86%,
              #f3c594 100%)`,
        }}
      />

      {/* Cloud streaks */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.5,
          background: `
            radial-gradient(ellipse 40% 6% at 28% 70%, #ffd6a888, transparent 60%),
            radial-gradient(ellipse 35% 5% at 70% 76%, #ffd6a877, transparent 60%),
            radial-gradient(ellipse 50% 4% at 50% 82%, #ffe8c866, transparent 60%),
            radial-gradient(ellipse 30% 3% at 20% 60%, #f4c0b455, transparent 60%),
            radial-gradient(ellipse 25% 3% at 80% 58%, #f4c0b455, transparent 60%)`,
        }}
      />

      {/* Star field */}
      <div style={{ position: "absolute", inset: 0, height: "65%" }}>
        <StarField count={56} seed={7} />
      </div>

      {/* Fireflies */}
      <Fireflies count={18} seed={42} />

      {/* Red thread of fate */}
      <RedThread from={[10, 80]} via={[50, 36]} to={[90, 80]} />

      {/* Shared moon */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "28%",
          transform: "translate(-50%, -50%)",
          animation: "drift 7s ease-in-out infinite",
        }}
      >
        <SkyMoon size={200} phase={0.62} />
      </div>

      {/* Soft moon rays */}
      <svg
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          opacity: 0.55,
        }}
        aria-hidden
      >
        <defs>
          <radialGradient id="moonRayHome" cx="50%" cy="28%" r="38%">
            <stop offset="0%" stopColor="#fff5d066" />
            <stop offset="60%" stopColor="#f6e4ad11" />
            <stop offset="100%" stopColor="#f6e4ad00" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#moonRayHome)" />
      </svg>

      {/* NYC — bottom left */}
      <CityCorner side="left" person={config.you} parts={tParts} night={tNight} ready={ready} SkylineComp={NYCSkyline} lang={lang} />

      {/* Beijing — bottom right */}
      <CityCorner side="right" person={config.her} parts={nParts} night={nNight} ready={ready} SkylineComp={BeijingSkyline} lang={lang} />

      {/* Centerpiece line under the moon */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "52%",
          transform: "translate(-50%, -50%)",
          textAlign: "center",
          color: "#fff5d0",
          fontFamily: "var(--display)",
          fontStyle: "italic",
          textShadow: "0 1px 10px #00000099, 0 0 24px #f6e4ad33",
          pointerEvents: "none",
          maxWidth: "60%",
        }}
      >
        <div
          style={{
            fontSize: 12,
            letterSpacing: ".32em",
            textTransform: "uppercase",
            color: "var(--gold)",
            opacity: 0.95,
          }}
        >
          ❀ &nbsp; {lang === "zh" ? "相隔十二小时" : "twelve hours apart"} &nbsp; ❀
        </div>
        <div
          style={{
            fontFamily: "var(--script)",
            fontSize: "clamp(28px, 3vw, 42px)",
            marginTop: 8,
            color: "#fff5d0",
            lineHeight: 1,
          }}
        >
          {lang === "zh" ? "一片天空，一轮明月" : "one sky, one moon"}
        </div>
        <div style={{ fontSize: 16, marginTop: 6, opacity: 0.9, fontStyle: "italic" }}>
          {lang === "zh" ? "两扇窗，一束光" : "two windows, one light between them"}
        </div>
      </div>
    </div>
  );
}

function CityCorner({
  side,
  person,
  parts,
  night,
  ready,
  SkylineComp,
  lang,
}: {
  side: "left" | "right";
  person: { name: string; city: string };
  parts: CityParts;
  night: boolean;
  ready: boolean;
  SkylineComp: typeof NYCSkyline;
  lang: "en" | "zh";
}) {
  const left = side === "left";
  return (
    <div
      style={{
        position: "absolute",
        bottom: 0,
        [left ? "left" : "right"]: 0,
        width: "52%",
        pointerEvents: "none",
      }}
    >
      {/* small sun/moon over this city */}
      <div
        style={{
          position: "absolute",
          bottom: 120,
          [left ? "left" : "right"]: "16%",
          opacity: 0.9,
          animation: "drift 12s ease-in-out infinite",
        }}
      >
        {night ? <SkyMoon size={44} phase={0.62} glow /> : <Sun size={60} />}
      </div>

      {/* skyline */}
      <div style={{ position: "relative", lineHeight: 0 }}>
        <SkylineComp width="100%" height={110} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: night
              ? "radial-gradient(ellipse 60% 80% at 50% 90%, #f3c59466 0%, transparent 70%)"
              : "radial-gradient(ellipse 60% 80% at 50% 90%, #ffe8b866 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />
        <LanternLights side={side} night={night} />
      </div>

      {/* card */}
      <div
        style={{
          position: "absolute",
          bottom: 24,
          [left ? "left" : "right"]: 28,
          textAlign: left ? "left" : "right",
          color: "#fff5d0",
          fontFamily: "var(--display)",
          textShadow: "0 1px 10px #000000c0, 0 0 18px #00000088",
          maxWidth: 240,
        }}
      >
        <div
          className="script"
          style={{
            fontSize: 44,
            lineHeight: 0.95,
            color: "#fff5d0",
            textShadow: "0 1px 10px #000000c0, 0 0 22px #f6e4ad44",
          }}
        >
          {person.name}
        </div>
        <div style={{ fontSize: 14, fontStyle: "italic", opacity: 0.9, marginTop: 4, letterSpacing: ".02em" }}>
          {lang === "zh" ? (person.city === "New York" ? "纽约" : person.city === "Beijing" ? "北京" : person.city) : person.city}
        </div>
        <div
          style={{
            fontSize: 24,
            fontStyle: "italic",
            marginTop: 8,
            fontVariantNumeric: "tabular-nums",
          }}
          suppressHydrationWarning
        >
          {ready ? parts.timeNice : "—"}
        </div>
        <div className="small-caps" style={{ color: "var(--gold)", marginTop: 4, opacity: 0.95 }} suppressHydrationWarning>
          {ready
            ? lang === "zh"
              ? `${cnWeekday(parts.dayName)} · ${night ? "今夜" : "今日"}`
              : `${parts.dayName} · ${night ? "tonight" : "today"}`
            : "·"}
        </div>
      </div>
    </div>
  );
}

// ─── Countdown ribbon ──────────────────────────────────────────────────────
function CountdownRibbon({
  cd,
  ready,
  reunion,
  lang,
}: {
  cd: { d: number; h: number; m: number; s: number };
  ready: boolean;
  reunion: Date;
  lang: "en" | "zh";
}) {
  const Unit = ({ n, label }: { n: number; label: string }) => (
    <div style={{ textAlign: "center", minWidth: 84, position: "relative" }}>
      <div
        style={{
          fontFamily: "var(--display)",
          fontStyle: "italic",
          fontWeight: 500,
          fontSize: 64,
          lineHeight: 1,
          color: "#fff8e2",
          textShadow: "0 0 24px #f6e4ad55, 0 0 48px #f6e4ad22, 0 2px 0 #00000055",
          fontVariantNumeric: "tabular-nums",
        }}
        suppressHydrationWarning
      >
        {ready ? String(n).padStart(2, "0") : "—"}
      </div>
      <div
        className="small-caps"
        style={{ color: "var(--gold)", marginTop: 8, opacity: 0.95, textShadow: "0 1px 6px #00000099" }}
      >
        {label}
      </div>
    </div>
  );
  return (
    <div
      style={{
        width: "100%",
        maxWidth: 900,
        alignSelf: "center",
        margin: "56px auto 0",
        padding: "0 28px",
        textAlign: "center",
        color: "var(--paper-light)",
        position: "relative",
        zIndex: 2,
      }}
    >
      <div
        className="rule"
        style={{ maxWidth: 520, margin: "0 auto 16px", color: "var(--gold)", whiteSpace: "nowrap" }}
      >
        {lang === "zh" ? "直到再次相见" : "until we meet again"}
      </div>
      <div
        style={{
          fontFamily: "var(--script)",
          fontSize: "clamp(32px, 4vw, 50px)",
          color: "#f7d9c6",
          marginBottom: 22,
          lineHeight: 1,
          textShadow: "0 1px 8px #00000099",
        }}
      >
        {lang === "zh" ? "只剩这么久" : "only this long"}
      </div>
      <div style={{ display: "flex", justifyContent: "center", gap: 18, flexWrap: "wrap" }}>
        <Unit n={cd.d} label={lang === "zh" ? "天" : "days"} />
        <Sep />
        <Unit n={cd.h} label={lang === "zh" ? "时" : "hours"} />
        <Sep />
        <Unit n={cd.m} label={lang === "zh" ? "分" : "minutes"} />
        <Sep />
        <Unit n={cd.s} label={lang === "zh" ? "秒" : "seconds"} />
      </div>
      <div
        style={{
          marginTop: 22,
          fontFamily: "var(--display)",
          fontStyle: "italic",
          fontSize: 19,
          color: "#f7ecd2dd",
          textShadow: "0 1px 8px #00000099",
        }}
      >
        {reunion.toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })}{" "}
        <span style={{ color: "var(--gold)" }}>·</span>{" "}
        {lang === "zh" ? "JFK 到达，长长的拥抱" : "JFK arrivals, the long hug"}
      </div>
    </div>
  );
}

function Sep() {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        color: "var(--gold)",
        fontSize: 38,
        fontFamily: "var(--display)",
        paddingTop: 10,
        textShadow: "0 0 12px #e8c87566",
      }}
    >
      ·
    </div>
  );
}

// ─── Growing star — homepage panel ─────────────────────────────────────────
const STAR_MILESTONES = [7, 30, 100, 365];
type StarRank = {
  name: { en: string; zh: string };
  size: number;
  glow: string;
};
function starRank(streak: number): StarRank {
  if (streak >= 365)
    return { name: { en: "a constellation", zh: "一道星座" }, size: 200, glow: "rgba(232,200,117,0.95)" };
  if (streak >= 100)
    return { name: { en: "a steady star", zh: "一颗稳定的星" }, size: 160, glow: "rgba(232,200,117,0.85)" };
  if (streak >= 30)
    return { name: { en: "a young star", zh: "一颗新星" }, size: 130, glow: "rgba(243,197,148,0.85)" };
  if (streak >= 7)
    return { name: { en: "a glowing ember", zh: "一颗火星" }, size: 105, glow: "rgba(196,122,115,0.8)" };
  if (streak >= 1)
    return { name: { en: "a tiny spark", zh: "一点微光" }, size: 80, glow: "rgba(246,236,208,0.75)" };
  return { name: { en: "asleep", zh: "沉睡" }, size: 56, glow: "rgba(107,91,149,0.6)" };
}
function nextStarMilestone(streak: number) {
  return STAR_MILESTONES.find((m) => m > streak) ?? null;
}
function nextStarRankName(streak: number, lang: "en" | "zh"): string {
  const next = nextStarMilestone(streak);
  if (next === 7) return lang === "zh" ? "一颗火星" : "a glowing ember";
  if (next === 30) return lang === "zh" ? "一颗新星" : "a young star";
  if (next === 100) return lang === "zh" ? "一颗稳定的星" : "a steady star";
  if (next === 365) return lang === "zh" ? "一道星座" : "a constellation";
  return "";
}

function GrowingStarPanel({ lang }: { lang: "en" | "zh" }) {
  const streak = useStreak();
  const checkins = useCheckins();
  const [author] = useAuthor();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const today = todayISO();
  const day = checkins[today] ?? {};
  const youDone = !!day.you;
  const herDone = !!day.her;
  const bothDone = youDone && herDone;

  const r = starRank(streak.streak);
  const next = nextStarMilestone(streak.streak);
  const prevMilestone =
    [0, ...STAR_MILESTONES].filter((m) => m <= streak.streak).pop() ?? 0;
  const span = next ? next - prevMilestone : 1;
  const advanced = next ? streak.streak - prevMilestone : 1;
  const progress = next ? Math.min(1, advanced / span) : 1;

  const ringSize = 260;
  const cx = ringSize / 2;
  const cy = ringSize / 2;
  const radius = ringSize / 2 - 16;
  const circumference = 2 * Math.PI * radius;

  const youName = config.you.petName ?? config.you.name;
  const herName = config.her.petName ?? config.her.name;

  const tend = (a: Author) => {
    const done = a === "you" ? youDone : herDone;
    if (done) return;
    void markCheckin(a);
  };

  const youCardLabel =
    mounted && youDone
      ? lang === "zh"
        ? "今日已照料"
        : "tended today"
      : lang === "zh"
        ? "轻触以照料"
        : "tap to tend";
  const herCardLabel =
    mounted && herDone
      ? lang === "zh"
        ? "今日已照料"
        : "tended today"
      : lang === "zh"
        ? "轻触以照料"
        : "tap to tend";

  const statusLine = (() => {
    if (!mounted) return "·";
    if (bothDone) {
      return lang === "zh"
        ? "你们一同照料了这一天 ✦ 星光更亮一分。"
        : "you tended it together ✦ the star brightens.";
    }
    if (youDone) {
      return lang === "zh"
        ? `等${herName}也来照料，今天才会计入。`
        : `waiting for ${herName} — today counts only when both have tended.`;
    }
    if (herDone) {
      return lang === "zh"
        ? `等${youName}也来照料，今天才会计入。`
        : `waiting for ${youName} — today counts only when both have tended.`;
    }
    return lang === "zh"
      ? "两人都来照料这颗星，今天才算数。"
      : "both of you must tend the star — only then does today count.";
  })();

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 900,
        alignSelf: "center",
        margin: "72px auto 0",
        padding: "0 28px",
        textAlign: "center",
        color: "var(--paper-light)",
        position: "relative",
        zIndex: 2,
      }}
    >
      <div
        className="rule"
        style={{ maxWidth: 520, margin: "0 auto 16px", color: "var(--gold)", whiteSpace: "nowrap" }}
      >
        {lang === "zh" ? "共养之星" : "our growing star"}
      </div>
      <div
        style={{
          fontFamily: "var(--script)",
          fontSize: "clamp(28px, 3.4vw, 42px)",
          color: "#f7d9c6",
          marginBottom: 30,
          lineHeight: 1,
          textShadow: "0 1px 8px #00000099",
        }}
      >
        {lang === "zh" ? "我们一同照料的" : "what we tend together"}
      </div>

      {/* Progress ring with star + day count at center */}
      <div
        style={{
          position: "relative",
          width: ringSize,
          height: ringSize,
          margin: "0 auto",
        }}
      >
        <div
          aria-hidden
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            width: r.size,
            height: r.size,
            transform: "translate(-50%, -50%)",
            borderRadius: "50%",
            background: r.glow,
            boxShadow: `0 0 ${r.size * 1.5}px ${r.glow}, 0 0 ${r.size * 3}px ${r.glow}`,
            animation: "halo-pulse 6s ease-in-out infinite",
            opacity: 0.85,
          }}
        />
        <svg
          width={ringSize}
          height={ringSize}
          style={{ position: "absolute", inset: 0 }}
          aria-hidden
        >
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#f6e4ad22" strokeWidth={2} />
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#e8c875"
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={mounted ? circumference * (1 - progress) : circumference}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{
              filter:
                "drop-shadow(0 0 8px #e8c875aa) drop-shadow(0 0 16px #e8c87555)",
              transition: "stroke-dashoffset 1.2s ease",
            }}
          />
        </svg>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontFamily: "var(--display)",
              fontStyle: "italic",
              fontWeight: 500,
              fontSize: 76,
              lineHeight: 1,
              color: "#fff8e2",
              textShadow:
                "0 0 30px #f6e4ad66, 0 0 60px #f6e4ad33, 0 2px 0 #00000055",
              fontVariantNumeric: "tabular-nums",
            }}
            suppressHydrationWarning
          >
            {mounted ? streak.streak : "—"}
          </div>
          <div
            className="small-caps"
            style={{
              color: "var(--gold)",
              marginTop: 8,
              opacity: 0.95,
              textShadow: "0 1px 6px #00000099",
            }}
          >
            {lang === "zh"
              ? streak.streak === 1
                ? "第 1 天"
                : "连续天数"
              : streak.streak === 1
                ? "day in a row"
                : "days in a row"}
          </div>
          {mounted && next && (
            <div
              style={{
                marginTop: 10,
                fontFamily: "var(--display)",
                fontStyle: "italic",
                fontSize: 13,
                color: "#f7ecd2bb",
                textShadow: "0 1px 6px #00000099",
              }}
              suppressHydrationWarning
            >
              {lang === "zh"
                ? `${advanced} / ${span} 至${nextStarRankName(streak.streak, "zh")}`
                : `${advanced} / ${span} to ${nextStarRankName(streak.streak, "en")}`}
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          marginTop: 22,
          fontFamily: "var(--display)",
          fontStyle: "italic",
          fontSize: "clamp(20px, 2.2vw, 26px)",
          color: "#fff8e2",
          textShadow: "0 0 24px #f6e4ad33",
        }}
      >
        {mounted
          ? lang === "zh"
            ? `你的星是${r.name.zh}。`
            : `your star is ${r.name.en}.`
          : "·"}
      </div>

      {/* Both-must-tend cards */}
      <div
        style={{
          display: "flex",
          gap: 16,
          marginTop: 28,
          flexWrap: "wrap",
          justifyContent: "center",
          maxWidth: 560,
          marginInline: "auto",
        }}
      >
        <TendCard
          name={youName}
          accent={config.you.accent}
          done={mounted && youDone}
          mine={author === "you"}
          label={youCardLabel}
          youBadge={lang === "zh" ? "你" : "you"}
          onTend={() => tend("you")}
        />
        <TendCard
          name={herName}
          accent={config.her.accent}
          done={mounted && herDone}
          mine={author === "her"}
          label={herCardLabel}
          youBadge={lang === "zh" ? "你" : "you"}
          onTend={() => tend("her")}
        />
      </div>

      <div
        style={{
          marginTop: 20,
          fontStyle: "italic",
          color: "#f7ecd2dd",
          fontSize: 15,
          maxWidth: 520,
          lineHeight: 1.6,
          textShadow: "0 1px 6px #00000088",
          marginInline: "auto",
        }}
      >
        {statusLine}
      </div>

      {mounted && streak.totalDays > 0 && (
        <div
          className="small-caps"
          style={{
            color: "#f7ecd299",
            opacity: 0.9,
            textShadow: "0 1px 6px #00000099",
            marginTop: 14,
          }}
        >
          {lang === "zh"
            ? `累计照顾 ${streak.totalDays} 天`
            : `${streak.totalDays} total days tended`}
        </div>
      )}
    </div>
  );
}

function TendCard({
  name,
  accent,
  done,
  mine,
  label,
  youBadge,
  onTend,
}: {
  name: string;
  accent: string;
  done: boolean;
  mine: boolean;
  label: string;
  youBadge: string;
  onTend: () => void;
}) {
  return (
    <button
      type="button"
      onClick={done ? undefined : onTend}
      aria-pressed={done}
      style={{
        flex: "1 1 220px",
        maxWidth: 270,
        padding: "16px 20px",
        borderRadius: 10,
        border: `1px ${done ? "solid" : "dashed"} ${done ? accent : "#f6e4ad55"}`,
        background: done
          ? `linear-gradient(180deg, ${accent}26 0%, ${accent}08 100%)`
          : "rgba(20, 17, 46, 0.25)",
        color: done ? "#fff8e2" : "#f7ecd2cc",
        cursor: done ? "default" : "pointer",
        textAlign: "left",
        fontFamily: "var(--display)",
        transition:
          "border-color .25s ease, background .25s ease, box-shadow .25s ease, transform .15s ease",
        boxShadow: done
          ? `0 0 30px -8px ${accent}aa, inset 0 0 30px -10px ${accent}55`
          : "inset 0 0 0 1px #ffffff08",
        position: "relative",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span
          aria-hidden
          style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            background: done ? accent : "transparent",
            border: done ? "none" : `1px dashed ${accent}88`,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#14112e",
            fontSize: 16,
            fontWeight: 700,
            boxShadow: done
              ? `0 0 14px ${accent}cc, 0 0 28px ${accent}77`
              : "none",
            flex: "0 0 auto",
          }}
        >
          {done ? "✦" : ""}
        </span>
        <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <span
            className="script"
            style={{
              fontSize: 24,
              lineHeight: 1,
              color: done ? "#fff8e2" : "#f7d9c6",
              textShadow: "0 1px 8px #00000099",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {name}
            {mine && (
              <span
                style={{
                  marginLeft: 8,
                  fontFamily: "var(--display)",
                  fontStyle: "italic",
                  fontSize: 13,
                  color: "var(--gold)",
                  opacity: 0.9,
                }}
              >
                · {youBadge}
              </span>
            )}
          </span>
          <span
            className="small-caps"
            style={{
              color: done ? accent : "#f7ecd2aa",
              marginTop: 6,
              fontSize: 11,
              letterSpacing: ".12em",
              textShadow: "0 1px 6px #00000099",
            }}
          >
            {label}
          </span>
        </span>
      </div>
    </button>
  );
}

// ─── The room garden (eight doors) ──────────────────────────────────────────
function RoomsGarden({ lang }: { lang: "en" | "zh" }) {
  return (
    <div
      style={{
        width: "100%",
        margin: "80px auto 0",
        maxWidth: 1240,
        padding: "0 28px",
        position: "relative",
        zIndex: 2,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "end",
          gap: 24,
          marginBottom: 36,
          color: "var(--paper-light)",
        }}
      >
        <div style={{ borderTop: "1px solid #e8c87555", paddingTop: 12, alignSelf: "end" }}>
          <div className="small-caps" style={{ color: "var(--gold)", opacity: 0.9 }}>
            {lang === "zh" ? "目录" : "a table of contents"}
          </div>
          <div
            style={{
              fontFamily: "var(--body)",
              fontStyle: "italic",
              fontSize: 14,
              color: "#f7ecd2aa",
              marginTop: 4,
            }}
          >
            {lang === "zh" ? "为我们留下的几间小屋" : "a few rooms, kept for us"}
          </div>
        </div>

        <div style={{ textAlign: "center" }}>
          <h2
            style={{
              fontStyle: "italic",
              color: "#fff8e2",
              fontWeight: 500,
              textShadow: "0 0 24px #f6e4ad44, 0 2px 0 #00000055",
              fontSize: "clamp(36px, 4.5vw, 60px)",
              lineHeight: 1,
            }}
          >
            {lang === "zh" ? "我们的小小世界" : "our small world"}
          </h2>
          <div
            style={{
              marginTop: 10,
              fontFamily: "var(--script)",
              fontSize: 26,
              color: "#f7d9c6",
              textShadow: "0 1px 8px #00000099",
              lineHeight: 1,
            }}
          >
            {lang === "zh" ? "进来吧，亲爱的" : "come inside, my love"}
          </div>
          <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
            <Flourish />
          </div>
        </div>

        <div
          style={{
            borderTop: "1px solid #e8c87555",
            paddingTop: 12,
            alignSelf: "end",
            textAlign: "right",
          }}
        >
          <div className="small-caps" style={{ color: "var(--gold)", opacity: 0.9 }}>
            {lang === "zh" ? "你我之间" : "kept between us"}
          </div>
          <div
            style={{
              fontFamily: "var(--body)",
              fontStyle: "italic",
              fontSize: 14,
              color: "#f7ecd2aa",
              marginTop: 4,
            }}
          >
            T <span style={{ fontFamily: "var(--script)", color: "var(--gold)" }}>&amp;</span> N
          </div>
        </div>
      </div>

      {/* The asymmetric grid */}
      <div
        className="rooms-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(12, 1fr)",
          gridAutoRows: "minmax(220px, auto)",
          gap: 18,
        }}
      >
        {ROOMS.map((r, i) => (
          <RoomCard key={r.id} room={r} index={i} />
        ))}
      </div>

      <style>{`
        @media (max-width: 880px) {
          .rooms-grid { grid-template-columns: 1fr !important; }
          .rooms-grid > * { grid-column: 1 / -1 !important; }
        }
      `}</style>
    </div>
  );
}

function RoomCard({ room, index }: { room: Room; index: number }) {
  const lang = useLang();
  const loc = room[lang];
  const v = VARIANT_STYLES[room.variant];
  const isNight = room.variant.startsWith("night");
  const num = String(index + 1).padStart(2, "0");

  return (
    <Link
      href={room.href}
      className="room-card"
      style={{
        gridColumn: `span ${room.span}`,
        textDecoration: "none",
        color: v.ink,
        background: v.bg,
        borderRadius: 6,
        position: "relative",
        overflow: "hidden",
        isolation: "isolate",
        boxShadow: isNight
          ? "0 24px 60px -20px rgba(0,0,0,.7), 0 6px 18px -8px rgba(0,0,0,.5), inset 0 0 0 1px #f6e4ad14, inset 0 0 60px -10px #f6e4ad11"
          : "0 1px 0 #fff7 inset, 0 -10px 30px -20px #0006 inset, 0 24px 60px -20px rgba(20,10,30,.55), 0 6px 18px -8px rgba(20,10,30,.35)",
        minHeight: 240,
        display: "block",
        transition: "transform .25s ease",
      }}
    >
      {/* Grain or starry overlay */}
      {!isNight && (
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            opacity: 0.35,
            mixBlendMode: "multiply",
            backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='1.4' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.42  0 0 0 0 0.32  0 0 0 0 0.18  0 0 0 0.4 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`,
            backgroundSize: "200px 200px",
          }}
        />
      )}
      {isNight && (
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            opacity: 0.8,
            backgroundImage: `
              radial-gradient(circle 1px at 14% 18%, #fffae6cc 0 1px, transparent 2px),
              radial-gradient(circle 1.2px at 38% 12%, #fffae6aa 0 1px, transparent 2px),
              radial-gradient(circle 1px at 62% 24%, #fffae688 0 1px, transparent 2px),
              radial-gradient(circle 1.2px at 84% 14%, #fffae6cc 0 1px, transparent 2px),
              radial-gradient(circle 1px at 22% 38%, #fffae677 0 1px, transparent 2px),
              radial-gradient(circle 1px at 76% 44%, #fffae688 0 1px, transparent 2px),
              radial-gradient(circle 1px at 48% 58%, #fffae677 0 1px, transparent 2px)`,
          }}
        />
      )}

      {/* Giant background numeral */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          right: "-8px",
          bottom: "-32px",
          fontFamily: "var(--display)",
          fontStyle: "italic",
          fontWeight: 500,
          fontSize: "clamp(160px, 18vw, 240px)",
          lineHeight: 0.82,
          color: v.number,
          letterSpacing: "-0.04em",
          userSelect: "none",
          pointerEvents: "none",
          textShadow: isNight ? "0 0 30px #f6e4ad22" : "none",
          opacity: 0.55,
        }}
      >
        {num}
      </div>

      {/* Content */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          padding: "20px 22px 22px",
          height: "100%",
          minHeight: 240,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 18,
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              className="small-caps"
              style={{
                color: v.accent,
                opacity: 0.85,
                textShadow: isNight ? "0 1px 6px #00000099" : "none",
              }}
            >
              {lang === "zh" ? `第 ${num} 间` : `room ${num}`}
            </div>
            <div
              style={{
                fontFamily: "var(--display)",
                fontStyle: "italic",
                fontWeight: 500,
                fontSize: room.span >= 6 ? 38 : room.span <= 3 ? 24 : 26,
                lineHeight: 1.05,
                marginTop: 8,
                color: isNight ? "#fff8e2" : "var(--ink)",
                textShadow: isNight ? "0 0 20px #f6e4ad33, 0 2px 0 #00000055" : "none",
                textWrap: "balance",
              }}
            >
              {loc.title}
            </div>
            <div
              style={{
                marginTop: 8,
                fontStyle: "italic",
                fontSize: 14,
                color: isNight ? "#f7d9c6cc" : v.soft,
                textShadow: isNight ? "0 1px 6px #00000088" : "none",
                textWrap: "balance",
              }}
              dangerouslySetInnerHTML={{ __html: loc.sub }}
            />
          </div>
          <div aria-hidden style={{ flex: "0 0 auto", opacity: 0.92, marginTop: -2 }}>
            <RoomArt
              kind={room.art}
              fill={v.artFill}
              accent={v.artAccent}
              size={room.span >= 6 ? 92 : room.span <= 3 ? 64 : 76}
            />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <span
            className="hand"
            style={{
              color: v.accent,
              fontSize: 22,
              lineHeight: 1,
              textShadow: isNight ? "0 1px 6px #00000099" : "none",
            }}
          >
            {loc.invite} →
          </span>
          <span
            style={{
              fontFamily: "var(--display)",
              fontStyle: "italic",
              fontSize: 12,
              letterSpacing: ".06em",
              color: isNight ? "#f7ecd299" : v.soft,
              opacity: 0.85,
              textAlign: "right",
              whiteSpace: "nowrap",
            }}
            dangerouslySetInnerHTML={{ __html: loc.status }}
          />
        </div>
      </div>
    </Link>
  );
}

// Map an English weekday name (from Intl) to a Chinese label.
function cnWeekday(en: string): string {
  const map: Record<string, string> = {
    Monday: "周一",
    Tuesday: "周二",
    Wednesday: "周三",
    Thursday: "周四",
    Friday: "周五",
    Saturday: "周六",
    Sunday: "周日",
  };
  return map[en] ?? en;
}
