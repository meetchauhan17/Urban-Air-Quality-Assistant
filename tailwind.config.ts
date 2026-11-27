import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Unified AeroPure palette (WCAG AA verified)
        ground: "#F1E7DF",
        "alt-surface": "#E8DED7",
        surface: "#FFFFFF",
        ink: "#141314",
        secondary: "#3F3E3E",
        rule: "#D2C8C1",
        primary: "#C54B16",
        "primary-hover": "#A83E10",
        "primary-ink": "#FCFCFD",
        accent: "#1F787A",
        focus: "#1D4ED8",
        // AQI bands (US AQI) — WCAG AA verified background tint / border / text
        "aqi-good-bg": "#E8F5E9",
        "aqi-good-border": "#2E7D32",
        "aqi-good-text": "#1B5E20",
        "aqi-moderate-bg": "#FFF8E1",
        "aqi-moderate-border": "#B45309",
        "aqi-moderate-text": "#78350F",
        "aqi-sensitive-bg": "#FFF3E0",
        "aqi-sensitive-border": "#C2410C",
        "aqi-sensitive-text": "#9A3412",
        "aqi-unhealthy-bg": "#FCE4EC",
        "aqi-unhealthy-border": "#B91C1C",
        "aqi-unhealthy-text": "#991B1B",
        "aqi-vunhealthy-bg": "#F3E5F5",
        "aqi-vunhealthy-border": "#6A1B9A",
        "aqi-vunhealthy-text": "#4A148C",
        "aqi-hazardous-bg": "#3E2723",
        "aqi-hazardous-border": "#1A0A00",
        "aqi-hazardous-text": "#FFF3E0",
      },
      fontFamily: {
        sans: [
          "'Host Grotesk'",
          "var(--font-inter)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        display: [
          "'Host Grotesk'",
          "var(--font-inter)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
      },
      fontSize: {
        body: ["16px", { lineHeight: "1.5" }],
      },
      maxWidth: {
        prose: "70ch",
      },
      borderRadius: {
        card: "8px",
      },
      transitionDuration: {
        fast: "150ms",
      },
    },
  },
  plugins: [],
};
export default config;
