import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Bolt } from "../brand/Bolt";
import { ease, pop, rise } from "../brand/motion";
import { DISPLAY, DOMAIN, T, displayStyle } from "../brand/theme";
import { fmtInt } from "../format";
import type { ToolDemoProps } from "../props";
import { Clip } from "./shared";

/**
 * A phone with the checker on it: a sample plate typed in, the button tapped,
 * and the result building up row by row. Drawn here, not recorded, so it
 * shows only the site's invented example car.
 */
export const DEMO = {
  phoneIn: 6,
  type: 30,
  perChar: 4,
  tap: 84,
  car: 104,
  mot: 124,
  mileage: 150,
  history: 178,
  closing: 310,
  /** Each step's caption window [from, to), in frames. */
  steps: [
    [10, 82],
    [82, 116],
    [116, 176],
    [176, 250],
    [250, 310],
  ],
} as const;

const PHONE = { w: 560, h: 850, top: 650 } as const;
const SCREEN_W = PHONE.w - 20;

const StepCaption: React.FC<{ text: string; from: number; to: number }> = ({ text, from, to }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [from, from + 8, to - 8, to], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (o <= 0) return null;
  const y = interpolate(frame, [from, from + 8], [14, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 72, top: 566, width: 936, fontSize: 44, fontWeight: 600, lineHeight: 1.2, color: T.ink, opacity: o, transform: `translateY(${y}px)` }}>
      {text}
    </div>
  );
};

const Row: React.FC<{ at: number; children: React.ReactNode; height?: number }> = ({ at, children, height = 92 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const r = rise(frame, fps, at);
  return (
    <div
      style={{
        height,
        boxSizing: "border-box",
        borderRadius: 20,
        background: T.surface,
        border: `2px solid ${T.surfaceEdge}`,
        padding: "12px 18px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        opacity: r.opacity,
        transform: `translateY(${r.y * 0.6}px)`,
      }}
    >
      {children}
    </div>
  );
};

const Screen: React.FC<{ p: ToolDemoProps }> = ({ p }) => {
  const frame = useCurrentFrame();
  const typed = Math.max(0, Math.min(p.plate.length, Math.floor((frame - DEMO.type) / DEMO.perChar) + 1));
  const caret = typed < p.plate.length || Math.floor(frame / 15) % 2 === 0;
  const pressed = interpolate(frame, [DEMO.tap, DEMO.tap + 4, DEMO.tap + 10], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ripple = ease(frame, DEMO.tap, DEMO.tap + 22);
  const checking = interpolate(frame, [DEMO.tap + 6, DEMO.tap + 10, DEMO.car - 4, DEMO.car + 6], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sweep = interpolate(frame, [DEMO.tap + 8, DEMO.car], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const miles = p.car.mileage[p.car.mileage.length - 1];
  const maxMiles = Math.max(...p.car.mileage);
  const retests = p.car.mot.filter((m) => m === "retest").length;
  return (
    <div style={{ position: "absolute", inset: 0, padding: "46px 20px 0", boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14 }}>
        <Bolt size={24} />
        <div style={{ fontSize: 24, fontWeight: 700 }}>{DOMAIN}</div>
      </div>
      <div style={{ ...displayStyle(46), lineHeight: 1.05, marginTop: 20 }}>
        Check any <em style={{ color: T.accent, fontStyle: DISPLAY.italicEm ? "italic" : "normal" }}>UK car</em>
      </div>
      {/* the plate input */}
      <div style={{ marginTop: 18, display: "flex", alignItems: "stretch", height: 96, borderRadius: 14, overflow: "hidden", background: T.plate }}>
        <div style={{ width: 46, background: "#1D4ED8", color: "#fff", fontWeight: 700, fontSize: 18, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 10 }}>UK</div>
        <div style={{ flex: 1, display: "flex", alignItems: "center", paddingLeft: 22, fontWeight: 700, fontSize: 54, letterSpacing: 3, color: T.plateInk, whiteSpace: "nowrap" }}>
          {p.plate.slice(0, typed)}
          <span style={{ display: "inline-block", width: 4, height: 56, marginLeft: 4, background: T.plateInk, opacity: caret && typed < p.plate.length + 1 ? 1 : 0 }} />
        </div>
      </div>
      {/* the button */}
      <div
        style={{
          position: "relative",
          marginTop: 14,
          height: 72,
          borderRadius: 16,
          background: `linear-gradient(90deg, ${T.accentDeep}, ${T.accent})`,
          color: "#03202B",
          fontWeight: 800,
          fontSize: 30,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${1 - pressed * 0.04})`,
          overflow: "visible",
        }}
      >
        Check free
        {ripple > 0 && ripple < 1 ? (
          <div style={{ position: "absolute", right: 120, top: 36, width: 20 + ripple * 150, height: 20 + ripple * 150, marginLeft: -10, marginTop: -10, borderRadius: "50%", border: `3px solid rgba(241,245,249,${0.8 * (1 - ripple)})`, transform: "translate(50%, -50%)" }} />
        ) : null}
      </div>
      {/* checking */}
      <div style={{ height: 8, marginTop: 14, borderRadius: 4, background: T.track, overflow: "hidden", opacity: checking }}>
        <div style={{ width: `${sweep * 100}%`, height: "100%", background: T.accent }} />
      </div>
      {/* results */}
      <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        <Row at={DEMO.car}>
          <div>
            <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{p.car.title}</div>
            <div style={{ fontSize: 21, color: T.muted, marginTop: 6 }}>{p.car.spec}</div>
          </div>
        </Row>
        <Row at={DEMO.mot}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 44, height: 44, borderRadius: 22, background: "rgba(52,211,153,0.16)", border: `2px solid ${T.good}`, color: T.good, fontSize: 26, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>✓</div>
            <div>
              <div style={{ fontSize: 28, fontWeight: 700, color: T.good, lineHeight: 1.1 }}>MOT valid</div>
              <div style={{ fontSize: 21, color: T.muted, marginTop: 6 }}>until {p.car.motUntil}</div>
            </div>
          </div>
        </Row>
        <Row at={DEMO.mileage}>
          <div>
            <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{fmtInt(miles)} miles</div>
            <div style={{ fontSize: 21, color: T.muted, marginTop: 6 }}>{p.car.mileageNote}</div>
          </div>
          <MileageBars values={p.car.mileage} max={maxMiles} at={DEMO.mileage + 6} />
        </Row>
        <Row at={DEMO.history}>
          <div>
            <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{p.car.mot.length} MOTs on record</div>
            <div style={{ fontSize: 21, color: T.muted, marginTop: 6 }}>{retests ? `${retests} failed first time` : "all first-time passes"}</div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end", maxWidth: 170 }}>
            {p.car.mot.map((m, i) => (
              <Dot key={i} ok={m === "pass"} at={DEMO.history + 8 + i * 3} />
            ))}
          </div>
        </Row>
      </div>
    </div>
  );
};

const Dot: React.FC<{ ok: boolean; at: number }> = ({ ok, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = pop(frame, fps, at);
  return <div style={{ width: 16, height: 16, borderRadius: 8, background: ok ? T.good : T.warn, transform: `scale(${p})` }} />;
};

const MileageBars: React.FC<{ values: number[]; max: number; at: number }> = ({ values, max, at }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 54, width: 110 }}>
      {values.map((v, i) => {
        const g = ease(frame, at + i * 3, at + i * 3 + 14);
        return <div key={i} style={{ flex: 1, height: Math.max(6, (v / max) * 54 * g), borderRadius: 3, background: T.accent, opacity: 0.45 + 0.55 * (i / Math.max(1, values.length - 1)) }} />;
      })}
    </div>
  );
};

export const ToolDemo: React.FC<ToolDemoProps> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = pop(frame, fps, DEMO.phoneIn);
  return (
    <Clip p={p} closingAt={DEMO.closing}>
      {p.steps.map((text, i) => (
        <StepCaption key={i} text={text} from={DEMO.steps[i][0]} to={DEMO.steps[i][1]} />
      ))}
      <div
        style={{
          position: "absolute",
          left: (1080 - PHONE.w) / 2,
          top: PHONE.top,
          width: PHONE.w,
          height: PHONE.h,
          boxSizing: "border-box",
          borderRadius: 70,
          border: "10px solid #1E293B",
          background: T.bgLift,
          boxShadow: "0 40px 120px rgba(0,0,0,0.5), 0 0 0 2px #334155",
          overflow: "hidden",
          opacity: Math.min(1, enter * 1.4),
          transform: `translateY(${(1 - enter) * 120}px)`,
        }}
      >
        <div style={{ position: "absolute", left: SCREEN_W / 2 - 60, top: 12, width: 120, height: 30, borderRadius: 15, background: "#000" }} />
        <Screen p={p} />
      </div>
    </Clip>
  );
};
