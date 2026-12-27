/**
 * The music: which track each clip gets.
 *
 * Seven formats, each with its own short list of tracks, and a rotation that
 * is a pure function of the clip's place in the series, so re-rendering a
 * week always gives the same track and no two clips in a row (the last of
 * one week and the first of the next included) share one.
 *
 * The first nine weeks (2026-W45 to W53) are already rendered and queued with
 * "digital-clouds", so they keep it. The rotation starts at the calendar's
 * cut-over week (2027-W01), with "digital-clouds" as the clip before it.
 *
 * Plain numbers and strings only (no Remotion import): the renderer, the
 * tests and the Studio all read this file.
 */
import { ROTATION_CUTOVER, isoWeekMonday, nextWeek, planWeek, weekDiff, weekLabel, type IsoWeek, type Topic } from "../calendar";

export type TrackId = "digital-clouds" | "close-up" | "ramp-it-up" | "curiosity" | "house-02" | "stay-with-me";

/** Every track: file under public/audio/music/ and where it came from (the licence reading is in CREDITS.md). */
export const TRACKS: Record<TrackId, { file: string; title: string; artist: string; mixkitId: number }> = {
  "digital-clouds": { file: "audio/music/digital-clouds.mp3", title: "Digital Clouds", artist: "Alejandro Magaña (A. M.)", mixkitId: 175 },
  "close-up": { file: "audio/music/close-up.mp3", title: "Close Up", artist: "Michael Ramir C.", mixkitId: 1167 },
  "ramp-it-up": { file: "audio/music/ramp-it-up.mp3", title: "Ramp It Up", artist: "Ahjay Stelino", mixkitId: 69 },
  curiosity: { file: "audio/music/curiosity.mp3", title: "Curiosity", artist: "Diego Nava", mixkitId: 480 },
  "house-02": { file: "audio/music/house-02.mp3", title: "House 02", artist: "Lily J", mixkitId: 744 },
  "stay-with-me": { file: "audio/music/stay-with-me.mp3", title: "Stay With Me", artist: "Michael Ramir C.", mixkitId: 838 },
};

export type AudioFormat = "bars" | "tables" | "tool-demo" | "this-or-that" | "seasonal";

/** Which tracks suit each format. Every list has at least two, so "not the last one's" always leaves a choice. */
export const POOLS: Record<AudioFormat, readonly TrackId[]> = {
  bars: ["ramp-it-up", "digital-clouds", "house-02"],
  tables: ["curiosity", "stay-with-me", "digital-clouds"],
  "tool-demo": ["close-up", "digital-clouds"],
  "this-or-that": ["house-02", "close-up", "ramp-it-up"],
  seasonal: ["stay-with-me", "curiosity"],
};

export function formatOf(topic: Topic): AudioFormat {
  switch (topic) {
    case "tool-demo":
      return "tool-demo";
    case "this-or-that":
      return "this-or-that";
    case "season-due":
      return "seasonal";
    case "value-table":
    case "worth-after":
    case "used-price-trend":
      return "tables";
    default:
      return "bars";
  }
}

/** The track before the rotation starts: what the nine queued weeks used. */
export const LEGACY_TRACK: TrackId = "digital-clouds";

/**
 * The track of every clip of `week`, in posting order (Monday, Wednesday,
 * Friday). Replays the rotation from the cut-over week; a week before it gets
 * the legacy track.
 */
export function tracksForWeek(week: IsoWeek): [TrackId, TrackId, TrackId] {
  const n = weekDiff(ROTATION_CUTOVER, week);
  if (n < 0) return [LEGACY_TRACK, LEGACY_TRACK, LEGACY_TRACK];
  let prev: TrackId = LEGACY_TRACK;
  const used: Partial<Record<AudioFormat, number>> = {};
  let last: [TrackId, TrackId, TrackId] = [LEGACY_TRACK, LEGACY_TRACK, LEGACY_TRACK];
  for (let i = 0; i <= n; i++) {
    const plan = planWeek(nextWeek(ROTATION_CUTOVER, i));
    last = plan.slots.map((slot) => {
      const f = formatOf(slot.topic);
      const options = POOLS[f].filter((t) => t !== prev);
      const pick = options[(used[f] ?? 0) % options.length];
      used[f] = (used[f] ?? 0) + 1;
      prev = pick;
      return pick;
    }) as [TrackId, TrackId, TrackId];
  }
  return last;
}

/** What the renderer is told about a clip's sound (a prop of the composition). */
export interface AudioPlan {
  track: TrackId;
  /** Light sound effects on the animation's beats. */
  sfx: boolean;
  /** An AI voice-over, when one was made for this clip: lines placed on the clip's timeline (files under public/). */
  voice?: Array<{ file: string; from: number; frames: number }>;
}

export function describeWeek(week: IsoWeek): string {
  return `${weekLabel(week)} ${tracksForWeek(week).join(" / ")} (from ${isoWeekMonday(week).toISOString().slice(0, 10)})`;
}
