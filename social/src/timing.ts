/**
 * How long each composition runs and which frame is its poster. Plain
 * numbers (no Remotion import) so the renderer, the gallery and the Studio
 * root all read one place.
 */
import { VIDEO } from "./brand/theme";
import type { CompositionId } from "./props";

export interface Timing {
  frames: number;
  /** The still shown as the cover: the hook and the part worth seeing, before any outro. */
  poster: number;
}

/** Length of the chart, list and 404 clips: 12 seconds. The tool demo and big number keep their own, narrated, timelines. */
export const CLIP_FRAMES = 360;

const DEFAULT: Timing = { frames: CLIP_FRAMES, poster: 190 };

const OVERRIDES: Partial<Record<CompositionId, Timing>> = {
  // The cover poses the question: both options up, the countdown not yet at zero.
  ThisOrThat: { frames: 380, poster: 130 },
  // The phone with its result built up, before the closing card.
  ToolDemo: { frames: VIDEO.frames, poster: 360 },
  // One number held for about eight seconds, then the closing card.
  BigNumber: { frames: 400, poster: 150 },
};

export function timingFor(id: CompositionId): Timing {
  return OVERRIDES[id] ?? DEFAULT;
}
