import type { Metadata, Viewport } from "next";
import {
  Cormorant_Garamond,
  EB_Garamond,
  Parisienne,
  Petit_Formal_Script,
  Noto_Serif_SC,
} from "next/font/google";
import { config } from "@/lib/config";
import { BackgroundMusic } from "@/components/BackgroundMusic";
import { GrowingStar } from "@/components/GrowingStar";
import { IdentityBadge } from "@/components/IdentityBadge";
import { IdentityGate } from "@/components/IdentityGate";
import { LiveSync } from "@/components/LiveSync";
import { MigrateLocalToServer } from "@/components/MigrateLocalToServer";
import { MilestoneToast } from "@/components/MilestoneToast";
import { SkyChrome } from "@/components/SkyChrome";
import "./globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});
const body = EB_Garamond({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});
const script = Parisienne({
  subsets: ["latin"],
  variable: "--font-script",
  weight: ["400"],
  display: "swap",
});
const hand = Petit_Formal_Script({
  subsets: ["latin"],
  variable: "--font-hand",
  weight: ["400"],
  display: "swap",
});
const cn = Noto_Serif_SC({
  subsets: ["latin"],
  variable: "--font-cn",
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: `${config.projectName} — ${config.tagline}`,
  description:
    "A small, private world for two people who love each other across time zones.",
  robots: { index: false, follow: false }, // private keepsake
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#14112e",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${script.variable} ${hand.variable} ${cn.variable}`}
    >
      <body>
        <div className="sky-bg" aria-hidden />
        <div className="grain" aria-hidden />
        <LiveSync />
        <MigrateLocalToServer />
        <SkyChrome />
        <IdentityBadge />
        <BackgroundMusic />
        {children}
        <GrowingStar />
        <MilestoneToast />
        <IdentityGate />
      </body>
    </html>
  );
}
