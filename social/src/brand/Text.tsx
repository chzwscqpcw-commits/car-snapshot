import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { swell } from "./Ambient";
import { pop, rise } from "./motion";
import { DISPLAY, SAFE, T, displayStyle } from "./theme";

/**
 * The hook: the first thing on screen, in the top third, in the display
 * face (theme.ts). `em` words render cyan, italic in the serif — pass the headline as segments.
 */
export const Hook: React.FC<{ segments: Array<string | { em: string }>; size?: number; delay?: number; top?: number }> = ({
  segments,
  size = 108,
  delay = 4,
  top = SAFE.top + 150,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = pop(frame, fps, delay);
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.x,
        top,
        width: SAFE.w,
        ...displayStyle(size),
        lineHeight: DISPLAY.italicEm ? 1.0 : 1.04,
        textWrap: "balance",
        opacity: Math.min(1, p * 1.4),
        transform: `translateY(${(1 - p) * 60}px) scale(${0.96 + p * 0.04 + Math.min(frame, 240) * 0.00006})`,
        transformOrigin: "left top",
      }}
    >
      {segments.map((s, i) =>
        typeof s === "string" ? (
          <span key={i}>{s}</span>
        ) : (
          <em key={i} style={{ color: T.accent, fontStyle: DISPLAY.italicEm ? "italic" : "normal", textShadow: `0 0 ${Math.round(8 + 34 * swell(frame, 72))}px rgba(34,211,238,${0.12 + 0.28 * swell(frame, 72)})` }}>
            {s.em}
          </em>
        ),
      )}
    </div>
  );
};

/** A burned-in caption line: large sans, readable on a phone. */
export const Caption: React.FC<{ children: React.ReactNode; top: number; delay?: number; size?: number; color?: string; width?: number }> = ({
  children,
  top,
  delay = 0,
  size = 44,
  color = T.soft,
  width = SAFE.w,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const r = rise(frame, fps, delay);
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.x,
        top,
        width,
        fontSize: size,
        lineHeight: 1.25,
        color,
        fontWeight: 500,
        textWrap: "pretty",
        opacity: r.opacity,
        transform: `translateY(${r.y}px)`,
      }}
    >
      {children}
    </div>
  );
};

/** A yellow highlight inside a caption: the plate yellow for emphasis. */
export const Mark: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{ color: T.plate, fontWeight: 700 }}>{children}</span>
);
