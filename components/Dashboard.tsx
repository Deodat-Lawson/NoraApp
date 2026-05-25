"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { config } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { questionForDate } from "@/lib/questions";
import {
  daysUntil,
  formatClock,
  greatCircleKm,
  localHourIn,
  prettySince,
  timeSince,
} from "@/lib/sky";
import {
  authorName,
  capsuleStatus,
  memoriesOnThisDay,
  todayISO,
  useAuthor,
  useCapsules,
  useCoupons,
  useDailyAnswers,
  useMemories,
  useNotes,
  useStreak,
  type Author,
} from "@/lib/store";
import { FancyAvatar } from "./FancyAvatar";
import { MoodCheckin } from "./MoodCheckin";
import { ThinkingOfYou } from "./ThinkingOfYou";

// The 3D globe canvas — lazy-loaded so three.js never touches SSR.
const Globe3D = dynamic(
  () => import("./three/Globe3D").then((m) => m.Globe3D),
  { ssr: false, loading: () => <div style={{ height: 320 }} /> }
);

// The dashboard is the entire home page below the hero. A bento-box grid of
// cards, every one of which adapts to whichever of the two of you is reading.

export function Dashboard() {
  const [author] = useAuthor();
  const me = author === "you" ? config.you : config.her;
  const partnerKey: Author = author === "you" ? "her" : "you";
  const partner = author === "you" ? config.her : config.you;

  // Tick once a minute for clocks and "since" calculations.
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  return (
    <div className="w-full max-w-6xl space-y-4 sm:space-y-5">
      <GreetingCard
        me={me}
        partner={partner}
        partnerKey={partnerKey}
        now={now}
      />

      <OnThisDayRow />

      {/* Top bento — the headline moments. */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <CountdownCard now={now} partnerName={partner.name} />
        <GlobeCard />
      </div>

      {/* Daily ritual row. */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        <DaysTogetherCard now={now} />
        <TodayQuestionCard author={author} partner={partner} />
        <StreakCard />
      </div>

      {/* Moods + Thinking of You. */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          <MoodCard owner="you" />
          <MoodCard owner="her" />
        </div>
        <ThinkingOfYouCard partner={partner} />
      </div>

      {/* Action cards. */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        <CapsulesCard />
        <CouponsCard partnerKey={partnerKey} accent={me.accent} />
        <RecentWhispersCard partnerKey={partnerKey} />
      </div>

      <FooterCard />
    </div>
  );
}

// ── Cards ──────────────────────────────────────────────────────────────────

type Person = (typeof config)["you"];

function GreetingCard({
  me,
  partner,
  partnerKey,
  now,
}: {
  me: Person;
  partner: Person;
  partnerKey: Author;
  now: Date;
}) {
  const t = useT();
  const myHour = localHourIn(me.timeZone, now);
  const greeting = greetingFor(myHour, t);
  const partnerHour = localHourIn(partner.timeZone, now);
  const sleepy = partnerHour < 7 || partnerHour > 22;

  return (
    <Card
      span="full"
      accent={me.accent}
      noHover
      className="relative overflow-hidden"
    >
      <div
        className="absolute -top-16 -right-12 w-72 h-72 rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${me.accent}55 0%, transparent 60%)`,
          filter: "blur(12px)",
          opacity: 0.7,
        }}
        aria-hidden
      />
      <div className="relative flex flex-col md:flex-row gap-4 sm:gap-6 md:items-center">
        <div className="flex items-start gap-4 md:contents">
          <div className="shrink-0">
            <FancyAvatar
              name={me.name}
              accent={me.accent}
              secondaryAccent={me.secondaryAccent}
              photoUrl={me.photoUrl || undefined}
              size={72}
              interactive={false}
            />
          </div>
          <div className="flex-1 min-w-0">
            <div
              className="text-[10px] uppercase tracking-[0.3em] sm:tracking-[0.4em]"
              style={{ color: me.accent }}
            >
              {t("dashboard.yourSkyToday")}
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl text-cream mt-1 leading-tight">
              {greeting}, {me.name.toLowerCase()}.
            </h2>
            {me.motto && (
              <p className="mt-2 font-hand text-xl sm:text-2xl text-cream/85">
                "{me.motto}"
              </p>
            )}
          </div>
        </div>
        <div className="hidden md:block w-px h-20 bg-cream/10" />
        <div className="text-left">
          <div className="text-[10px] uppercase tracking-[0.3em] text-cream/55">
            {t("dashboard.partnerRightNow", { name: partner.name.toLowerCase() })}
          </div>
          <div className="font-serif text-cream text-2xl tabular-nums leading-tight mt-1">
            {formatClock(partner.timeZone, now)}
          </div>
          <div className="text-xs text-cream/60 mt-0.5">
            {partner.city} · {sleepy ? t("dashboard.asleep") : t("dashboard.awake")}
          </div>
        </div>
      </div>
    </Card>
  );
}

function OnThisDayRow() {
  const t = useT();
  const memories = useMemories();
  const items = useMemo(() => memoriesOnThisDay(memories), [memories]);
  if (items.length === 0) return null;
  const first = items[0];
  const year = new Date(first.date + "T00:00:00").getFullYear();
  const yearsAgo = new Date().getFullYear() - year;

  return (
    <Link href="/constellation">
      <Card span="full" accent="#F2C75C">
        <div className="flex items-center gap-4">
          {first.photoDataUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={first.photoDataUrl}
              alt=""
              className="w-16 h-16 rounded-xl object-cover shrink-0"
            />
          ) : (
            <div
              className="w-16 h-16 rounded-xl grid place-items-center shrink-0 text-cream/85 text-2xl"
              style={{
                background:
                  "linear-gradient(135deg, #3A2E6E 0%, #6B5B95 100%)",
              }}
            >
              ✶
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-[10px] uppercase tracking-[0.3em] text-gold/85">
              {t("dashboard.onThisDay")}{" "}
              {yearsAgo > 0 &&
                `· ${
                  yearsAgo === 1
                    ? t("dashboard.yearAgo")
                    : t("dashboard.yearsAgo", { n: yearsAgo })
                }`}
            </div>
            <div className="font-serif text-cream text-lg truncate">
              {first.title}
            </div>
            {first.caption && (
              <div className="text-xs text-cream/65 truncate italic mt-0.5">
                {first.caption}
              </div>
            )}
          </div>
          <span className="text-cream/45 text-xs uppercase tracking-[0.3em] shrink-0">
            {t("dashboard.relive")}
          </span>
        </div>
      </Card>
    </Link>
  );
}

function CountdownCard({
  now,
  partnerName,
}: {
  now: Date;
  partnerName: string;
}) {
  const t = useT();
  const days = daysUntil(config.reunionDate, now);
  const isWarm = days >= 0 && days <= 14;

  let huge: string;
  let line: string;
  if (days < 0) {
    huge = `${Math.abs(days)}`;
    line = t("dashboard.daysSinceReunion", { name: partnerName.toLowerCase() });
  } else if (days === 0) {
    huge = "❤";
    line = t("dashboard.today");
  } else if (days === 1) {
    huge = "1";
    line = t("dashboard.dayToReunion", { name: partnerName.toLowerCase() });
  } else {
    huge = `${days}`;
    line = t("dashboard.daysToReunion", { name: partnerName.toLowerCase() });
  }

  return (
    <Card accent="#FFD3A5" className="text-center" noHover>
      <div className="text-[10px] uppercase tracking-[0.4em] text-lavender/80 mb-3">
        {t("dashboard.reunion")}
      </div>
      <div
        className="font-serif tabular-nums leading-none"
        style={{
          fontSize: "clamp(3.5rem, 9vw, 6.5rem)",
          color: isWarm ? "#FFD3A5" : "#FFF6EC",
          textShadow: isWarm
            ? "0 0 40px rgba(255,211,165,0.55), 0 0 100px rgba(244,167,185,0.35)"
            : "0 0 30px rgba(255,246,236,0.4)",
        }}
      >
        {huge}
      </div>
      <p className="mt-3 font-serif italic text-cream/85 text-sm md:text-base">
        {line}
      </p>
      <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-cream/40">
        {new Date(config.reunionDate + "T00:00:00").toLocaleDateString(undefined, {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </p>
    </Card>
  );
}

function GlobeCard() {
  const t = useT();
  const distanceKm = greatCircleKm(
    config.you.lat,
    config.you.lon,
    config.her.lat,
    config.her.lon
  );
  return (
    <Card accent="#C9B8E8" className="overflow-hidden" noHover>
      <div className="text-[10px] uppercase tracking-[0.4em] text-lavender/80 mb-2 text-center">
        {t("dashboard.spaceBetween")}
      </div>
      <div className="font-serif italic text-cream/85 text-center text-sm">
        {t("dashboard.kmOfEarth", { km: Math.round(distanceKm).toLocaleString() })}
      </div>
      <div className="-mt-2 -mb-2">
        <Globe3D
          youLat={config.you.lat}
          youLon={config.you.lon}
          herLat={config.her.lat}
          herLon={config.her.lon}
          height={320}
        />
      </div>
      <div className="text-center text-[10px] tracking-[0.3em] uppercase text-cream/60 mt-0">
        <span style={{ color: config.you.accent }}>● {config.you.city}</span>
        <span className="mx-2 text-dusk">·</span>
        <span style={{ color: config.her.accent }}>● {config.her.city}</span>
      </div>
    </Card>
  );
}

function DaysTogetherCard({ now }: { now: Date }) {
  const t = useT();
  const since = timeSince(config.anniversary, now);
  const monthAnniversary = since.days === 0 && since.totalDays > 0;
  const yearAnniversary = monthAnniversary && since.months === 0;

  return (
    <Card accent="#F2C75C" className="text-center">
      <div className="text-[10px] uppercase tracking-[0.4em] text-lavender/80 mb-2">
        {t("dashboard.weHaveBeenUs")}
      </div>
      <div className="font-serif text-xl md:text-2xl text-cream leading-snug">
        {prettySince(since)}
      </div>
      <div className="mt-2 font-hand text-xl text-rose/90">
        {yearAnniversary
          ? t("dashboard.happyAnniversary")
          : monthAnniversary
          ? t("dashboard.monthCloser")
          : t("dashboard.daysCounting", { n: since.totalDays.toLocaleString() })}
      </div>
    </Card>
  );
}

function TodayQuestionCard({
  author,
  partner,
}: {
  author: Author;
  partner: Person;
}) {
  const t = useT();
  const date = todayISO();
  const question = questionForDate(date);
  const answers = useDailyAnswers();
  const today = answers[date] ?? {};
  const mine = today[author];
  const other: Author = author === "you" ? "her" : "you";
  const theirs = today[other];

  let line: string;
  let color = "rgba(255,246,236,0.6)";
  if (mine && theirs) {
    line = t("dashboard.bothAnswered");
    color = "#F2C75C";
  } else if (mine) {
    line = t("dashboard.waitingForPartner", { name: authorName(other).toLowerCase() });
  } else if (theirs) {
    line = t("dashboard.partnerAnswered", { name: authorName(other).toLowerCase() });
    color = partner.accent;
  } else {
    line = t("dashboard.neitherAnswered");
  }

  return (
    <Link href="/today">
      <Card accent="#C9B8E8">
        <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-2">
          {t("dashboard.todaysQuestion")}
        </div>
        <p className="font-serif text-cream/95 leading-snug line-clamp-3 text-sm">
          {question}
        </p>
        <div className="mt-3 text-xs" style={{ color }}>
          {line}
        </div>
      </Card>
    </Link>
  );
}

function StreakCard() {
  const t = useT();
  const streak = useStreak();
  return (
    <Card accent="#F2C75C">
      <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-2">
        {t("dashboard.growingStar")}
      </div>
      <div className="flex items-baseline gap-3">
        <span
          className="font-serif text-5xl tabular-nums leading-none"
          style={{ color: "#F2C75C" }}
        >
          {streak.streak}
        </span>
        <span className="text-cream/70 text-sm">
          {streak.streak === 1
            ? t("dashboard.dayInARow")
            : t("dashboard.daysInARow", { n: streak.streak })}
        </span>
      </div>
      <div className="mt-3 text-xs text-cream/55">
        {t("dashboard.totalDaysTended", { n: streak.totalDays })}
      </div>
    </Card>
  );
}

function MoodCard({ owner }: { owner: Author }) {
  // MoodCheckin already has the card-surface chrome — render it directly.
  return <MoodCheckin owner={owner} />;
}

function ThinkingOfYouCard({ partner }: { partner: Person }) {
  const t = useT();
  return (
    <Card accent={partner.accent} className="flex flex-col items-center text-center" noHover>
      <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-3">
        {t("dashboard.sayHello")}
      </div>
      <ThinkingOfYou partnerName={partner.name} />
    </Card>
  );
}

function CapsulesCard() {
  const t = useT();
  const capsules = useCapsules();
  const now = new Date();
  const ready = capsules.filter((c) => capsuleStatus(c, now) === "unlockable");
  const sealed = capsules.filter((c) => capsuleStatus(c, now) === "sealed");

  const empty = capsules.length === 0;

  return (
    <Link href="/capsules">
      <Card accent="#F2C75C">
        <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-2">
          {t("dashboard.timeCapsules")}
        </div>
        {empty ? (
          <p className="text-sm text-cream/65">
            {t("dashboard.capsulesEmpty")}
          </p>
        ) : (
          <ul className="space-y-1 text-sm">
            {ready.length > 0 && (
              <li className="text-gold">{t("dashboard.capsulesReady", { n: ready.length })}</li>
            )}
            {sealed.length > 0 && (
              <li className="text-cream/70">{t("dashboard.capsulesSealed", { n: sealed.length })}</li>
            )}
          </ul>
        )}
      </Card>
    </Link>
  );
}

function CouponsCard({
  partnerKey,
  accent,
}: {
  partnerKey: Author;
  accent: string;
}) {
  const t = useT();
  const coupons = useCoupons();
  const forMe = coupons.filter(
    (c) =>
      c.from === partnerKey &&
      !c.redeemed &&
      (!c.expiresOn || new Date(c.expiresOn + "T23:59:59") >= new Date())
  );

  return (
    <Link href="/play">
      <Card accent={accent}>
        <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-2">
          {t("dashboard.coupons")}
        </div>
        {forMe.length > 0 ? (
          <>
            <div className="text-sm" style={{ color: accent }}>
              {t("dashboard.couponsForYou", { n: forMe.length })}
            </div>
            <div className="mt-1 text-xs text-cream/70 italic line-clamp-2">
              "{forMe[0].title}"
            </div>
          </>
        ) : (
          <p className="text-sm text-cream/65">{t("dashboard.couponsEmpty")}</p>
        )}
      </Card>
    </Link>
  );
}

function RecentWhispersCard({ partnerKey }: { partnerKey: Author }) {
  const t = useT();
  const notes = useNotes();
  const now = Date.now();
  const fromPartner = notes
    .filter(
      (n) => n.author === partnerKey && (n.unsealAt == null || n.unsealAt <= now)
    )
    .slice(0, 2);

  if (fromPartner.length === 0) {
    return (
      <Link href="/whispers">
        <Card accent="#C9B8E8">
          <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-2">
            {t("dashboard.whispers")}
          </div>
          <p className="text-sm text-cream/65">{t("dashboard.whispersEmpty")}</p>
        </Card>
      </Link>
    );
  }

  return (
    <Link href="/whispers">
      <Card accent="#F4A7B9">
        <div className="text-[10px] uppercase tracking-[0.3em] text-lavender/80 mb-2">
          {partnerKey === "her"
            ? t("dashboard.recentlyFromHer")
            : t("dashboard.recentlyFromHim")}
        </div>
        <ul className="space-y-2">
          {fromPartner.map((n) => (
            <li key={n.id} className="border-l-2 border-rose/40 pl-3">
              <p className="text-sm text-cream/90 italic line-clamp-2">
                {n.body}
              </p>
              <span className="text-[10px] uppercase tracking-[0.25em] text-cream/45">
                {relative(n.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </Link>
  );
}

function FooterCard() {
  return (
    <div className="text-center pt-4 pb-2 opacity-80">
      <div className="text-gold/70 text-sm tracking-[0.4em]">✦ · ✶ · ✦</div>
      <p className="mt-3 font-serif italic text-cream/55 text-sm max-w-md mx-auto">
        {config.moonGreeting}
      </p>
    </div>
  );
}

// ── Card primitive ────────────────────────────────────────────────────────

function Card({
  accent,
  children,
  className = "",
  span,
  noHover = false,
}: {
  accent: string;
  children: React.ReactNode;
  className?: string;
  span?: "full";
  noHover?: boolean;
}) {
  return (
    <div
      className={`card-surface p-4 sm:p-5 md:p-6 h-full transition ${
        noHover ? "" : "hover:scale-[1.01]"
      } ${span === "full" ? "" : ""} ${className}`}
      style={{ borderColor: `${accent}33` }}
    >
      {children}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────

function greetingFor(hour: number, t: ReturnType<typeof useT>): string {
  if (hour < 5) return t("dashboard.greeting.lateNight");
  if (hour < 12) return t("dashboard.greeting.morning");
  if (hour < 17) return t("dashboard.greeting.afternoon");
  if (hour < 21) return t("dashboard.greeting.evening");
  return t("dashboard.greeting.night");
}

function relative(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "moments ago";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}
