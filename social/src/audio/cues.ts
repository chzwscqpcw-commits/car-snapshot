/**
 * Sound-effect cues: which effect lands on which frame, per composition.
 *
 * Pure (no Remotion import) so the tests can run it. The beat numbers are
 * not copied here: ClipAudio.tsx hands in the compositions' own constants
 * (BEAT in compositions/shared.tsx, TOT, DEMO, COUNT, the bar STAGGER), so a
 * clip whose animation is retimed carries its sounds with it.
 *
 * The effects (public/audio/sfx, made by scripts/make-sfx.ts):
 *   tick    a number or a row arriving
 *   whoosh  a block of content moving in
 *   hit     the final answer landing
 *   close   the closing card
 */
import type { CompositionId } from "../props";

export type Sfx = "tick" | "whoosh" | "hit" | "close";

export interface Cue {
  at: number;
  sfx: Sfx;
}

/** Mix level of each effect (0 to 1), under the music bed. The files peak at about -3 dBFS. */
export const SFX_GAIN: Record<Sfx, number> = { tick: 0.16, whoosh: 0.2, hit: 0.3, close: 0.26 };

/** The frame counts the effect files play for, with a little to spare (they are 0.06 to 1.1 s). */
export const SFX_FRAMES: Record<Sfx, number> = { tick: 6, whoosh: 20, hit: 18, close: 36 };

export interface Beats {
  clip: { data: number; outro: number; closing: number; stagger: number };
  tot: { cardA: number; cardB: number; countdown: number; seconds: number; reveal: number; closing: number };
  demo: { phoneIn: number; type: number; perChar: number; tap: number; car: number; mot: number; mileage: number; history: number; closing: number };
  big: { from: number; to: number; closing: number };
}

type Loose = Record<string, unknown>;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function cuesFor(id: CompositionId, props: Loose, b: Beats, frames: number): Cue[] {
  const cues: Cue[] = [];
  const add = (at: number, sfx: Sfx) => cues.push({ at: Math.round(at), sfx });
  const c = b.clip;

  switch (id) {
    case "ToolDemo": {
      const d = b.demo;
      add(d.phoneIn, "whoosh");
      const plate = String(props.plate ?? "");
      for (let i = 0; i < plate.replace(/\s/g, "").length; i++) add(d.type + i * d.perChar, "tick");
      add(d.tap, "tick");
      add(d.car, "whoosh");
      add(d.mot, "tick");
      add(d.mileage, "tick");
      add(d.history, "hit");
      add(d.closing, "close");
      break;
    }
    case "ThisOrThat": {
      const t = b.tot;
      add(t.cardA, "whoosh");
      add(t.cardB, "whoosh");
      for (let s = 0; s < t.seconds; s++) add(t.countdown + s * 30, "tick");
      add(t.reveal, "hit");
      add(t.closing, "close");
      break;
    }
    case "BigNumber": {
      const n = b.big;
      add(n.from - 6, "whoosh");
      // The count slows as it lands (ease-out), so the ticks bunch up at the end.
      for (let i = 1; i <= 8; i++) add(n.from + (n.to - n.from) * (1 - (1 - i / 8) ** 1.6), "tick");
      add(n.to, "hit");
      add(n.closing, "close");
      break;
    }
    case "WrongTurn": {
      add(c.data - 6, "whoosh");
      list(props.lines).forEach((_, i) => add(c.data + 70 + i * 28, "tick"));
      add(c.closing, "close");
      break;
    }
    default: {
      add(c.data - 6, "whoosh");
      // Row-shaped clips: a tick as each row starts.
      list(props.rows)
        .slice(0, 8)
        .forEach((_, i) => add(c.data + 6 + i * c.stagger, "tick"));
      // The line that gives the answer.
      if (props.outro) add(c.outro, "hit");
      add(c.closing, "close");
    }
  }
  return cues.filter((q) => q.at >= 0 && q.at + SFX_FRAMES[q.sfx] <= frames).sort((x, y) => x.at - y.at);
}
