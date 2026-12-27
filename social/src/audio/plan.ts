import { type IsoWeek } from "../calendar";
import type { WeekBuild } from "../plan";
import { timingFor } from "../timing";
import { tracksForWeek, type AudioPlan } from "./tracks";
import { makeVoice } from "./voice";

export interface AudioOptions {
  /** Sound effects on the beats; `--no-sfx` turns them off. */
  sfx: boolean;
  /** Try to add the voice-over to the two narrated formats; `--voice`. */
  voice: boolean;
}

export const DEFAULT_AUDIO: AudioOptions = { sfx: true, voice: false };

/**
 * Give each clip of a week its sound: the rotation's track, the effects
 * switch and, if asked and possible, a voice-over. Sets `props.audio` and
 * returns what happened, for the log. A week with `music` off is left silent
 * (no `audio` at all).
 */
export async function applyAudio(week: IsoWeek, build: WeekBuild, opts: AudioOptions, log: (s: string) => void = () => {}): Promise<void> {
  const tracks = tracksForWeek(week);
  for (const [i, clip] of build.clips.entries()) {
    const props = clip.picked.props as unknown as Record<string, unknown>;
    if (!props.music) continue;
    const plan: AudioPlan = { track: tracks[i], sfx: opts.sfx };
    if (opts.voice) {
      const r = await makeVoice(clip.picked.composition, clip.id, props, timingFor(clip.picked.composition).frames);
      if ("voice" in r) plan.voice = r.voice;
      else if (r.skip !== "no narration for this format") log(`  voice  ${clip.id}: music only (${r.skip})`);
    }
    props.audio = plan;
  }
}
