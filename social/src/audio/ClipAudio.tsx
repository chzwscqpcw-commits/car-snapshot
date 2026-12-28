import React from "react";
import { Audio, Easing, Sequence, interpolate, staticFile, useVideoConfig } from "remotion";
import { BEAT } from "../compositions/shared";
import { DEMO } from "../compositions/ToolDemo";
import { TOT } from "../compositions/ThisOrThat";
import { BIG_CLOSING, COUNT } from "../compositions/BigNumber";
import { STAGGER } from "../brand/charts";
import type { CompositionId } from "../props";
import { cuesFor, SFX_FRAMES, SFX_GAIN, type Beats } from "./cues";
import { LEGACY_TRACK, TRACKS, type AudioPlan } from "./tracks";

/** The music bed's level under everything else (the files sit at about -14 LUFS), and while someone is speaking. */
export const BED = 0.95;
export const BED_UNDER_VOICE = 0.5;
/** Speech spans closer together than this (frames) share one dip, so the music does not pump between lines. */
const DUCK_JOIN = 90;
/** The dip eases in over this many frames before speech and back out over this many after it. */
const DUCK_IN = 18;
const DUCK_OUT = 40;
/** Sound effects are held back while someone is speaking. */
const SFX_UNDER_VOICE = 0.4;
/** Voice-over level: the files are normalised to about -13 LUFS. */
const VOICE_GAIN = 1;

/** The compositions' own beat constants, so a retimed animation takes its sounds with it. */
function beats(): Beats {
  return {
    clip: { data: BEAT.data, outro: BEAT.outro, closing: BEAT.closing, stagger: STAGGER },
    tot: { cardA: TOT.cardA, cardB: TOT.cardB, countdown: TOT.countdown, seconds: TOT.seconds, reveal: TOT.reveal, closing: TOT.closing },
    demo: DEMO,
    big: { from: COUNT.from, to: COUNT.to, closing: BIG_CLOSING },
  };
}

/** The music bed's gain at a frame: faded in and out, dipped while the voice speaks. */
export function bedGain(frame: number, total: number, voice: AudioPlan["voice"]): number {
  const fade = interpolate(frame, [0, 24, total - 50, total - 4], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // One dip across lines that follow closely, with soft ease-in and ease-out.
  const spans: Array<[number, number]> = [];
  for (const v of voice ?? []) {
    const last = spans[spans.length - 1];
    if (last && v.from - last[1] < DUCK_JOIN) last[1] = v.from + v.frames;
    else spans.push([v.from, v.from + v.frames]);
  }
  let duck = 1;
  for (const [from, to] of spans) {
    const d = interpolate(frame, [from - DUCK_IN, from, to, to + DUCK_OUT], [1, BED_UNDER_VOICE / BED, BED_UNDER_VOICE / BED, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.sin),
    });
    duck = Math.min(duck, d);
  }
  return BED * fade * duck;
}

/**
 * Everything the clip sounds like: the music bed, the sound effects on the
 * animation's beats and, when one was made, the voice-over. The one audio
 * hook of the shared Frame; `music` false (--silent) means no sound at all.
 */
export const ClipAudio: React.FC = () => {
  const { id, props, durationInFrames } = useVideoConfig();
  const p = props as Record<string, unknown>;
  const plan: AudioPlan = (p.audio as AudioPlan | undefined) ?? { track: LEGACY_TRACK, sfx: true };
  const cues = plan.sfx ? cuesFor(id as CompositionId, p, beats(), durationInFrames) : [];
  return (
    <>
      <Audio src={staticFile(TRACKS[plan.track].file)} volume={(f) => bedGain(f, durationInFrames, plan.voice)} />
      {cues.map((q, i) => (
        <Sequence key={`${q.sfx}-${q.at}-${i}`} from={q.at} durationInFrames={SFX_FRAMES[q.sfx]} layout="none">
          <Audio src={staticFile(`audio/sfx/${q.sfx}.wav`)} volume={SFX_GAIN[q.sfx] * ((plan.voice ?? []).some((v) => q.at >= v.from - 4 && q.at <= v.from + v.frames) ? SFX_UNDER_VOICE : 1)} />
        </Sequence>
      ))}
      {(plan.voice ?? []).map((v) => (
        <Sequence key={v.file} from={v.from} durationInFrames={v.frames + 6} layout="none">
          <Audio src={staticFile(v.file)} volume={VOICE_GAIN} />
        </Sequence>
      ))}
    </>
  );
};
