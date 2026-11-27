import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Brand palette (WCAG AA verified)
        ground: "#F7FAF9",
        surface: "#FFFFFF",
        ink: "#14211F",
        secondary: "#3F5450",
        rule: "#C9D6D2",
        primary: "#0F766E",
        "primary-hover": "#0D645D",
        "primary-ink": "#FFFFFF",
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
        body: ["17px", { lineHeight: "1.5" }],
      },
      maxWidth: {
        prose: "70ch",
      },
      borderRadius: {
        card: "12px",
      },
      transitionDuration: {
        fast: "150ms",
      },
    },
  },
  plugins: [],
};
export default config;
