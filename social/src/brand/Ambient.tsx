import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SAFE, T } from "./theme";

/**
 * Motion that never stops, so no stretch of a clip is a still frame. Every
 * piece is slow and low-contrast: the numbers and labels stay readable and
 * the entrance animations on top of it are unchanged.
 */

/** A slow 0 → 1 → 0 swell. `period` is in frames. */
export function swell(frame: number, period: number, phase = 0): number {
  return 0.5 - 0.5 * Math.cos(((frame - phase) / period) * Math.PI * 2);
}

/** A slow push-in and drift on whatever it wraps (the data area). */
export const Drift: React.FC<{ children: React.ReactNode; to: number }> = ({ children, to }) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [0, to], [0, 1], { extrapolateRight: "clamp" });
  const scale = 1 + 0.035 * t;
  const x = Math.sin(frame / 95) * 6;
  const y = Math.cos(frame / 120) * 8 - t * 10;
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translate(${x}px, ${y}px) scale(${scale})`, transformOrigin: "50% 62%" }}>
      {children}
    </div>
  );
};

/**
 * A soft light band that sweeps across a region again and again, starting at
 * `from`. The region is in absolute canvas pixels.
 */
export const Sheen: React.FC<{ from: number; top: number; height: number; period?: number; travel?: number }> = ({
  from,
  top,
  height,
  period = 96,
  travel = 56,
}) => {
  const frame = useCurrentFrame();
  if (frame < from) return null;
  const k = ((frame - from) % period) / travel;
  if (k > 1.4) return null;
  const left = interpolate(k, [0, 1.4], [-0.3, 1.2]);
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.x + left * SAFE.w,
        top,
        width: 200,
        height,
        background: "linear-gradient(90deg, rgba(241,245,249,0) 0%, rgba(241,245,249,0.09) 50%, rgba(241,245,249,0) 100%)",
        transform: "skewX(-18deg)",
        pointerEvents: "none",
      }}
    />
  );
};

/** A thin line along the foot of the safe area that fills over the clip. */
export const Progress: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = interpolate(frame, [0, durationInFrames - 1], [0, 1]);
  return (
    <div style={{ position: "absolute", left: SAFE.x, top: SAFE.bottom + 6, width: SAFE.w, height: 4, borderRadius: 2, background: T.track, opacity: 0.7 }}>
      <div style={{ width: `${t * 100}%`, height: 4, borderRadius: 2, background: `linear-gradient(90deg, ${T.accentDeep}, ${T.accent})` }} />
    </div>
  );
};
