"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { config } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { CitySide } from "./CitySide";
import { DailySpark } from "./DailySpark";
import { Dashboard } from "./Dashboard";
import {
  localHourIn,
  moonPhase,
  offsetPhrase,
} from "@/lib/sky";
import { Moon } from "./Moon";

const Stars3D = dynamic(() => import("./three/Stars3D").then((m) => m.Stars3D), {
  ssr: false,
});
const HeroAtmosphere = dynamic(
  () => import("./three/HeroAtmosphere").then((m) => m.HeroAtmosphere),
  { ssr: false }
);

export function HomeSky() {
  // Tick every second so clocks and the sky stay alive.  We start with `null`
  // and only set the real Date once mounted on the client — otherwise the
  // server-rendered HTML and the client's first render disagree (the server's
  // clock and the visitor's clock are different), causing hydration warnings.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  if (!now) {
    return (
      <main className="relative min-h-screen w-full overflow-hidden sky-canvas flex items-center justify-center">
        <div className="text-center animate-fade-in">
          <div className="flex items-center justify-center gap-3 text-gold/90 text-sm mb-3">
            <span>✦</span><span>✶</span><span>✦</span>
          </div>
          <h1 className="font-serif text-3xl md:text-5xl text-cream tracking-wide">
            {config.projectName}
          </h1>
          <p className="mt-2 font-serif italic text-cream/70">
            {config.tagline}
          </p>
        </div>
      </main>
    );
  }

  const youHour = localHourIn(config.you.timeZone, now);
  const herHour = localHourIn(config.her.timeZone, now);
  const phase = moonPhase(now);
  const offset = offsetPhrase(
    config.you.timeZone,
    config.her.timeZone,
    config.you.name,
    config.her.name,
    now
  );

  return (
    <main className="relative min-h-screen w-full overflow-hidden">
      {/* Hero — the dual sky. Slightly shorter than full-screen so the
       *  dashboard peeks above the fold and the page reads as a dashboard
       *  with a beautiful header rather than two separate scenes. */}
      <section className="relative h-[92vh] min-h-[560px] md:h-[88vh] md:min-h-[640px] w-full flex flex-col md:flex-row">
        <div className="flex-1 relative border-b md:border-b-0 md:border-r border-cream/5">
          <CitySide
            name={config.you.name}
            city={config.you.city}
            timeZone={config.you.timeZone}
            hour={youHour}
            side="left"
            now={now}
          />
        </div>
        <div className="flex-1 relative">
          <CitySide
            name={config.her.name}
            city={config.her.city}
            timeZone={config.her.timeZone}
            hour={herHour}
            side="right"
            now={now}
          />
        </div>

        {/* Atmospheric Three.js layer — nebula plate, drifting dust, comets,
         *  and a glowing thread connecting Timothy's star to Nora's star.
         *  Sits above the city panels but below the moon and headline copy. */}
        <HeroAtmosphere className="z-[5]" />

        {/* The 3D moon hangs in the middle, on top of both panels. */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <div className="origin-center scale-[0.78] sm:scale-90 md:scale-100">
            <Moon phase={phase} size={220} />
          </div>
          <div className="mt-2 md:mt-3 text-center px-4 sm:px-6 max-w-md">
            <div className="font-hand text-xl sm:text-2xl text-cream/95">
              tonight you are both under a {phase.name}.
            </div>
            <div className="mt-2 text-[10px] sm:text-xs uppercase tracking-[0.25em] sm:tracking-[0.3em] text-lavender/70">
              {offset}
            </div>
          </div>
        </div>

        {/* Tagline near the top of the sky, below the floating nav. */}
        <div className="absolute inset-x-0 top-20 md:top-24 flex flex-col items-center pointer-events-none px-4">
          <div className="flex items-center gap-3 text-gold/90 text-sm">
            <span>✦</span><span>✶</span><span>✦</span>
          </div>
          <h1 className="mt-2 md:mt-3 font-serif text-2xl sm:text-3xl md:text-5xl text-cream tracking-wide animate-fade-in">
            {config.projectName}
          </h1>
          <p className="mt-1 font-serif italic text-cream/70 text-xs sm:text-sm md:text-base">
            {config.tagline}
          </p>
        </div>

        {/* Scroll cue at the bottom of the hero so it's obvious the dashboard is below. */}
        <ScrollCue />
      </section>

      {/* The dashboard. Everything else lives here as bento cards. */}
      <section className="relative bg-midnight">
        <Stars3D density={700} depth={32} className="z-0" />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-28 sm:pt-12 sm:pb-28 md:pt-16 md:pb-24 flex flex-col items-center gap-6 sm:gap-8">
          {/* The daily ritual sits above everything — the one card that pulls
           *  both of you back every day. Everything else is supporting cast. */}
          <DailySpark />
          <Dashboard />
        </div>
      </section>
    </main>
  );
}

function ScrollCue() {
  const t = useT();
  return (
    <div className="absolute inset-x-0 bottom-6 flex flex-col items-center pointer-events-none animate-fade-in">
      <div className="text-[10px] uppercase tracking-[0.4em] text-cream/55">
        {t("dashboard.yourDashboardBelow")}
      </div>
      <svg
        width={22}
        height={28}
        viewBox="0 0 22 28"
        className="mt-2 animate-bounce text-cream/55"
        style={{ animationDuration: "2s" }}
      >
        <path
          d="M11 2 L11 22 M3 16 L11 24 L19 16"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    </div>
  );
}
