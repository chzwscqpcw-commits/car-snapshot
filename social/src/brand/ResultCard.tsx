import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { SAMPLE_CARS, type SampleCar } from "@/components/home/sample-cars";
import { ease, pop, rise } from "./motion";
import { FONT, SAFE, T } from "./theme";

/**
 * The homepage's "What you'll see" card (src/components/home/
 * SampleResultCard.tsx), drawn for video: the example car's plate, title and
 * health ring, then one row each for MOT, mileage, value, tax and ULEZ,
 * recalls and running costs, with the same little graphics. It only ever shows
 * one of the site's invented example cars (sample-cars.ts), never a real
 * vehicle, and says so in its own header.
 *
 * Everything is frame-driven from the enclosing Sequence's start; `start` is
 * the frame (in that Sequence) the card begins to build, and `ROWS_DONE` is
 * how long the whole build takes, for callers that time other things to it.
 */

/** The site's own plate chip yellow (the card's chip, not the big plate's). */
const CHIP = "#F6D33A";
/** Frames between one row starting and the next. */
const STAGGER = 5;

/** Frames from `start` until the last row's graphic has finished drawing. */
export const ROWS_DONE = 8 + 6 * STAGGER + 34;

/** The example car that owns a plate, or the first one if the plate is not a sample's. */
export function sampleCarFor(plate: string): SampleCar {
  return SAMPLE_CARS.find((c) => c.plate === plate) ?? SAMPLE_CARS[0];
}

function motNote(mot: SampleCar["mot"]): string {
  const first = mot.filter((r) => r === "pass").length;
  const tests = `${mot.length} test${mot.length === 1 ? "" : "s"}`;
  return first === mot.length ? `${tests} · all passed first time` : `${tests} · passed ${first} first time`;
}

const COST_COLOURS = [T.accent, "#A78BFA", T.warn, "#7DD3FC"];
const MILES = (n: number) => `${n.toLocaleString("en-GB")} miles`;

type IconName = "mot" | "mileage" | "value" | "tax" | "recalls" | "costs";

const Icon: React.FC<{ name: IconName; colour: string }> = ({ name, colour }) => {
  const common = { fill: "none", stroke: colour, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg width={38} height={38} viewBox="0 0 24 24">
      {name === "mot" ? <path {...common} d="M5 12.5l4.5 4.5L19 7.5" /> : null}
      {name === "mileage" ? (
        <>
          <path {...common} d="M4.5 17a8 8 0 1 1 15 0" />
          <path {...common} d="M12 13l4-4" />
        </>
      ) : null}
      {name === "value" ? <path {...common} d="M16.5 6.5A4.5 4.5 0 0 0 8 8.5V18m-2 0h10M6 12h7" /> : null}
      {name === "tax" ? (
        <>
          <path {...common} d="M3 8h10a2.5 2.5 0 1 0-2.5-2.5" />
          <path {...common} d="M3 12h15a3 3 0 1 1-3 3" />
          <path {...common} d="M3 16h6" />
        </>
      ) : null}
      {name === "recalls" ? (
        <>
          <path {...common} d="M12 3l7 3v5.5c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3z" />
          <path {...common} d="M12 9v4M12 16h.01" />
        </>
      ) : null}
      {name === "costs" ? <path {...common} d="M14.5 6.5a3.5 3.5 0 0 0-4.6 4.3L4.5 16.2a2 2 0 0 0 2.8 2.8l5.4-5.4a3.5 3.5 0 0 0 4.3-4.6l-2.2 2.2-2-.5-.5-2 2.2-2.2z" /> : null}
    </svg>
  );
};

/** One row: icon tile, label, the figure, its note, and the row's graphic on the right. */
const Row: React.FC<{ index: number; start: number; icon: IconName; iconColour: string; label: string; main: string; note: string; children: React.ReactNode }> = ({
  index,
  start,
  icon,
  iconColour,
  label,
  main,
  note,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = start + 8 + index * STAGGER;
  const r = rise(frame, fps, at);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 22,
        height: 106,
        borderTop: index === 0 ? "none" : `2px solid ${T.rule}`,
        opacity: r.opacity,
        transform: `translateY(${r.y * 0.35}px)`,
      }}
    >
      <div style={{ width: 76, height: 76, borderRadius: 20, background: T.surfaceEdge, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
        <Icon name={icon} colour={iconColour} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 21, letterSpacing: 3, textTransform: "uppercase", color: T.dim, fontWeight: 500 }}>{label}</div>
        <div style={{ fontSize: 37, fontWeight: 700, color: T.ink, lineHeight: 1.15, whiteSpace: "nowrap" }}>{main}</div>
        <div style={{ fontSize: 25, color: T.muted, lineHeight: 1.2, whiteSpace: "nowrap" }}>{note}</div>
      </div>
      <div style={{ width: 220, display: "flex", justifyContent: "flex-end", alignItems: "center", flex: "none" }}>{children}</div>
    </div>
  );
};

const Chip: React.FC<{ label: string; at: number }> = ({ label, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = pop(frame, fps, at);
  return (
    <div
      style={{
        fontSize: 22,
        fontWeight: 700,
        letterSpacing: 2,
        color: "#6EE7B7",
        background: "rgba(52,211,153,0.15)",
        border: "2px solid rgba(52,211,153,0.35)",
        borderRadius: 10,
        padding: "4px 14px",
        transform: `scale(${p})`,
        opacity: Math.min(1, p),
      }}
    >
      ✓ {label}
    </div>
  );
};

const Ring: React.FC<{ score: number; at: number }> = ({ score, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const r = 50;
  const c = 2 * Math.PI * r;
  const g = ease(frame, at, at + 36);
  const p = pop(frame, fps, at);
  const colour = score >= 80 ? T.good : score >= 60 ? T.warn : T.risk;
  return (
    <div style={{ textAlign: "center", flex: "none" }}>
      <div style={{ position: "relative", width: 136, height: 136 }}>
        <svg width={136} height={136} viewBox="0 0 136 136" style={{ transform: "rotate(-90deg)" }}>
          <circle cx={68} cy={68} r={r} fill="none" stroke={T.track} strokeWidth={11} />
          <circle cx={68} cy={68} r={r} fill="none" stroke={colour} strokeWidth={11} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - (score / 100) * g)} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 50, fontWeight: 800, color: T.ink, opacity: Math.min(1, p) }}>
          {Math.round(score * g)}
        </div>
      </div>
      <div style={{ marginTop: 4, fontSize: 20, letterSpacing: 3, textTransform: "uppercase", color: T.dim }}>Health</div>
    </div>
  );
};

const MotMarks: React.FC<{ results: SampleCar["mot"]; at: number }> = ({ results, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", gap: 9, alignItems: "center" }}>
      {results.map((m, i) => {
        const p = pop(frame, fps, at + i * 3);
        return <div key={i} style={{ width: 16, height: 36, borderRadius: 8, background: m === "pass" ? T.good : T.warn, transform: `scale(${p})`, opacity: Math.min(1, p) }} />;
      })}
    </div>
  );
};

const MileageSpark: React.FC<{ values: number[]; at: number }> = ({ values, at }) => {
  const frame = useCurrentFrame();
  const w = 200;
  const h = 64;
  const max = values[values.length - 1];
  const pts = values.map((m, i) => [(i / Math.max(1, values.length - 1)) * (w - 12) + 6, h - 8 - (m / max) * (h - 18)] as const);
  const line = pts.map(([x, y]) => `${x},${y}`).join(" ");
  const g = ease(frame, at, at + 26);
  const [ex, ey] = pts[pts.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="rc-mile" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={T.accent} stopOpacity={0.4} />
          <stop offset="100%" stopColor={T.accent} stopOpacity={0} />
        </linearGradient>
        <clipPath id="rc-mile-clip">
          <rect x={0} y={-10} width={w * g} height={h + 20} />
        </clipPath>
      </defs>
      <g clipPath="url(#rc-mile-clip)">
        <polygon points={`${pts[0][0]},${h} ${line} ${ex},${h}`} fill="url(#rc-mile)" />
        <polyline points={line} fill="none" stroke={T.accent} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      </g>
      <circle cx={ex} cy={ey} r={g > 0.95 ? 8 : 0} fill={T.accent} />
    </svg>
  );
};

const ValueBand: React.FC<{ pos: number; at: number }> = ({ pos, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const g = ease(frame, at, at + 22);
  const p = pop(frame, fps, at + 14);
  const left = 0.3 + pos * 0.42;
  return (
    <div style={{ position: "relative", width: 200, height: 20 }}>
      <div style={{ position: "absolute", inset: "4px 0", borderRadius: 6, background: T.ruleStrong, opacity: 0.8 }} />
      <div style={{ position: "absolute", left: "30%", width: `${42 * g}%`, top: 4, height: 12, borderRadius: 6, background: `linear-gradient(90deg, #F59E0B, #FCD34D)` }} />
      <div
        style={{
          position: "absolute",
          left: `${left * 100}%`,
          top: -2,
          width: 24,
          height: 24,
          marginLeft: -12,
          borderRadius: 12,
          background: "#fff",
          border: "5px solid #FBBF24",
          boxShadow: "0 0 18px rgba(251,191,36,0.6)",
          transform: `scale(${p})`,
        }}
      />
    </div>
  );
};

const RecallBadge: React.FC<{ open: number; at: number }> = ({ open, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = pop(frame, fps, at);
  const warn = open > 0;
  return (
    <div
      style={{
        width: 76,
        height: 76,
        borderRadius: 38,
        border: `5px solid ${warn ? "#B45309" : "rgba(52,211,153,0.5)"}`,
        background: warn ? "rgba(251,191,36,0.1)" : "rgba(52,211,153,0.1)",
        color: warn ? T.warn : T.good,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        transform: `scale(${p})`,
        opacity: Math.min(1, p),
        lineHeight: 1,
      }}
    >
      {warn ? (
        <>
          <span style={{ fontSize: 34, fontWeight: 800 }}>{open}</span>
          <span style={{ fontSize: 14, letterSpacing: 2, fontWeight: 700 }}>OPEN</span>
        </>
      ) : (
        <span style={{ fontSize: 40, fontWeight: 800 }}>✓</span>
      )}
    </div>
  );
};

const CostBar: React.FC<{ split: SampleCar["costSplit"]; at: number }> = ({ split, at }) => {
  const frame = useCurrentFrame();
  const g = ease(frame, at, at + 26);
  const total = split.reduce((a, b) => a + b, 0);
  return (
    <div style={{ display: "flex", gap: 5, width: 200, height: 20, opacity: Math.min(1, g * 3) }}>
      {split.map((s, i) => (
        <div key={i} style={{ width: `${(s / total) * 100 * g}%`, borderRadius: 6, background: COST_COLOURS[i] }} />
      ))}
    </div>
  );
};

/**
 * The card. `start` is the frame it begins to build in; the container is
 * SAFE.w wide and about 1090 tall.
 */
export const ResultCard: React.FC<{ car: SampleCar; start?: number }> = ({ car, start = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = pop(frame, fps, start);
  const head = rise(frame, fps, start + 2);
  const row = (i: number) => start + 8 + i * STAGGER;
  const miles = car.mileage[car.mileage.length - 1];
  return (
    <div
      style={{
        width: SAFE.w,
        boxSizing: "border-box",
        borderRadius: 40,
        border: "2px solid rgba(51,65,85,0.7)",
        background: "rgba(17,26,43,0.92)",
        boxShadow: "0 40px 120px -30px rgba(34,211,238,0.28)",
        padding: "34px 40px 22px",
        opacity: Math.min(1, enter * 1.5),
        transform: `translateY(${(1 - enter) * 70}px) scale(${0.97 + enter * 0.03})`,
        fontFamily: FONT.sans,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 22, opacity: head.opacity }}>
        <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: 4, textTransform: "uppercase", color: T.accent }}>What you&apos;ll see</span>
        <span style={{ fontSize: 24, color: T.dim }}>Example result</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 24, marginBottom: 14, opacity: head.opacity, transform: `translateY(${head.y * 0.4}px)` }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "inline-block", background: CHIP, color: "#0F172A", borderRadius: 12, padding: "4px 20px", fontFamily: FONT.mono, fontWeight: 800, fontSize: 40, letterSpacing: 4 }}>{car.plate}</div>
          <div style={{ marginTop: 12, fontSize: 42, fontWeight: 700, color: "#fff", whiteSpace: "nowrap" }}>{car.title}</div>
          <div style={{ fontSize: 26, color: T.muted, whiteSpace: "nowrap" }}>{car.spec}</div>
        </div>
        <Ring score={car.score} at={start + 6} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 0, borderTop: `2px solid ${T.rule}` }}>
        <Row index={0} start={start} icon="mot" iconColour={T.good} label="MOT" main={`Valid until ${car.motUntil}`} note={motNote(car.mot)}>
          <MotMarks results={car.mot} at={row(0) + 8} />
        </Row>
        <Row index={1} start={start} icon="mileage" iconColour={T.accent} label="Mileage" main={MILES(miles)} note={car.mileageNote}>
          <MileageSpark values={car.mileage} at={row(1) + 6} />
        </Row>
        <Row index={2} start={start} icon="value" iconColour={T.warn} label="Value" main={car.value} note="Private sale, from market data">
          <ValueBand pos={car.valuePos} at={row(2) + 6} />
        </Row>
        <Row index={3} start={start} icon="tax" iconColour={T.accent} label="Tax & ULEZ" main={car.ulez ? "Taxed · ULEZ compliant" : "Taxed · ULEZ charge applies"} note={car.taxNote}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
            <Chip label="TAX" at={row(3) + 6} />
            {car.ulez ? <Chip label="ULEZ" at={row(3) + 10} /> : null}
          </div>
        </Row>
        <Row index={4} start={start} icon="recalls" iconColour={T.warn} label="Recalls" main={car.openRecalls ? `${car.openRecalls} outstanding` : "None outstanding"} note={car.openRecalls ? "Free fix at a dealer" : "Checked with DVSA"}>
          <RecallBadge open={car.openRecalls} at={row(4) + 6} />
        </Row>
        <Row index={5} start={start} icon="costs" iconColour="#A78BFA" label="Running costs" main={car.runningCost} note="Fuel, insurance and more">
          <CostBar split={car.costSplit} at={row(5) + 6} />
        </Row>
      </div>
    </div>
  );
};
