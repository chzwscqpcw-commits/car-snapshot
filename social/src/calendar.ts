/**
 * The weekly calendar: which clips a given ISO week gets: three (Monday,
 * Wednesday, Friday) up to 2026-W53, one a day (seven) from 2027-W01.
 *
 * Everything here is a pure function of the week, so re-rendering
 * "2026-W46" months later gives the same clips, and the Saturday job
 * and a local `npm run social:render -- --week 2026-W46` agree.
 *
 * Rotation. Each audience has a list of topics; the topic for a week is
 * chosen by the number of weeks since the first week of the series, so
 * consecutive weeks never share a topic. Inside a topic, the subject (a
 * model, a postcode area, a ranking) comes from the topic's own occurrence
 * count, replayed from the first week — so "how many left" walks its list of
 * models one per appearance and repeats nothing until the list is exhausted
 * (the lists are long enough for well over a year of weeks).
 *
 * The MOT slot has a seasonal override: in the first week of March and of
 * September, the registration waves, the clip is "your MOT may be due".
 */

export type Audience = "brand" | "sellers" | "mot";

export type BrandTopic = "theft" | "how-many-left" | "colours" | "registrations" | "wrong-turn" | "tool-demo" | "big-number";
export type SellersTopic = "value-table" | "worth-after" | "used-price-trend" | "value-number";
export type MotTopic = "fail-reasons" | "pass-by-area" | "pass-by-model" | "season-due" | "this-or-that";
export type Topic = BrandTopic | SellersTopic | MotTopic;

/** The first week of the series (Monday 2 November 2026). Week counts and rotations start here. */
export const SERIES_START = { year: 2026, week: 45 } as const;

/**
 * The rotations the first nine weeks (2026-W45 to W53) ran on. Those clips
 * are rendered and queued, so these lists stay exactly as they were: a
 * re-render of any of those weeks must give the same three clips.
 */
const LEGACY_BRAND: readonly BrandTopic[] = ["theft", "how-many-left", "colours", "registrations", "theft", "how-many-left", "wrong-turn"];
const LEGACY_SELLERS: readonly SellersTopic[] = ["value-table", "worth-after", "used-price-trend", "worth-after"];
const LEGACY_MOT: readonly MotTopic[] = ["fail-reasons", "pass-by-area", "pass-by-model"];

/**
 * From 2027-W01 there is a clip every day. A week is seven slots, each an
 * audience: Monday, Thursday and Sunday are brand clips, Tuesday and Friday
 * MOT clips, Wednesday and Saturday sellers clips. Each audience walks its
 * own list: the brand list takes three entries a week (24 long, so it comes
 * round every eight weeks), the MOT list two (16, also eight weeks) and the
 * sellers list two (32, sixteen weeks), so the weeks they line up in keep
 * changing. The lists were searched for, then frozen; calendar.test.ts holds
 * them to what the search kept, over a year of weeks:
 *   - no topic follows itself in its audience's list, the wrap-around included;
 *   - no two days running share a look (bars next to bars, say), and a week
 *     has at most three clips of one look;
 *   - tool-demo (the same clip with other cars) comes at least three weeks
 *     apart, wrong-turn three, big-number two, and used-price-trend (whose
 *     figures stop early in 2025) once in sixteen weeks;
 *   - this-or-that, the guessing game, fills about half of the MOT days.
 * Content is the limit, not the calendar: a topic's subjects (a model, a
 * town, a statistic) run out and come round again after about a year at this
 * pace, the small ones (colours, registrations, tool demo cars) sooner.
 */
export const BRAND_TOPICS: readonly BrandTopic[] = [
  "tool-demo", "colours", "how-many-left", "registrations", "how-many-left", "big-number", "theft", "how-many-left",
  "wrong-turn", "registrations", "theft", "how-many-left", "big-number", "how-many-left", "colours", "tool-demo",
  "how-many-left", "theft", "how-many-left", "wrong-turn", "colours", "big-number", "registrations", "theft",
];
export const MOT_TOPICS: readonly MotTopic[] = [
  "fail-reasons", "this-or-that", "pass-by-area", "this-or-that", "fail-reasons", "this-or-that", "pass-by-model", "this-or-that",
  "fail-reasons", "pass-by-area", "this-or-that", "pass-by-model", "this-or-that", "pass-by-area", "this-or-that", "pass-by-model",
];
export const SELLERS_TOPICS: readonly SellersTopic[] = [
  "worth-after", "value-table", "worth-after", "value-table", "value-number", "value-table", "worth-after", "value-table",
  "worth-after", "used-price-trend", "value-number", "worth-after", "value-table", "worth-after", "value-number", "worth-after",
  "value-number", "value-table", "worth-after", "value-table", "worth-after", "value-number", "worth-after", "value-number",
  "value-table", "worth-after", "value-number", "worth-after", "value-table", "worth-after", "value-table", "value-number",
];

/** The days of a daily week, with the audience each carries and its offset from Monday. */
export const DAILY_DAYS = [
  { day: "Monday", audience: "brand", offset: 0 },
  { day: "Tuesday", audience: "mot", offset: 1 },
  { day: "Wednesday", audience: "sellers", offset: 2 },
  { day: "Thursday", audience: "brand", offset: 3 },
  { day: "Friday", audience: "mot", offset: 4 },
  { day: "Saturday", audience: "sellers", offset: 5 },
  { day: "Sunday", audience: "brand", offset: 6 },
] as const;

/** The first week with a clip every day. Before it a week has three (Monday, Wednesday, Friday). */
export const DAILY_FROM = { year: 2027, week: 1 } as const;
/** Kept for older callers: the week the rotations changed. */
export const ROTATION_CUTOVER = DAILY_FROM;

export interface IsoWeek {
  year: number;
  week: number;
}

export interface WeekSlot {
  audience: Audience;
  /** The posting day: Monday, Wednesday and Friday before 2027-W01, every day after. */
  day: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
  topic: Topic;
  /** How many times this topic has come up so far, this week included (0-based). */
  occurrence: number;
  /** The clip's calendar date, ISO (YYYY-MM-DD). */
  date: string;
}

export interface WeekPlan {
  week: IsoWeek;
  label: string;
  /** Monday of the week, ISO date. */
  monday: string;
  /** Weeks since the series started (0 for the first week). */
  index: number;
  slots: WeekSlot[];
}

const DAY_MS = 864e5;

export function weekLabel(w: IsoWeek): string {
  return `${w.year}-W${String(w.week).padStart(2, "0")}`;
}

export function parseWeekLabel(s: string): IsoWeek {
  const m = /^(\d{4})-W(\d{1,2})$/i.exec(s.trim());
  if (!m) throw new Error(`Not an ISO week label (expected e.g. 2026-W46): ${s}`);
  const year = Number(m[1]);
  const week = Number(m[2]);
  if (week < 1 || week > weeksInYear(year)) throw new Error(`${s}: ${year} has ${weeksInYear(year)} ISO weeks`);
  return { year, week };
}

/** The Monday that starts an ISO week, at 00:00 UTC. */
export function isoWeekMonday(w: IsoWeek): Date {
  // 4 January is always in week 1.
  const jan4 = Date.UTC(w.year, 0, 4);
  const jan4Dow = (new Date(jan4).getUTCDay() + 6) % 7; // Monday = 0
  const week1Monday = jan4 - jan4Dow * DAY_MS;
  return new Date(week1Monday + (w.week - 1) * 7 * DAY_MS);
}

/** The ISO week a date falls in (UTC). */
export function isoWeekOf(date: Date): IsoWeek {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + 3); // the Thursday of this week decides the year
  const year = d.getUTCFullYear();
  const week1Thursday = isoWeekMonday({ year, week: 1 }).getTime() + 3 * DAY_MS;
  const week = 1 + Math.round((d.getTime() - week1Thursday) / (7 * DAY_MS));
  return { year, week };
}

export function weeksInYear(year: number): number {
  return isoWeekOf(new Date(Date.UTC(year, 11, 28))).week;
}

/** Weeks between two ISO weeks (b - a). */
export function weekDiff(a: IsoWeek, b: IsoWeek): number {
  return Math.round((isoWeekMonday(b).getTime() - isoWeekMonday(a).getTime()) / (7 * DAY_MS));
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Whether the MOT slot of this week is the seasonal "due this month" clip. */
export function isSeasonWeek(monday: Date): boolean {
  const month = monday.getUTCMonth(); // 0 = January
  const day = monday.getUTCDate();
  // The first Monday of March and of September: the registration waves,
  // when the most cars have an MOT due. One week only: the clip is the same
  // one both times, and a topic never runs in two weeks together.
  return (month === 2 || month === 8) && day <= 7;
}

interface Planned {
  audience: Audience;
  day: WeekSlot["day"];
  offset: number;
  topic: Topic;
}

/** Whether a week is before the daily calendar (three clips, not seven). */
function isLegacy(week: IsoWeek): boolean {
  return weekDiff(week, DAILY_FROM) > 0;
}

/** The slots of a week, in day order, without occurrence counts. */
function topicsFor(index: number, monday: Date): Planned[] {
  const n = Math.max(0, index);
  const cutover = weekDiff(SERIES_START, DAILY_FROM);
  const season = isSeasonWeek(monday);
  if (n < cutover) {
    const [brand, sellers, mot] = [LEGACY_BRAND, LEGACY_SELLERS, LEGACY_MOT];
    return [
      { audience: "brand", day: "Monday", offset: 0, topic: brand[n % brand.length] },
      { audience: "sellers", day: "Wednesday", offset: 2, topic: sellers[n % sellers.length] },
      { audience: "mot", day: "Friday", offset: 4, topic: season ? "season-due" : mot[n % mot.length] },
    ];
  }
  const k = n - cutover;
  const next = { brand: 0, mot: 0, sellers: 0 };
  const lists = { brand: BRAND_TOPICS, mot: MOT_TOPICS, sellers: SELLERS_TOPICS } as const;
  return DAILY_DAYS.map((d) => {
    const per = d.audience === "brand" ? 3 : 2;
    const list = lists[d.audience];
    const topic = list[(per * k + next[d.audience]++) % list.length];
    // The registration waves: the week's first MOT day is "your MOT may be due".
    const isFirstMot = d.audience === "mot" && next.mot === 1;
    return { audience: d.audience, day: d.day, offset: d.offset, topic: season && isFirstMot ? "season-due" : topic };
  });
}

/**
 * The plan for a week. Occurrence counts are replayed from the series start,
 * so each topic's subject list advances exactly once per appearance.
 */
export function planWeek(week: IsoWeek): WeekPlan {
  const index = weekDiff(SERIES_START, week);
  if (index < 0) throw new Error(`${weekLabel(week)} is before the series start (${weekLabel(SERIES_START)})`);
  const seen = new Map<Topic, number>();
  let slots: Array<Planned & { occurrence: number }> = [];
  for (let i = 0; i <= index; i++) {
    const monday = new Date(isoWeekMonday(SERIES_START).getTime() + i * 7 * DAY_MS);
    slots = topicsFor(i, monday).map((p) => {
      const occurrence = seen.get(p.topic) ?? 0;
      seen.set(p.topic, occurrence + 1);
      return { ...p, occurrence };
    });
  }
  const monday = isoWeekMonday(week);
  return {
    week,
    label: weekLabel(week),
    monday: isoDate(monday),
    index,
    slots: slots.map((p) => ({
      audience: p.audience,
      day: p.day,
      topic: p.topic,
      occurrence: p.occurrence,
      date: isoDate(new Date(monday.getTime() + p.offset * DAY_MS)),
    })),
  };
}

/**
 * The week the Thursday job renders for: the week that starts next Monday,
 * or the series' first week if that is still ahead.
 */
export function upcomingWeek(now = new Date()): IsoWeek {
  const thisWeek = isoWeekOf(now);
  const nextMonday = new Date(isoWeekMonday(thisWeek).getTime() + 7 * DAY_MS);
  const next = isoWeekOf(nextMonday);
  return weekDiff(SERIES_START, next) < 0 ? { ...SERIES_START } : next;
}

/** The ISO week `n` weeks after `w`. */
export function nextWeek(w: IsoWeek, n = 1): IsoWeek {
  return isoWeekOf(new Date(isoWeekMonday(w).getTime() + n * 7 * DAY_MS));
}

/**
 * Batches. Up to 2026-W53 Buffer's free plan queued ten posts per channel,
 * so the clips went out three weeks at a time (nine posts), rendered on the
 * Saturday before the batch's first Monday and queued on the Sunday. From
 * 2027-W01 a week is seven clips, which fits ten, so a batch is one week:
 * rendered every Saturday night for the Monday that follows.
 */
export const BATCH_WEEKS = 3;

/** Weeks in the batch that starts at this week. */
export function batchLength(first: IsoWeek): number {
  return isLegacy(first) ? BATCH_WEEKS : 1;
}

/** Whether this week opens a batch. */
export function isBatchStart(week: IsoWeek): boolean {
  const i = weekDiff(SERIES_START, week);
  if (i < 0) return false;
  return isLegacy(week) ? i % BATCH_WEEKS === 0 : true;
}

/** The weeks of the batch that starts at `first` (which need not be a batch start). */
export function batchWeeks(first: IsoWeek, n = batchLength(first)): IsoWeek[] {
  return Array.from({ length: n }, (_, i) => nextWeek(first, i));
}
