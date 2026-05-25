"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n";
import { SettingsPanel } from "./SettingsPanel";

const ROOMS = [
  { href: "/", key: "nav.sky" as const, symbol: "✦" },
  { href: "/whispers", key: "nav.whispers" as const, symbol: "✶" },
  { href: "/today", key: "nav.today" as const, symbol: "✷" },
  { href: "/constellation", key: "nav.stars" as const, symbol: "✧" },
  { href: "/someday", key: "nav.someday" as const, symbol: "·" },
  { href: "/play", key: "nav.play" as const, symbol: "❀" },
  { href: "/capsules", key: "nav.capsules" as const, symbol: "✉" },
];

export function ConstellationNav() {
  const pathname = usePathname();
  const t = useT();

  return (
    <nav className="fixed top-4 inset-x-0 z-40 flex justify-center pointer-events-none px-3">
      <div className="pointer-events-auto card-surface px-2 sm:px-3 py-2 flex items-center gap-0.5 sm:gap-1 text-sm max-w-full">
        {ROOMS.map((r) => {
          const active = pathname === r.href;
          const label = t(r.key);
          return (
            <Link
              key={r.href}
              href={r.href}
              className={`px-2 sm:px-3 py-1.5 rounded-full transition flex items-center gap-1.5 sm:gap-2 ${
                active
                  ? "bg-rose/15 text-cream"
                  : "text-cream/70 hover:text-cream hover:bg-cream/5"
              }`}
              title={label}
            >
              <span
                className={active ? "text-gold" : "text-lavender/70"}
                style={{ fontSize: 12 }}
              >
                {r.symbol}
              </span>
              <span className="hidden sm:inline">{label}</span>
            </Link>
          );
        })}

        <span className="mx-1 h-5 w-px bg-cream/10" />

        <SettingsPanel />
      </div>
    </nav>
  );
}
