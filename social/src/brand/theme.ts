/**
 * The site's look, as the clips use it. Values are the PDF report's dark
 * edition (src/lib/report-v2/theme.ts) plus the plate yellow and the
 * slate surfaces from globals.css.
 */
export const T = {
  bg: "#070B14",
  bgLift: "#0B1220",
  surface: "#111A2B",
  surfaceEdge: "#1E293B",
  ink: "#F1F5F9",
  soft: "#CBD5E1",
  muted: "#94A3B8",
  dim: "#64748B",
  rule: "#1E293B",
  ruleStrong: "#334155",
  track: "#162033",
  accent: "#22D3EE",
  accentDeep: "#0E7490",
  blue: "#3B82F6",
  plate: "#F5C518",
  plateInk: "#111111",
  good: "#34D399",
  warn: "#FBBF24",
  risk: "#F87171",
} as const;

/**
 * The display face (headlines, big numbers, the domain on the closing card).
 *
 * One switch. "geist" is the website's own face (Geist sans, no serif anywhere
 * on the site) and is the default. "serif" is Instrument Serif, the PDF
 * report's headline face, which the clips used until Dec 2026; the font file
 * is still loaded either way, so flipping this one constant and re-rendering
 * is the whole comparison. Nothing else in the clips names a display face.
 */
export type DisplayFace = "geist" | "serif";
export const DISPLAY_FACE = "geist" as DisplayFace;

const DISPLAYS = {
  geist: {
    family: "'Geist', system-ui, sans-serif",
    weight: 700,
    /** em: Geist is wider than the serif, so letters pull in a little. */
    tracking: -0.03,
    /** Same headline, same box: Geist at the serif's size runs about a fifth wider. */
    scale: 0.82,
    /** Geist has no italic, so emphasised words take the cyan only. */
    italicEm: false,
  },
  serif: {
    family: "'Instrument Serif', Georgia, serif",
    weight: 400,
    tracking: -0.01,
    scale: 1,
    italicEm: true,
  },
} as const;

export const DISPLAY = DISPLAYS[DISPLAY_FACE];

export const FONT = {
  display: DISPLAY.family,
  sans: "'Geist', system-ui, sans-serif",
  mono: "'Geist Mono', ui-monospace, monospace",
} as const;

/** The display face at a size the serif would use: family, weight, tracking and size together. */
export function displayStyle(size: number, extraTracking = 0): { fontFamily: string; fontWeight: number; fontSize: number; letterSpacing: string } {
  const fontSize = Math.round(size * DISPLAY.scale);
  return { fontFamily: DISPLAY.family, fontWeight: DISPLAY.weight, fontSize, letterSpacing: `${(DISPLAY.tracking + extraTracking).toFixed(3)}em` };
}

/** 1080 × 1920 portrait, 30 fps, 20 seconds. */
export const VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30,
  seconds: 20,
  get frames() {
    return this.fps * this.seconds;
  },
} as const;

/**
 * Safe area. TikTok/Reels draw their own caption and buttons over the lowest
 * ~400 px and the right-hand ~150 px below the middle; the status bar takes
 * the top ~110 px. Everything the viewer must read sits inside this box.
 */
export const SAFE = {
  x: 72,
  w: 1080 - 72 * 2,
  top: 150,
  bottom: 1500,
} as const;

export const DOMAIN = "freeplatecheck.co.uk";
