import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito, Caveat } from "next/font/google";
import { config } from "@/lib/config";
import { ConstellationNav } from "@/components/ConstellationNav";
import { GrowingStar } from "@/components/GrowingStar";
import { IdentityBadge } from "@/components/IdentityBadge";
import { IdentityGate } from "@/components/IdentityGate";
import { MilestoneToast } from "@/components/MilestoneToast";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});
const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});
const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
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
  themeColor: "#1B1438",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${fraunces.variable} ${nunito.variable} ${caveat.variable}`}>
      <body>
        <ConstellationNav />
        <IdentityBadge />
        {children}
        <GrowingStar />
        <MilestoneToast />
        <IdentityGate />
      </body>
    </html>
  );
}
