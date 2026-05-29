"use client";

// The shared chrome for every room (subsection). Renders the editorial header
// — eyebrow with room number + tagline, big italic title, script invitation,
// gold flourish — and wraps the page body in the right reading width so the
// design feels consistent from card to card across the eight rooms.

import { ReactNode } from "react";
import { Flourish } from "./sky-pieces";
import { useLang } from "@/lib/i18n";

export type Bilingual = { en: string; zh: string };

export function RoomShell({
  roomNumber,
  eyebrow,
  title,
  invitation,
  children,
  maxWidth = 980,
  centered = true,
}: {
  // 01–08, written as "01"
  roomNumber: string;
  // The small-caps tagline next to the room number ("love notes & sealed surprises")
  eyebrow: Bilingual;
  // The italic display title ("Letters")
  title: Bilingual;
  // The script handwritten line just below ("come read me")
  invitation: Bilingual;
  children: ReactNode;
  maxWidth?: number;
  centered?: boolean;
}) {
  const lang = useLang();
  return (
    <main
      style={{
        maxWidth,
        margin: "0 auto",
        padding: "16px 28px 96px",
        position: "relative",
        zIndex: 1,
        color: "var(--paper-light)",
      }}
    >
      <header
        style={{
          textAlign: centered ? "center" : "left",
          padding: "16px 0 36px",
          color: "var(--paper-light)",
        }}
      >
        <div
          className="small-caps"
          style={{ color: "var(--gold)", marginBottom: 12, opacity: 0.95 }}
        >
          {lang === "zh"
            ? `第 ${roomNumber} 间 · ${eyebrow.zh}`
            : `room ${roomNumber} · ${eyebrow.en}`}
        </div>
        <h1
          style={{
            fontStyle: "italic",
            fontWeight: 500,
            color: "#fff8e2",
            textShadow: "0 0 24px #f6e4ad44, 0 2px 0 #00000055",
          }}
        >
          {lang === "zh" ? title.zh : title.en}
        </h1>
        <div
          className="script"
          style={{
            marginTop: 10,
            fontSize: 26,
            color: "#f7d9c6",
            lineHeight: 1,
            textShadow: "0 1px 8px #00000099",
          }}
        >
          {lang === "zh" ? invitation.zh : invitation.en}
        </div>
        <div style={{ display: "flex", justifyContent: centered ? "center" : "flex-start", marginTop: 14 }}>
          <Flourish color="#e8c875" />
        </div>
      </header>

      {children}
    </main>
  );
}

// A reusable "paper" card that picks up the new design's deckled cream
// surface — use it for letters, notes, capsules, anything that should feel
// like an artifact rather than a UI panel.
export function PaperCard({
  children,
  className = "",
  style = {},
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div className={`paper ${className}`} style={{ padding: 22, ...style }}>
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
}

// Small-caps section divider with the gold rule on both sides.
export function RoomRule({ children }: { children: ReactNode }) {
  return (
    <div className="rule" style={{ marginTop: 36, marginBottom: 18 }}>
      {children}
    </div>
  );
}
