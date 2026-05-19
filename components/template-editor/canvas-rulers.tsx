"use client";

import React, { useRef, useCallback } from "react";

/* ── Types ── */

export interface HorizontalRulerProps {
  widthPx: number;       // ruler length = canvas width
  pxPerMm: number;
  offsetMm?: number;     // start position; default 0
  mouseXPx?: number | null; // optional cursor-position indicator
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void; // for drag-out guide
}

export interface VerticalRulerProps {
  heightPx: number;
  pxPerMm: number;
  offsetMm?: number;
  mouseYPx?: number | null;
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void;
}

/* ── Constants ── */

const RULER_THICKNESS = 24;
const TICK_MINOR = 4;   // 1 mm tick height
const TICK_MAJOR = 8;   // 5 mm tick height
const TICK_MEGA = 14;   // 10 mm tick height + label
const LABEL_FONT = '10px Inter, system-ui, sans-serif';
const LABEL_COLOR = "#475569";
const BG_COLOR = "#f1f5f9";
const BORDER_COLOR = "#cbd5e1";

/* ── Horizontal Ruler ── */

export function HorizontalRuler({
  widthPx,
  pxPerMm,
  offsetMm = 0,
  mouseXPx = null,
  onPointerDown,
}: HorizontalRulerProps) {
  const totalMm = Math.ceil(widthPx / pxPerMm) + 1;
  const ticks: React.ReactNode[] = [];

  for (let mm = 0; mm <= totalMm; mm++) {
    const x = (mm - offsetMm) * pxPerMm;
    if (x < 0 || x > widthPx) continue;

    if (mm % 10 === 0) {
      // Mega tick + label
      ticks.push(
        <line
          key={`hm-${mm}`}
          x1={x}
          y1={RULER_THICKNESS - TICK_MEGA}
          x2={x}
          y2={RULER_THICKNESS - 1}
          stroke={BORDER_COLOR}
          strokeWidth={1}
        />
      );
      if (mm > 0) {
        ticks.push(
          <text
            key={`hl-${mm}`}
            x={x + 2}
            y={RULER_THICKNESS - TICK_MEGA - 2}
            fontSize={10}
            fontFamily="Inter, system-ui, sans-serif"
            fill={LABEL_COLOR}
            dominantBaseline="hanging"
            style={{ userSelect: "none" }}
          >
            {mm}
          </text>
        );
      }
    } else if (mm % 5 === 0) {
      // Major tick
      ticks.push(
        <line
          key={`hM-${mm}`}
          x1={x}
          y1={RULER_THICKNESS - TICK_MAJOR}
          x2={x}
          y2={RULER_THICKNESS - 1}
          stroke={BORDER_COLOR}
          strokeWidth={1}
        />
      );
    } else {
      // Minor tick
      ticks.push(
        <line
          key={`hi-${mm}`}
          x1={x}
          y1={RULER_THICKNESS - TICK_MINOR}
          x2={x}
          y2={RULER_THICKNESS - 1}
          stroke={BORDER_COLOR}
          strokeWidth={1}
        />
      );
    }
  }

  return (
    <svg
      width={widthPx}
      height={RULER_THICKNESS}
      style={{
        display: "block",
        background: BG_COLOR,
        borderBottom: `1px solid ${BORDER_COLOR}`,
        cursor: "s-resize",
        flexShrink: 0,
      }}
      onPointerDown={onPointerDown}
    >
      {ticks}

      {/* Cursor position indicator */}
      {mouseXPx != null && mouseXPx >= 0 && mouseXPx <= widthPx && (
        <polygon
          points={`${mouseXPx - 4},${RULER_THICKNESS - 1} ${mouseXPx + 4},${RULER_THICKNESS - 1} ${mouseXPx},${RULER_THICKNESS - 7}`}
          fill="#06b6d4"
          opacity={0.85}
        />
      )}
    </svg>
  );
}

/* ── Vertical Ruler ── */

export function VerticalRuler({
  heightPx,
  pxPerMm,
  offsetMm = 0,
  mouseYPx = null,
  onPointerDown,
}: VerticalRulerProps) {
  const totalMm = Math.ceil(heightPx / pxPerMm) + 1;
  const ticks: React.ReactNode[] = [];

  for (let mm = 0; mm <= totalMm; mm++) {
    const y = (mm - offsetMm) * pxPerMm;
    if (y < 0 || y > heightPx) continue;

    if (mm % 10 === 0) {
      ticks.push(
        <line
          key={`vm-${mm}`}
          x1={RULER_THICKNESS - TICK_MEGA}
          y1={y}
          x2={RULER_THICKNESS - 1}
          y2={y}
          stroke={BORDER_COLOR}
          strokeWidth={1}
        />
      );
      if (mm > 0) {
        // Rotated label — use a group with transform
        ticks.push(
          <g key={`vl-${mm}`} transform={`translate(${RULER_THICKNESS - TICK_MEGA - 2}, ${y - 2}) rotate(-90)`}>
            <text
              fontSize={10}
              fontFamily="Inter, system-ui, sans-serif"
              fill={LABEL_COLOR}
              dominantBaseline="hanging"
              textAnchor="start"
              style={{ userSelect: "none" }}
            >
              {mm}
            </text>
          </g>
        );
      }
    } else if (mm % 5 === 0) {
      ticks.push(
        <line
          key={`vM-${mm}`}
          x1={RULER_THICKNESS - TICK_MAJOR}
          y1={y}
          x2={RULER_THICKNESS - 1}
          y2={y}
          stroke={BORDER_COLOR}
          strokeWidth={1}
        />
      );
    } else {
      ticks.push(
        <line
          key={`vi-${mm}`}
          x1={RULER_THICKNESS - TICK_MINOR}
          y1={y}
          x2={RULER_THICKNESS - 1}
          y2={y}
          stroke={BORDER_COLOR}
          strokeWidth={1}
        />
      );
    }
  }

  return (
    <svg
      width={RULER_THICKNESS}
      height={heightPx}
      style={{
        display: "block",
        background: BG_COLOR,
        borderRight: `1px solid ${BORDER_COLOR}`,
        cursor: "e-resize",
        flexShrink: 0,
      }}
      onPointerDown={onPointerDown}
    >
      {ticks}

      {/* Cursor position indicator */}
      {mouseYPx != null && mouseYPx >= 0 && mouseYPx <= heightPx && (
        <polygon
          points={`${RULER_THICKNESS - 1},${mouseYPx - 4} ${RULER_THICKNESS - 1},${mouseYPx + 4} ${RULER_THICKNESS - 7},${mouseYPx}`}
          fill="#06b6d4"
          opacity={0.85}
        />
      )}
    </svg>
  );
}

/* ── Corner cell ── */

export function RulerCorner() {
  return (
    <div
      style={{
        width: RULER_THICKNESS,
        height: RULER_THICKNESS,
        background: BG_COLOR,
        borderBottom: `1px solid ${BORDER_COLOR}`,
        borderRight: `1px solid ${BORDER_COLOR}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <span
        style={{
          fontSize: 7,
          color: LABEL_COLOR,
          userSelect: "none",
          lineHeight: 1,
        }}
      >
        mm
      </span>
    </div>
  );
}
