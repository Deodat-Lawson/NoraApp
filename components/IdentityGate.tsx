"use client";

import { useEffect, useState } from "react";
import { config, type PersonConfig } from "@/lib/config";
import { useLang } from "@/lib/i18n";
import { useAuthor, type Author } from "@/lib/store";
import { FancyAvatar } from "./FancyAvatar";
import { FallingPetals, Fireflies, Flourish, StarField } from "./sky-pieces";

// First-screen welcome scene. Lives in the new design language: drifting
// petals, fireflies, a faint star field, and two warm avatars under a script
// ampersand. Pre-glows Nora — she's the default. The selection screen shows
// on every visit (no persisted choice) so each person can pick who they are
// before they step inside.

export function IdentityGate() {
  const [mounted, setMounted] = useState(false);
  const [chosen, setChosen] = useState(false);
  const [hover, setHover] = useState<Author | null>("her");
  const [, setAuthor] = useAuthor();
  const lang = useLang();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || chosen) return null;

  const pick = (a: Author) => {
    setAuthor(a);
    setChosen(true);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center px-4 sm:px-6 overflow-y-auto py-8"
      style={{
        background: `
          radial-gradient(ellipse 90% 50% at 20% 105%, #f4a772 0%, #d97a5a55 18%, transparent 40%),
          radial-gradient(ellipse 90% 50% at 80% 105%, #c47a73 0%, #8e4a4a55 18%, transparent 40%),
          radial-gradient(ellipse 140% 90% at 50% 115%,
            #f3c594 0%, #e9a567 8%, #b95c5e 22%, #6e3c63 40%,
            #2a1d4a 62%, #14112e 85%, #0c0a22 100%)`,
      }}
    >
      <StarField count={80} seed={3} />
      <Fireflies count={14} seed={9} />
      <FallingPetals count={8} seed={11} />
      <CrossfadeGlow hovered={hover} />

      <div className="relative max-w-3xl w-full text-center my-auto" style={{ animation: "fadeIn 1.2s ease-out forwards" }}>
        <div className="small-caps" style={{ color: "var(--gold)", letterSpacing: ".4em", marginBottom: 14 }}>
          ✶ &nbsp; {lang === "zh" ? "为两人的小天地" : "a place for two"} &nbsp; ✶
        </div>

        <h1
          style={{
            fontFamily: "var(--display)",
            fontStyle: "italic",
            fontWeight: 500,
            color: "#fff8e2",
            fontSize: "clamp(40px, 6vw, 80px)",
            lineHeight: 1.04,
            textShadow: "0 0 30px #f6e4ad66, 0 0 60px #f6e4ad33, 0 2px 0 #00000055",
          }}
        >
          {lang === "zh" ? "同一片天空下" : config.projectName}
        </h1>
        <p
          className="script"
          style={{
            marginTop: 12,
            color: "#f7d9c6",
            fontSize: "clamp(22px, 2.4vw, 32px)",
            textShadow: "0 1px 8px #00000080",
          }}
        >
          {lang === "zh" ? "今夜是谁在读？" : "who is reading tonight?"}
        </p>

        <div style={{ display: "flex", justifyContent: "center", marginTop: 18 }}>
          <Flourish color="#e8c875" />
        </div>

        <div className="mt-8 sm:mt-14 md:mt-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-14 max-w-2xl mx-auto items-center">
            <IdentityCard
              person={config.you}
              hovered={hover === "you"}
              onHover={(h) => setHover(h ? "you" : "her")}
              onPick={() => pick("you")}
              greeting={lang === "zh" ? "我是 Timmy" : "I'm Timmy"}
            />
            <IdentityCard
              person={config.her}
              hovered={hover === "her"}
              onHover={(h) => setHover(h ? "her" : "you")}
              onPick={() => pick("her")}
              greeting={lang === "zh" ? "我是 Nora" : "I'm Nora"}
              isDefault
            />
          </div>
          <p
            style={{
              marginTop: 28,
              fontFamily: "var(--display)",
              fontStyle: "italic",
              fontSize: 14,
              color: "#f7ecd2aa",
              maxWidth: 460,
              margin: "28px auto 0",
              lineHeight: 1.55,
            }}
          >
            {lang === "zh"
              ? "在角落里随时可以切换身份。这里只有你们两个人——别人看不到。"
              : "you can switch in the corner anytime. nothing is shared with anyone else — this is just your private world."}
          </p>
        </div>
      </div>
    </div>
  );
}

function IdentityCard({
  person,
  hovered,
  onHover,
  onPick,
  greeting,
  isDefault = false,
}: {
  person: PersonConfig;
  hovered: boolean;
  onHover: (hovering: boolean) => void;
  onPick: () => void;
  greeting: string;
  isDefault?: boolean;
}) {
  return (
    <button
      onClick={onPick}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      style={{
        appearance: "none",
        border: 0,
        background: "transparent",
        cursor: "pointer",
        padding: 12,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 18,
        transition: "transform .25s ease, filter .25s ease",
        transform: hovered ? "translateY(-4px)" : "translateY(0)",
        filter: hovered ? "brightness(1.05)" : "brightness(0.92)",
        position: "relative",
      }}
    >
      <div style={{ position: "relative" }}>
        {/* soft halo behind the avatar */}
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: -40,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${person.accent}44 0%, ${person.accent}11 50%, transparent 75%)`,
            filter: "blur(20px)",
            opacity: hovered ? 1 : 0.4,
            transition: "opacity .35s ease",
          }}
        />
        <div style={{ position: "relative", transform: "scale(0.9)" }}>
          <FancyAvatar
            name={person.name}
            accent={person.accent}
            secondaryAccent={person.secondaryAccent}
            photoUrl={person.photoUrl || undefined}
            size={180}
          />
        </div>
        {isDefault && (
          <span
            className="small-caps"
            style={{
              position: "absolute",
              top: -6,
              right: -6,
              padding: "4px 10px",
              borderRadius: 999,
              background: "rgba(0,0,0,0.35)",
              border: "1px solid #f6e4ad55",
              color: "var(--gold)",
              fontSize: 10,
              letterSpacing: ".22em",
              backdropFilter: "blur(6px)",
            }}
          >
            ✶
          </span>
        )}
      </div>
      <div style={{ textAlign: "center" }}>
        <div
          className="script"
          style={{
            fontSize: 48,
            lineHeight: 0.95,
            color: "#fff5d0",
            textShadow: "0 1px 10px #000000c0, 0 0 22px #f6e4ad44",
          }}
        >
          {person.name}
        </div>
        <div
          className="small-caps"
          style={{ color: "var(--gold)", marginTop: 6, opacity: 0.95, textShadow: "0 1px 6px #00000099" }}
        >
          {person.city}
        </div>
        <div
          style={{
            marginTop: 10,
            fontFamily: "var(--display)",
            fontStyle: "italic",
            fontSize: 15,
            color: "#f7ecd2cc",
            textShadow: "0 1px 6px #00000099",
          }}
        >
          {greeting} →
        </div>
      </div>
    </button>
  );
}

// Soft accent glow that drifts toward whichever avatar is being hovered.
function CrossfadeGlow({ hovered }: { hovered: Author | null }) {
  const left = hovered === "you";
  const right = hovered === "her";
  return (
    <>
      <div
        className="absolute pointer-events-none transition-opacity duration-700"
        style={{
          left: "10%",
          top: "50%",
          width: 460,
          height: 460,
          transform: "translateY(-50%)",
          background: `radial-gradient(circle, ${config.you.accent}33 0%, transparent 65%)`,
          opacity: left ? 0.9 : 0.4,
          filter: "blur(40px)",
        }}
        aria-hidden
      />
      <div
        className="absolute pointer-events-none transition-opacity duration-700"
        style={{
          right: "10%",
          top: "50%",
          width: 460,
          height: 460,
          transform: "translateY(-50%)",
          background: `radial-gradient(circle, ${config.her.accent}33 0%, transparent 65%)`,
          opacity: right ? 0.9 : 0.4,
          filter: "blur(40px)",
        }}
        aria-hidden
      />
    </>
  );
}
