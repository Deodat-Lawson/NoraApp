"use client";

// EN / 中 segmented toggle. Wired to the existing settings store so it stays
// in sync with the language menu inside SettingsPanel.

import { useEffect } from "react";
import { updateSettings, useSettings } from "@/lib/store";

export function LangToggle({ tone = "light" }: { tone?: "light" | "dark" }) {
  const settings = useSettings();
  const lang = settings.language ?? "en";

  // Mirror the chosen language onto <body> so .lang-zh CSS rules apply.
  useEffect(() => {
    document.body.classList.toggle("lang-zh", lang === "zh");
    document.documentElement.setAttribute("lang", lang === "zh" ? "zh" : "en");
  }, [lang]);

  const isLight = tone === "light";
  const baseStyle: React.CSSProperties = {
    appearance: "none",
    border: 0,
    cursor: "pointer",
    padding: "5px 11px",
    fontFamily: "var(--display)",
    fontSize: 13,
    letterSpacing: ".06em",
    background: "transparent",
    color: isLight ? "#f7ecd2cc" : "var(--ink-soft)",
    transition: "background .15s ease, color .15s ease",
    borderRadius: 999,
  };
  const activeStyle: React.CSSProperties = {
    background: isLight ? "#f6e4ad22" : "#2a1f3d12",
    color: isLight ? "#fff8e2" : "var(--ink)",
    boxShadow: isLight ? "inset 0 0 0 1px #f6e4ad55" : "inset 0 0 0 1px #2a1f3d33",
  };

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: 2,
        gap: 2,
        borderRadius: 999,
        background: isLight ? "rgba(0,0,0,.18)" : "rgba(255,255,255,.4)",
        border: isLight ? "1px solid #f6e4ad22" : "1px solid #2a1f3d22",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
      }}
      role="group"
      aria-label="Language"
    >
      <button
        onClick={() => updateSettings({ language: "en" })}
        style={{ ...baseStyle, ...(lang === "en" ? activeStyle : {}) }}
        aria-pressed={lang === "en"}
      >
        EN
      </button>
      <button
        onClick={() => updateSettings({ language: "zh" })}
        style={{
          ...baseStyle,
          ...(lang === "zh" ? activeStyle : {}),
          fontFamily: '"Noto Serif SC", var(--display)',
          fontSize: 14,
        }}
        aria-pressed={lang === "zh"}
      >
        中
      </button>
    </div>
  );
}
