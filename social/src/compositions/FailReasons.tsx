import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { swell } from "../brand/Ambient";
import { rise } from "../brand/motion";
import { FONT, SAFE, T } from "../brand/theme";
import type { FailReasonsProps } from "../props";
import { BEAT, Clip, RankedBars } from "./shared";

/** A numbered list for a model's fail areas (the data has an order, not counts). */
const Numbered: React.FC<{ rows: FailReasonsProps["rows"] }> = ({ rows }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // After the rows are in, a band of light walks down the list, one row at a time.
  const walkFrom = BEAT.data + rows.length * 9 + 30;
  const active = frame < walkFrom ? -1 : Math.floor((frame - walkFrom) / 36) % rows.length;
  const within = frame < walkFrom ? 0 : ((frame - walkFrom) % 36) / 36;
  return (
    <div style={{ position: "absolute", left: SAFE.x, top: 720, width: SAFE.w }}>
      {rows.map((r, i) => {
        const a = rise(frame, fps, BEAT.data + i * 9);
        const lit = i === active ? Math.sin(within * Math.PI) : 0;
        return (
          <div
            key={r.label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 28,
              padding: "22px 0",
              borderTop: `2px solid ${T.rule}`,
              opacity: a.opacity,
              transform: `translateY(${a.y}px) translateX(${lit * 10}px)`,
              background: `linear-gradient(90deg, rgba(34,211,238,${0.10 * lit}), rgba(34,211,238,0))`,
            }}
          >
            <div
              style={{
                width: 84,
                height: 84,
                borderRadius: 18,
                background: i === 0 ? T.plate : T.surface,
                boxShadow: i === 0 ? `0 0 ${Math.round(30 * swell(frame, 64))}px rgba(245,197,24,0.4)` : undefined,
                transform: `scale(${1 + 0.06 * lit})`,
                color: i === 0 ? T.plateInk : T.accent,
                fontFamily: FONT.mono,
                fontSize: 44,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {i + 1}
            </div>
            <div style={{ fontSize: 50, fontWeight: 600, color: i === 0 ? T.ink : T.soft }}>{r.label}</div>
          </div>
        );
      })}
    </div>
  );
};

export const FailReasons: React.FC<FailReasonsProps> = (p) => (
  <Clip p={p} intro={p.intro} outro={p.outro}>
    {p.ranked ? <Numbered rows={p.rows} /> : <RankedBars rows={p.rows} colour={(_, i) => (i === 0 ? T.risk : T.warn)} />}
  </Clip>
);
