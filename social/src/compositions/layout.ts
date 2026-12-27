/**
 * The room ranked bars get, as plain numbers so the test can check them
 * without loading Remotion.
 */
import { SAFE } from "../brand/theme";

/** A row is its label, the gap under it and the bar; less than this (46 px of label, 10 of gap, a 22 px bar) and rows draw over each other. */
export const MIN_ROW_HEIGHT = 78;
const MAX_ROW_HEIGHT = 118;
/** Kept free under the bars for the key (UK average) and the outro line. */
export const OUTRO_SPACE = 170;

export function barRowHeight(rows: number, top: number, reserve: number = OUTRO_SPACE): number {
  return Math.min(MAX_ROW_HEIGHT, Math.floor((SAFE.bottom - reserve - top) / rows));
}

/** The town clip: bars under the big number, with no outro line below them. */
export const SPOTLIGHT_BARS = { top: 990, reserve: 0 } as const;
