"use client";

// Top chrome shown inside the rooms — brand wordmark on the left, "back to
// the sky" + language toggle on the right. The home page renders its own
// topbar inside LivingSky, so SkyChrome hides itself there.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { LangToggle } from "./LangToggle";
import { SettingsPanel } from "./SettingsPanel";

export function SkyChrome() {
  const pathname = usePathname();
  const lang = useLang();

  if (pathname === "/") return null;

  return (
    <header className="topbar" style={{ position: "relative", zIndex: 30 }}>
      <Link href="/" className="home-link">
        <span style={{ fontStyle: "italic" }}>Timmy</span>
        <span className="amp">&amp;</span>
        <span style={{ fontStyle: "italic" }}>Nora</span>
        <span
          style={{
            marginLeft: 10,
            opacity: 0.55,
            fontFamily: "var(--body)",
            fontSize: 13,
            fontStyle: "italic",
          }}
        >
          {lang === "zh" ? "同一片天空下" : "under one sky"}
        </span>
      </Link>
      <div
        style={{
          display: "flex",
          gap: 18,
          alignItems: "center",
          color: "#efe2c3aa",
          fontFamily: "var(--body)",
          fontSize: 14,
          fontStyle: "italic",
        }}
      >
        <Link href="/" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="moon-mini" style={{ marginRight: 8, verticalAlign: "middle" }} />
          {lang === "zh" ? "回到天空" : "back to the sky"}
        </Link>
        <LangToggle tone="light" />
        <SettingsPanel />
      </div>
    </header>
  );
}
