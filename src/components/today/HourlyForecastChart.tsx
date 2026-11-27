"use client";

import React, { useState } from "react";
import { HourlyForecastItem } from "@/lib/domain";
import { categoryForAqi } from "@/lib/engine/aqi";
import { OutdoorWindow } from "@/lib/engine/windows";
import { Button, Table } from "@/components/ui";

export interface HourlyForecastChartProps {
  forecast: HourlyForecastItem[];
  bestWindows: OutdoorWindow[];
}

function formatHourShort(iso: string): string {
  const m = /T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const h = Number(m[1]);
  if (h === 0) return "12a";
  if (h < 12) return `${h}a`;
  if (h === 12) return "12p";
  return `${h - 12}p`;
}

function formatHourReadable(iso: string): string {
  const m = /(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const h = Number(m[2]);
  const ampm = h === 0 ? "12:00 am" : h < 12 ? `${h}:00 am` : h === 12 ? "12:00 pm" : `${h - 12}:00 pm`;
  return `${m[1]} ${ampm}`;
}

export function HourlyForecastChart({
  forecast,
  bestWindows,
}: HourlyForecastChartProps) {
  const [showTable, setShowTable] = useState(false);
  const items = forecast.slice(0, 36);

  if (items.length === 0) {
    return (
      <p className="text-base text-secondary">
        Hourly forecast data is unavailable for this source right now.
      </p>
    );
  }

  const aqis = items.map((h) => h.aqi);
  const minAqi = Math.min(...aqis);
  const maxAqi = Math.max(...aqis);
  const currentAqi = items[0].aqi;
  const yMax = Math.max(200, Math.ceil((maxAqi + 25) / 50) * 50);

  const width = 760;
  const height = 260;
  const padLeft = 46;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yFor = (aqi: number) =>
    padTop + plotH - (Math.min(yMax, Math.max(0, aqi)) / yMax) * plotH;

  const barStep = plotW / items.length;
  const barW = Math.max(6, barStep * 0.68);

  // Check if an hour falls inside any bestWindow
  const isInBestWindow = (iso: string) =>
    bestWindows.some((w) => iso >= w.startTime && iso < w.endTime);

  const bands = [
    { min: 0, max: 50, color: "#E8F5E9", label: "Good" },
    { min: 50, max: 100, color: "#FFF8E1", label: "Moderate" },
    { min: 100, max: 150, color: "#FFF3E0", label: "Sensitive" },
    { min: 150, max: 200, color: "#FCE4EC", label: "Unhealthy" },
    { min: 200, max: 300, color: "#F3E5F5", label: "Very Unhealthy" },
    { min: 300, max: 500, color: "#EDE0D4", label: "Hazardous" },
  ];

  const firstBest = bestWindows[0];
  const ariaSummary = `36-hour US AQI forecast chart. Current hour AQI is ${currentAqi}. Lowest forecast AQI is ${minAqi}, highest is ${maxAqi}.${
    firstBest
      ? ` Best window for outdoor activity is ${formatHourReadable(
          firstBest.startTime
        )} to ${formatHourReadable(firstBest.endTime)} with average AQI ${
          firstBest.averageAqi
        }.`
      : " No clearly low-AQI outdoor window is forecast."
  }`;

  const yTicks = [0, 50, 100, 150, 200, 300, 400, 500].filter(
    (t) => t <= yMax
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4 text-xs text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-[#14211F]" />
            Current hour
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-[#0F766E]" />
            Best window
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-[#64748B]" />
            Other hours
          </span>
        </div>

        <Button
          variant="secondary"
          size="sm"
          aria-pressed={showTable}
          onClick={() => setShowTable((s) => !s)}
        >
          {showTable ? "Show as chart" : "Show as table"}
        </Button>
      </div>

      {!showTable ? (
        <div className="w-full overflow-x-auto rounded-lg border border-rule bg-surface p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={ariaSummary}
            className="h-auto w-full min-w-[540px]"
          >
            {/* AQI category background bands */}
            {bands.map((b) => {
              if (b.min >= yMax) return null;
              const top = yFor(Math.min(b.max, yMax));
              const bottom = yFor(b.min);
              return (
                <rect
                  key={b.label}
                  x={padLeft}
                  y={top}
                  width={plotW}
                  height={Math.max(0, bottom - top)}
                  fill={b.color}
                />
              );
            })}

            {/* Horizontal grid lines & Y axis labels */}
            {yTicks.map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={y}
                    y2={y}
                    stroke="#C9D6D2"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#3F5450"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Hourly bars */}
            {items.map((item, idx) => {
              const x = padLeft + idx * barStep + (barStep - barW) / 2;
              const y = yFor(item.aqi);
              const h = Math.max(2, yFor(0) - y);
              const isCurrent = idx === 0;
              const inWindow = isInBestWindow(item.time);
              const fill = isCurrent
                ? "#14211F"
                : inWindow
                  ? "#0F766E"
                  : "#64748B";
              return (
                <g key={item.time}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={2}
                    fill={fill}
                  >
                    <title>
                      {formatHourReadable(item.time)}: AQI {item.aqi} (
                      {categoryForAqi(item.aqi).label})
                    </title>
                  </rect>
                  {isCurrent && (
                    <text
                      x={x + barW / 2}
                      y={Math.max(padTop + 10, y - 4)}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fill="#14211F"
                    >
                      Now
                    </text>
                  )}
                  {idx % 4 === 0 && (
                    <text
                      x={x + barW / 2}
                      y={height - 14}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#3F5450"
                    >
                      {formatHourShort(item.time)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <Table
          caption="36-hour US AQI forecast"
          columns={[
            { key: "time", header: "Hour" },
            { key: "aqi", header: "US AQI", align: "right" },
            { key: "category", header: "Category" },
            { key: "pm25", header: "PM2.5 (µg/m³)", align: "right" },
          ]}
          rows={items.map((item, idx) => ({
            time:
              idx === 0
                ? `${formatHourReadable(item.time)} (Now)`
                : formatHourReadable(item.time),
            aqi: item.aqi,
            category: categoryForAqi(item.aqi).label,
            pm25: item.pm25 !== undefined ? item.pm25 : "—",
          }))}
        />
      )}
    </div>
  );
}
