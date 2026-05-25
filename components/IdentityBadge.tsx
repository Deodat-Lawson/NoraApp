"use client";

import { useEffect, useState } from "react";
import { config, type PersonConfig } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { useAuthor, type Author } from "@/lib/store";
import { FancyAvatar } from "./FancyAvatar";

// The identity badge in the bottom-left corner.
//
// Two avatars visible side-by-side — the active one bright and lifted, the
// partner's dimmed and slightly desaturated.  Tapping your own avatar is a
// no-op (visual feedback only).  Tapping the partner's avatar opens a
// confirmation dialog *first* — switching is deliberate, not casual, so you
// can't accidentally write notes "as Nora" while you're using Tim's phone.
//
// There's no keyboard shortcut for switching, and there's no shortcut to
// dismiss the confirmation either.

const META: Record<Author, PersonConfig> = {
  you: config.you,
  her: config.her,
};

export function IdentityBadge() {
  const [author, setAuthor] = useAuthor();
  const [mounted, setMounted] = useState(false);
  const [confirming, setConfirming] = useState<Author | null>(null);
  const t = useT();

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;
  const me = META[author];

  const requestSwitch = (a: Author) => {
    if (a === author) return; // tap on yourself = no-op
    setConfirming(a);
  };

  const confirmSwitch = () => {
    if (!confirming) return;
    setAuthor(confirming);
    setConfirming(null);
  };

  const target = confirming ? META[confirming] : null;

  return (
    <>
      <div className="fixed bottom-5 left-5 z-40">
        <div
          className="card-surface flex items-center gap-1 px-2 py-2"
          title={t("badge.tapToSwitch")}
        >
          <AvatarChip
            person={META.you}
            active={author === "you"}
            onClick={() => requestSwitch("you")}
          />
          <AvatarChip
            person={META.her}
            active={author === "her"}
            onClick={() => requestSwitch("her")}
          />
        </div>

        {/* Hint label below — vanishes on mobile to keep things tidy. */}
        <div className="hidden sm:flex justify-center mt-1.5">
          <span className="text-[9px] uppercase tracking-[0.3em] text-cream/40">
            {t("badge.youAre")} <span className="text-cream/85">{me.name}</span>
          </span>
        </div>
      </div>

      {target && confirming && (
        <SwitchDialog
          target={target}
          self={me}
          onCancel={() => setConfirming(null)}
          onConfirm={confirmSwitch}
        />
      )}
    </>
  );
}

function AvatarChip({
  person,
  active,
  onClick,
}: {
  person: PersonConfig;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={person.name}
      aria-pressed={active}
      className={`relative rounded-full transition-all duration-300 ${
        active ? "scale-110 cursor-default" : "scale-95 hover:scale-100"
      }`}
      style={{
        opacity: active ? 1 : 0.4,
        filter: active ? "none" : "saturate(0.6) brightness(0.85)",
      }}
    >
      {/* Active-ring glow */}
      {active && (
        <span
          className="absolute inset-0 rounded-full pointer-events-none animate-breathe"
          style={{
            background: `radial-gradient(circle, ${person.accent}44 0%, transparent 70%)`,
            transform: "scale(1.6)",
            filter: "blur(6px)",
          }}
          aria-hidden
        />
      )}
      <FancyAvatar
        name={person.name}
        accent={person.accent}
        secondaryAccent={person.secondaryAccent}
        photoUrl={person.photoUrl || undefined}
        size={44}
        orbiting={false}
        interactive={false}
      />
      {/* Lock badge on the inactive partner avatar — a small hint that this
       *  isn't a one-tap toggle.  Subtle so it doesn't read as forbidding. */}
      {!active && (
        <span
          aria-hidden
          className="absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full bg-midnight/90 border border-lavender/30"
          style={{ width: 14, height: 14 }}
        >
          <svg width={8} height={8} viewBox="0 0 24 24" fill="none" stroke="#C9B8E8" strokeWidth={2.5}>
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11 V7 a4 4 0 1 1 8 0 V11" />
          </svg>
        </span>
      )}
    </button>
  );
}

function SwitchDialog({
  target,
  self,
  onCancel,
  onConfirm,
}: {
  target: PersonConfig;
  self: PersonConfig;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useT();

  // ESC dismisses without switching — the safe default.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[55] flex items-center justify-center p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="switch-title"
    >
      <div className="absolute inset-0 bg-midnight/85 backdrop-blur-md" aria-hidden />
      <div
        className="relative card-surface max-w-md w-full p-6 md:p-7 animate-fade-in text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center mb-4">
          <FancyAvatar
            name={target.name}
            accent={target.accent}
            secondaryAccent={target.secondaryAccent}
            photoUrl={target.photoUrl || undefined}
            size={100}
            interactive={false}
          />
        </div>

        <h2
          id="switch-title"
          className="font-serif text-2xl text-cream leading-snug"
        >
          {t("switch.title", { name: target.name })}
        </h2>

        <p className="mt-3 text-sm text-cream/75 leading-relaxed">
          {t("switch.body", { name: target.name })}
        </p>

        <div className="mt-6 flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 justify-center">
          <button
            onClick={onCancel}
            className="rounded-full px-5 py-2 text-sm text-cream/75 hover:text-cream border border-lavender/20 transition"
          >
            {t("switch.cancel", { self: self.name })}
          </button>
          <button
            onClick={onConfirm}
            className="rounded-full px-5 py-2 text-sm font-medium text-midnight transition hover:scale-[1.02]"
            style={{
              background: `linear-gradient(135deg, ${target.accent} 0%, ${target.secondaryAccent} 100%)`,
              boxShadow: `0 0 24px ${target.accent}55`,
            }}
          >
            {t("switch.confirm", { name: target.name })}
          </button>
        </div>
      </div>
    </div>
  );
}
