import React from "react";
import { AqiCategoryId, categoryForAqi, clampAqi } from "@/lib/engine/aqi";

export interface AqiBadgeProps {
  aqi: number;
  size?: "sm" | "md" | "lg";
  showNumber?: boolean;
  className?: string;
}

const bandStyles: Record<
  AqiCategoryId,
  { bg: string; border: string; text: string }
> = {
  good: {
    bg: "bg-aqi-good-bg",
    border: "border-aqi-good-border",
    text: "text-aqi-good-text",
  },
  moderate: {
    bg: "bg-aqi-moderate-bg",
    border: "border-aqi-moderate-border",
    text: "text-aqi-moderate-text",
  },
  "unhealthy-for-sensitive-groups": {
    bg: "bg-aqi-sensitive-bg",
    border: "border-aqi-sensitive-border",
    text: "text-aqi-sensitive-text",
  },
  unhealthy: {
    bg: "bg-aqi-unhealthy-bg",
    border: "border-aqi-unhealthy-border",
    text: "text-aqi-unhealthy-text",
  },
  "very-unhealthy": {
    bg: "bg-aqi-vunhealthy-bg",
    border: "border-aqi-vunhealthy-border",
    text: "text-aqi-vunhealthy-text",
  },
  hazardous: {
    bg: "bg-aqi-hazardous-bg",
    border: "border-aqi-hazardous-border",
    text: "text-aqi-hazardous-text",
  },
};

function CategoryShape({
  category,
  size,
}: {
  category: AqiCategoryId;
  size: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 16 16",
    "aria-hidden": true as const,
    className: "shrink-0",
  };

  switch (category) {
    case "good":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6" fill="currentColor" />
        </svg>
      );
    case "moderate":
      return (
        <svg {...common}>
          <polygon points="8,2 14,13 2,13" fill="currentColor" />
        </svg>
      );
    case "unhealthy-for-sensitive-groups":
      return (
        <svg {...common}>
          <rect x="2.5" y="2.5" width="11" height="11" fill="currentColor" />
        </svg>
      );
    case "unhealthy":
      return (
        <svg {...common}>
          <polygon points="8,1.5 14.5,8 8,14.5 1.5,8" fill="currentColor" />
        </svg>
      );
    case "very-unhealthy":
      return (
        <svg {...common}>
          <polygon
            points="8,1.5 13.6,4.75 13.6,11.25 8,14.5 2.4,11.25 2.4,4.75"
            fill="currentColor"
          />
        </svg>
      );
    case "hazardous":
      return (
        <svg {...common}>
          <polygon
            points="5,1.5 11,1.5 14.5,5 14.5,11 11,14.5 5,14.5 1.5,11 1.5,5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <line
            x1="5"
            y1="5"
            x2="11"
            y2="11"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      );
  }
}

export function AqiBadge({
  aqi,
  size = "md",
  showNumber = true,
  className = "",
}: AqiBadgeProps) {
  const clamped = clampAqi(aqi);
  const cat = categoryForAqi(clamped);
  const style = bandStyles[cat.id];

  const sizeClass =
    size === "lg"
      ? "px-4 py-2.5 text-base gap-2.5"
      : size === "sm"
        ? "px-2.5 py-1 text-xs gap-1.5"
        : "px-3 py-1.5 text-sm gap-2";

  const iconSize = size === "lg" ? 18 : size === "sm" ? 13 : 15;

  return (
    <span
      className={`inline-flex items-center rounded-lg border-2 font-semibold ${style.bg} ${style.border} ${style.text} ${sizeClass} ${className}`}
    >
      <CategoryShape category={cat.id} size={iconSize} />
      {showNumber && (
        <span className={size === "lg" ? "text-xl font-bold" : "font-bold"}>
          AQI {clamped}
        </span>
      )}
      <span>{cat.label}</span>
    </span>
  );
}
