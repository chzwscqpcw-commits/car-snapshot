/**
 * The props of every composition. Pickers (src/pickers) build them from the
 * site's data; compositions (src/compositions) draw them. Everything here is
 * plain JSON so Remotion can pass it as inputProps.
 */

export interface Common {
  /** Burned-in hook, as segments; `{ em }` parts render italic cyan. */
  hook: Array<string | { em: string }>;
  eyebrow: string;
  source: string;
  cta: string;
  /** The sample plate on the closing card (never a real registration). */
  plate: string;
  music: boolean;
  /** The clip's sound (track, effects, voice); set by buildWeek, absent in Studio. See src/audio. */
  audio?: import("./audio/tracks").AudioPlan;
}

export interface RankRow {
  label: string;
  value: number;
  display: string;
  sub?: string;
}

/** Theft: a ranked list against a national line. */
export interface TheftProps extends Common {
  variant: "most-stolen" | "least-stolen" | "vans" | "risers" | "by-age";
  rows: RankRow[];
  national: number;
  nationalLabel: string;
  unit: string;
  intro: string;
  outro: string;
}

export interface HowManyLeftProps extends Common {
  name: string;
  licensed: number;
  sorn: number;
  category: string;
  outro: string;
}

export interface ColoursProps extends Common {
  variant: "top" | "rare";
  rows: Array<RankRow & { swatch: string }>;
  intro: string;
  outro: string;
}

export interface RegistrationsProps extends Common {
  variant: "total" | "bev" | "diesel";
  columns: Array<{ label: string; value: number; highlight?: boolean }>;
  line: Array<{ x: string; y: number }>;
  intro: string;
  outro: string;
}

export interface WrongTurnProps extends Common {
  lines: string[];
}

export interface ValueTableProps extends Common {
  variant: "holders" | "losers";
  rows: RankRow[];
  intro: string;
  outro: string;
}

export interface WorthAfterProps extends Common {
  name: string;
  newPrice: number;
  points: Array<{ age: number; value: number }>;
  intro: string;
  outro: string;
}

export interface UsedPriceTrendProps extends Common {
  line: Array<{ x: string; y: number }>;
  annotations: Array<{ index: number; text: string }>;
  intro: string;
  outro: string;
}

export interface FailReasonsProps extends Common {
  subject: string;
  rows: RankRow[];
  ranked: boolean;
  intro: string;
  outro: string;
}

export interface PassByAreaProps extends Common {
  variant: "best" | "worst" | "spotlight";
  rows: RankRow[];
  national: number;
  /** The town of a spotlight clip: its own pass rate against the UK's. */
  spotlight?: { name: string; passRate: number; tests: number };
  intro: string;
  outro: string;
}

export interface PassByModelProps extends Common {
  variant: "best" | "worst" | "makes";
  rows: RankRow[];
  national: number;
  intro: string;
  outro: string;
}

export interface SeasonDueProps extends Common {
  monthIndex: number;
  columns: Array<{ label: string; value: number; highlight?: boolean }>;
  intro: string;
  outro: string;
}

/** One side of a This-or-that pair: a model and its first-time MOT result. */
export interface VersusOption {
  name: string;
  /** First-time pass rate, percent. */
  pass: number;
  /** 100 − pass, percent. */
  fail: number;
  tests: number;
}

/** "Which fails its MOT more?": two models, a countdown, then both rates. */
export interface ThisOrThatProps extends Common {
  a: VersusOption;
  b: VersusOption;
  /** Which of the two fails more often (the lower pass rate). */
  failsMore: "a" | "b";
  intro: string;
  /** The verdict line under the reveal. */
  outro: string;
}

/** An animated phone: a sample plate typed into the checker, the result building up. Invented values only. */
export interface ToolDemoProps extends Common {
  car: {
    title: string;
    spec: string;
    motUntil: string;
    /** Oldest first; "retest" = failed first time. */
    mot: Array<"pass" | "retest">;
    /** Odometer at each MOT, oldest first. */
    mileage: number[];
    mileageNote: string;
  };
  /** One short caption per step, in order: type, check, MOT, mileage and history, wrap-up. */
  steps: [string, string, string, string, string];
}

/** One stat in giant type, with a line of explanation. */
export interface BigNumberProps extends Common {
  value: number;
  decimals: number;
  prefix: string;
  suffix: string;
  /** What the number counts, under it. */
  label: string;
  /** One line of context. */
  explain: string;
}

export type CompositionId =
  | "Theft"
  | "HowManyLeft"
  | "Colours"
  | "Registrations"
  | "WrongTurn"
  | "ValueTable"
  | "WorthAfter"
  | "UsedPriceTrend"
  | "FailReasons"
  | "PassByArea"
  | "PassByModel"
  | "SeasonDue"
  | "ThisOrThat"
  | "ToolDemo"
  | "BigNumber";

export type AnyProps =
  | TheftProps
  | HowManyLeftProps
  | ColoursProps
  | RegistrationsProps
  | WrongTurnProps
  | ValueTableProps
  | WorthAfterProps
  | UsedPriceTrendProps
  | FailReasonsProps
  | PassByAreaProps
  | PassByModelProps
  | SeasonDueProps
  | ThisOrThatProps
  | ToolDemoProps
  | BigNumberProps;

/** What a picker returns: the composition, its props, and the words around it. */
export interface Picked<P extends AnyProps = AnyProps> {
  composition: CompositionId;
  props: P;
  /** Short, for the email list and the release notes. */
  title: string;
  /** The caption body (no hashtags, no link): templated from the data. */
  caption: string;
  /** Topic hashtags, beyond the audience's standard set. */
  tags: string[];
  /** Where the numbers come from, and the data's date. */
  source: string;
  sourceDate: string;
}
