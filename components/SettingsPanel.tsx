"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { playChime, startAmbient, stopAmbient } from "@/lib/sound";
import { updateSettings, useSettings } from "@/lib/store";

export function SettingsPanel() {
  const settings = useSettings();
  const t = useT();
  const [open, setOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  // Click-outside to close.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  // Apply ambient state on mount + whenever it changes.
  useEffect(() => {
    if (settings.ambient) startAmbient();
    else stopAmbient();
    return () => stopAmbient();
    // We only want this to react to the boolean.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.ambient]);

  const toggleAmbient = () => {
    updateSettings({ ambient: !settings.ambient });
  };
  const toggleChime = () => {
    updateSettings({ chime: !settings.chime });
    if (!settings.chime) playChime("soft");
  };

  return (
    <div className="relative" ref={popRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="settings"
        className="px-2 py-1 rounded-full text-cream/55 hover:text-cream transition"
        title="settings"
      >
        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </button>

      {open && (
        <div className="fixed sm:absolute right-2 sm:right-0 left-2 sm:left-auto top-16 sm:top-full sm:mt-2 card-surface p-4 sm:w-72 sm:max-w-[calc(100vw-1rem)] animate-fade-in z-50">
          <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-3">
            {t("settings.title")}
          </div>

          <Row
            label={t("settings.ambient.label")}
            sub={t("settings.ambient.sub")}
            on={settings.ambient}
            onToggle={toggleAmbient}
          />
          <Row
            label={t("settings.chime.label")}
            sub={t("settings.chime.sub")}
            on={settings.chime}
            onToggle={toggleChime}
          />

          <div className="mt-3 pt-3 border-t border-cream/10">
            <div className="text-cream/85 text-sm">{t("settings.language.label")}</div>
            <div className="text-cream/55 text-xs">{t("settings.language.sub")}</div>
            <div className="mt-2 inline-flex p-1 rounded-full bg-midnight/60 text-xs">
              {([
                { id: "en", label: "English" },
                { id: "zh", label: "中文" },
              ] as const).map((l) => {
                const active = settings.language === l.id;
                return (
                  <button
                    key={l.id}
                    onClick={() => updateSettings({ language: l.id })}
                    className={`px-3 py-1 rounded-full transition ${
                      active
                        ? "bg-rose/20 text-cream"
                        : "text-cream/60 hover:text-cream"
                    }`}
                  >
                    {l.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 text-[10px] tracking-[0.2em] uppercase text-cream/40">
            {t("settings.privacy")}
          </div>
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  sub,
  on,
  onToggle,
}: {
  label: string;
  sub: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className="w-full flex items-start gap-3 py-2 group text-left"
    >
      <span
        className={`mt-0.5 inline-flex h-5 w-9 rounded-full transition relative ${
          on ? "bg-rose/60" : "bg-twilight/60"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-cream transition-transform ${
            on ? "translate-x-[1.125rem]" : "translate-x-0.5"
          }`}
        />
      </span>
      <span className="flex-1">
        <span className="block text-cream/95 text-sm">{label}</span>
        <span className="block text-cream/55 text-xs">{sub}</span>
      </span>
    </button>
  );
}
