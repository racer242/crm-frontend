"use client";

import React from "react";
import { Chart } from "primereact/chart";
import { ComponentRendererProps } from "./types";

// Брендовая палитра по умолчанию (прототип promo-dashboard-source).
// Применяется только к датасетам без своих цветов в конфиге.
const DEFAULT_CHART_COLORS = [
  "#3300FF",
  "#E0A93B",
  "#36C0F7",
  "#C8323C",
  "#6545E6",
  "#596377",
  "#1EA97C",
  "#FF9F42",
];

const PIE_TYPES = new Set(["pie", "doughnut", "polarArea"]);
const LINE_TYPES = new Set(["line", "radar"]);

function withDefaultColors(
  type: unknown,
  data: unknown,
): Record<string, unknown> | undefined {
  if (!data || typeof data !== "object") {
    return data as Record<string, unknown> | undefined;
  }
  const { datasets, ...rest } = data as Record<string, unknown>;
  if (!Array.isArray(datasets)) return data as Record<string, unknown>;
  const kind = String((data as Record<string, unknown>).type ?? type ?? "");
  return {
    ...rest,
    datasets: datasets.map((dataset: Record<string, unknown>, index: number) => {
      if (!dataset || dataset.backgroundColor || dataset.borderColor) {
        return dataset;
      }
      const color = PIE_TYPES.has(kind)
        ? DEFAULT_CHART_COLORS
        : DEFAULT_CHART_COLORS[index % DEFAULT_CHART_COLORS.length];
      if (LINE_TYPES.has(kind)) {
        return {
          ...dataset,
          borderColor: color,
          backgroundColor: "transparent",
          pointBackgroundColor: color,
        };
      }
      return { ...dataset, backgroundColor: color };
    }),
  };
}

export function renderChart({
  props,
  className,
  style,
}: ComponentRendererProps) {
  const chartProps = (props ?? {}) as Record<string, unknown>;
  return (
    <div className="mb-4">
      <Chart
        {...props}
        data={withDefaultColors(chartProps.type, chartProps.data)}
        className={`${className || ""}`}
        style={style}
      />
    </div>
  );
}
