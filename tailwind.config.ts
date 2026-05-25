import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        midnight: "#1B1438",
        twilight: "#3A2E6E",
        dusk: "#6B5B95",
        rose: "#F4A7B9",
        peach: "#FFD3A5",
        lavender: "#C9B8E8",
        cream: "#FFF6EC",
        gold: "#F2C75C",
      },
      fontFamily: {
        serif: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-nunito)", "system-ui", "sans-serif"],
        hand: ["var(--font-caveat)", "cursive"],
      },
      animation: {
        twinkle: "twinkle 4s ease-in-out infinite",
        "twinkle-slow": "twinkle 7s ease-in-out infinite",
        drift: "drift 60s linear infinite",
        "float-up": "floatUp 4s ease-out forwards",
        "shoot": "shoot 2.4s ease-out forwards",
        breathe: "breathe 8s ease-in-out infinite",
        "fade-in": "fadeIn 1.2s ease-out forwards",
        burst: "burst 1.2s ease-out forwards",
        "pulse-glow": "pulseGlow 2.4s ease-in-out infinite",
        sparkRise: "sparkRise 2.8s ease-out forwards",
      },
      keyframes: {
        twinkle: {
          "0%, 100%": { opacity: "0.35", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.15)" },
        },
        drift: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-60px)" },
        },
        floatUp: {
          "0%": { opacity: "0", transform: "translateY(20px) scale(0.8)" },
          "20%": { opacity: "1" },
          "100%": { opacity: "0", transform: "translateY(-140px) scale(1.2)" },
        },
        shoot: {
          "0%": { opacity: "0", transform: "translate(0,0) rotate(-18deg)" },
          "10%": { opacity: "1" },
          "100%": { opacity: "0", transform: "translate(420px,140px) rotate(-18deg)" },
        },
        breathe: {
          "0%, 100%": { opacity: "0.9", filter: "brightness(1)" },
          "50%": { opacity: "1", filter: "brightness(1.1)" },
        },
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        burst: {
          "0%":   { opacity: "0", transform: "scale(0.2)" },
          "30%":  { opacity: "1", transform: "scale(1.05)" },
          "60%":  { opacity: "1", transform: "scale(0.95)" },
          "100%": { opacity: "0", transform: "scale(1.6)" },
        },
        pulseGlow: {
          "0%, 100%": { boxShadow: "0 0 20px rgba(242,199,92,0.45), 0 0 60px rgba(244,167,185,0.25)" },
          "50%":      { boxShadow: "0 0 36px rgba(242,199,92,0.75), 0 0 100px rgba(244,167,185,0.45)" },
        },
        sparkRise: {
          "0%":   { opacity: "0", transform: "translate(-50%, 0) scale(0.6)" },
          "20%":  { opacity: "1" },
          "100%": { opacity: "0", transform: "translate(calc(-50% + var(--drift,0px)), -180px) scale(1.1)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
