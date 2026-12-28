import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Bolt } from "./Bolt";
import { rise } from "./motion";
import { ResultCard, sampleCarFor } from "./ResultCard";
import { DISPLAY, DOMAIN, FONT, SAFE, T, displayStyle } from "./theme";

/**
 * The sign-off, in the homepage's own words: "The free number plate checker",
 * the example result card the site opens with (an invented car, never a real
 * registration), the domain, one line of what to do, and "No signup, no
 * email". Sits in its own Sequence over the last seconds of every clip.
 */
export const Closing: React.FC<{ cta: string; plate: string }> = ({ cta, plate }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bg = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const l0 = rise(frame, fps, 4);
  const l1 = rise(frame, fps, 70);
  const l2 = rise(frame, fps, 78);
  const l3 = rise(frame, fps, 86);
  const car = sampleCarFor(plate);
  return (
    <AbsoluteFill style={{ background: `rgba(7, 11, 20, ${bg})` }}>
      <div style={{ position: "absolute", left: SAFE.x, top: 140, width: SAFE.w, height: SAFE.bottom - 140 - 40, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ ...displayStyle(64), lineHeight: 1.05, color: T.ink, whiteSpace: "nowrap", opacity: l0.opacity, transform: `translateY(${l0.y}px)` }}>
          The free <span style={{ color: T.accent, fontStyle: DISPLAY.italicEm ? "italic" : "normal" }}>number plate</span> checker
        </div>
        <ResultCard car={car} start={14} />
        <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: l1.opacity, transform: `translateY(${l1.y}px)` }}>
          <Bolt size={44} />
          <div style={{ ...displayStyle(92), color: T.ink }}>{DOMAIN}</div>
        </div>
        <div style={{ fontSize: 38, color: T.soft, fontWeight: 500, textAlign: "center", maxWidth: 900, lineHeight: 1.25, textWrap: "balance", opacity: l2.opacity, transform: `translateY(${l2.y}px)` }}>
          {cta}
        </div>
        <div style={{ fontFamily: FONT.mono, fontSize: 28, letterSpacing: 3, color: T.accent, textTransform: "uppercase", opacity: l3.opacity, transform: `translateY(${l3.y}px)` }}>
          No signup, no email
        </div>
      </div>
    </AbsoluteFill>
  );
};
