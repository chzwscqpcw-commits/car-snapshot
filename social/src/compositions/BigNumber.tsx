import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { swell } from "../brand/Ambient";
import { ease, pop, rise } from "../brand/motion";
import { FONT, SAFE, T } from "../brand/theme";
import { fmtInt } from "../format";
import type { BigNumberProps } from "../props";
import { Clip } from "./shared";

/** Where the closing card comes in: the number is on screen for the 7 seconds before it. */
export const BIG_CLOSING = 230;
export const COUNT = { from: 18, to: 72 } as const;

export function formatBig(p: Pick<BigNumberProps, "decimals" | "prefix" | "suffix">, v: number): string {
  const body = p.decimals > 0 ? v.toFixed(p.decimals) : fmtInt(Math.round(v));
  return `${p.prefix}${body}${p.suffix}`;
}

/** Type size for a final string: as large as fits the safe width. */
export function bigSize(finalText: string): number {
  return Math.min(430, Math.floor(900 / (finalText.length * 0.5)));
}

export const BigNumber: React.FC<BigNumberProps> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const finalText = formatBig(p, p.value);
  const size = bigSize(finalText);
  // Counts up to the value, easing out hard so the last digits settle.
  const t = 1 - Math.pow(1 - ease(frame, COUNT.from, COUNT.to), 2);
  const shown = formatBig(p, p.value * t);
  const land = pop(frame, fps, COUNT.to - 6);
  const label = rise(frame, fps, COUNT.to);
  const explain = rise(frame, fps, COUNT.to + 24);
  const rule = ease(frame, COUNT.to + 4, COUNT.to + 40);
  const intro = ease(frame, 0, 16);
  const pulse = 0.5 + 0.5 * Math.sin((frame - COUNT.to) / 14);
  return (
    <Clip p={p} closingAt={BIG_CLOSING}>
      <div
        style={{
          position: "absolute",
          left: 540 - 520,
          top: 620,
          width: 1040,
          height: 700,
          background: `radial-gradient(ellipse at center, rgba(34,211,238,${0.1 + 0.08 * pulse * ease(frame, COUNT.to, COUNT.to + 20)}) 0%, rgba(7,11,20,0) 62%)`,
          opacity: intro,
        }}
      />
      <div style={{ position: "absolute", left: SAFE.x, top: 640, width: SAFE.w, textAlign: "center" }}>
        <div
          style={{
            fontFamily: FONT.display,
            fontSize: size,
            lineHeight: 1,
            color: T.accent,
            letterSpacing: -2,
            fontVariantNumeric: "tabular-nums",
            whiteSpace: "nowrap",
            opacity: intro,
            transform: `scale(${1 + (land - 1) * 0.04 + 0.018 * swell(frame - COUNT.to, 90) * ease(frame, COUNT.to, COUNT.to + 20)})`,
            textShadow: "0 0 90px rgba(34,211,238,0.35)",
          }}
        >
          {shown}
        </div>
        <div style={{ fontSize: 54, fontWeight: 700, lineHeight: 1.15, marginTop: 30, color: T.ink, textWrap: "balance", opacity: label.opacity, transform: `translateY(${label.y}px)` }}>{p.label}</div>
        <div style={{ height: 4, width: `${rule * 60}%`, margin: "38px auto 0", background: `linear-gradient(90deg, rgba(34,211,238,0), ${T.accent}, rgba(34,211,238,0))` }} />
        <div style={{ fontSize: 42, fontWeight: 500, lineHeight: 1.3, marginTop: 38, color: T.soft, textWrap: "balance", opacity: explain.opacity, transform: `translateY(${explain.y}px)` }}>{p.explain}</div>
      </div>
    </Clip>
  );
};
