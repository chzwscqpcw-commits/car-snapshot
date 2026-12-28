import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, fadeOut, pop, rise } from "../brand/motion";
import { FONT, SAFE, T } from "../brand/theme";
import type { ThisOrThatProps, VersusOption } from "../props";
import { Clip } from "./shared";

/** Beats of the This-or-that clip, in frames at 30 fps. */
export const TOT = {
  cardA: 30,
  cardB: 44,
  vs: 58,
  guess: 78,
  /** The countdown starts here and runs `SECONDS` seconds. */
  countdown: 96,
  seconds: 3,
  closing: 300,
  get reveal() {
    return this.countdown + this.seconds * 30 + 6;
  },
} as const;

const CARD_W = 440;
const CARD_H = 400;
const CARD_TOP = 650;
const POS = { a: SAFE.x, b: 1080 - SAFE.x - CARD_W } as const;

const Card: React.FC<{ side: "a" | "b"; opt: VersusOption; fails: boolean; delay: number }> = ({ side, opt, fails, delay }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = pop(frame, fps, delay);
  const reveal = ease(frame, TOT.reveal, TOT.reveal + 40);
  const shown = opt.fail * reveal;
  const edge = reveal > 0.02 ? (fails ? T.risk : T.good) : T.ruleStrong;
  const tint = reveal > 0.02 ? (fails ? "rgba(248,113,113,0.10)" : "rgba(52,211,153,0.08)") : T.surface;
  return (
    <div
      style={{
        position: "absolute",
        left: POS[side],
        top: CARD_TOP,
        width: CARD_W,
        height: CARD_H,
        borderRadius: 32,
        background: tint,
        border: `3px solid ${edge}`,
        padding: "26px 28px",
        boxSizing: "border-box",
        opacity: Math.min(1, p * 1.4),
        transform: `translateY(${(1 - p) * 70}px) scale(${0.94 + p * 0.06})`,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ width: 60, height: 60, borderRadius: 18, background: T.plate, color: T.plateInk, fontWeight: 800, fontSize: 38, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {side.toUpperCase()}
        </div>
        {reveal > 0.02 ? (
          <div
            style={{
              fontFamily: FONT.mono,
              fontSize: 22,
              letterSpacing: 2,
              textTransform: "uppercase",
              color: fails ? T.risk : T.good,
              opacity: ease(frame, TOT.reveal + 30, TOT.reveal + 44),
            }}
          >
            {fails ? "Fails more" : "Fails less"}
          </div>
        ) : null}
      </div>
      <div style={{ marginTop: 22, fontSize: opt.name.length > 20 ? 40 : 50, fontWeight: 700, lineHeight: 1.08, letterSpacing: -0.5, textWrap: "balance" }}>{opt.name}</div>
      <div style={{ flex: 1 }} />
      <div style={{ opacity: reveal, minHeight: 150 }}>
        <div style={{ fontFamily: FONT.display, fontSize: 124, lineHeight: 0.95, color: fails ? T.risk : T.good }}>{shown.toFixed(1)}%</div>
        <div style={{ fontFamily: FONT.mono, fontSize: 22, color: T.muted, marginTop: 10 }}>fail first time · {opt.pass.toFixed(1)}% pass</div>
        <div style={{ height: 12, borderRadius: 6, background: T.track, marginTop: 14, overflow: "hidden" }}>
          <div style={{ width: `${Math.min(100, (shown / 50) * 100)}%`, height: "100%", background: fails ? T.risk : T.good }} />
        </div>
      </div>
    </div>
  );
};

/** The pause: five seconds of ring and numeral while viewers guess. */
const Countdown: React.FC = () => {
  const frame = useCurrentFrame();
  const local = frame - TOT.countdown;
  const visible = interpolate(frame, [TOT.countdown - 6, TOT.countdown + 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) * fadeOut(frame, TOT.reveal, 10);
  if (visible <= 0.01) return null;
  const n = Math.max(1, TOT.seconds - Math.floor(Math.max(0, local) / 30));
  const within = (Math.max(0, local) % 30) / 30; // 0 → 1 inside each second
  const kick = 1 + 0.12 * Math.max(0, 1 - within * 4);
  const r = 118;
  const circ = 2 * Math.PI * r;
  const overall = Math.min(1, Math.max(0, local) / (TOT.seconds * 30));
  return (
    <div style={{ position: "absolute", left: 0, top: 1130, width: 1080, display: "flex", justifyContent: "center", opacity: visible }}>
      <div style={{ position: "relative", width: 280, height: 280 }}>
        <svg width={280} height={280} style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}>
          <circle cx={140} cy={140} r={r} fill="none" stroke={T.track} strokeWidth={14} />
          <circle cx={140} cy={140} r={r} fill="none" stroke={T.accent} strokeWidth={14} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * overall} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.display, fontSize: 170, color: T.ink, transform: `scale(${kick})` }}>{n}</div>
      </div>
    </div>
  );
};

export const ThisOrThat: React.FC<ThisOrThatProps> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const vs = pop(frame, fps, TOT.vs);
  const guess = rise(frame, fps, TOT.guess);
  const gapIn = rise(frame, fps, TOT.reveal + 50);
  const winner = p.failsMore === "a" ? p.a : p.b;
  const other = p.failsMore === "a" ? p.b : p.a;
  const gap = Math.round((winner.fail - other.fail) * 10) / 10;
  const guessGone = fadeOut(frame, TOT.reveal, 10);
  return (
    <Clip p={p} intro={p.intro} outro={p.outro} closingAt={TOT.closing}>
      <Card side="a" opt={p.a} fails={p.failsMore === "a"} delay={TOT.cardA} />
      <Card side="b" opt={p.b} fails={p.failsMore === "b"} delay={TOT.cardB} />
      <div
        style={{
          position: "absolute",
          left: 540 - 44,
          top: CARD_TOP + CARD_H / 2 - 44,
          width: 88,
          height: 88,
          borderRadius: 44,
          background: T.bg,
          border: `3px solid ${T.accent}`,
          color: T.accent,
          fontFamily: FONT.mono,
          fontWeight: 700,
          fontSize: 32,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: Math.min(1, vs * 1.4),
          transform: `scale(${0.6 + vs * 0.4})`,
        }}
      >
        VS
      </div>
      <div style={{ position: "absolute", left: SAFE.x, top: 1090, width: SAFE.w, textAlign: "center", fontSize: 40, fontWeight: 600, color: T.plate, opacity: guess.opacity * guessGone, transform: `translateY(${guess.y}px)` }}>
        Guess in the comments
      </div>
      <Countdown />
      <div style={{ position: "absolute", left: SAFE.x, top: 1110, width: SAFE.w, textAlign: "center", opacity: gapIn.opacity, transform: `translateY(${gapIn.y}px)` }}>
        <div style={{ fontFamily: FONT.display, fontSize: 150, lineHeight: 1, color: T.plate }}>{gap.toFixed(1)} pts</div>
        <div style={{ fontFamily: FONT.mono, fontSize: 24, letterSpacing: 2, textTransform: "uppercase", color: T.muted, marginTop: 8 }}>gap in first-time fails</div>
      </div>
    </Clip>
  );
};
