/**
 * Pins the calendar and the pickers:
 *   - a week's plan is the same every time it is built;
 *   - no topic repeats in consecutive weeks, and no subject repeats for a year;
 *   - every curated subject exists in the data it is read from;
 *   - captions carry no registration-shaped token and no partner name.
 * Run: npm test (in social/).
 */
import assert from "node:assert/strict";
import { batchWeeks, isBatchStart, isSeasonWeek, isoWeekOf, isoWeekMonday, nextWeek as next, parseWeekLabel, planWeek, upcomingWeek, weekDiff, weekLabel, weeksInYear } from "./calendar";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { captionsFile } from "./captions";
import { MIN_ROW_HEIGHT, SPOTLIGHT_BARS, barRowHeight } from "./compositions/layout";
import { outBase } from "./outdir";
import { buildWeek } from "./plan";
import { HOW_MANY_LEFT_MODELS, pickHowManyLeft } from "./pickers/brand";
import { SAMPLE_CARS } from "@/components/home/sample-cars";
import motPassRates from "@/data/mot-pass-rates.json";
import theftStats from "@/data/theft-stats.json";
import { BIG_NUMBER_IDS, VALUE_NUMBER_IDS, buildBigNumber, pickBigNumber, pickValueNumber } from "./pickers/bigNumber";
import { MIN_GAP, MIN_TESTS, THIS_OR_THAT_PAIRS, pickThisOrThat } from "./pickers/thisOrThat";
import { TOOL_DEMO_CARS, pickToolDemo } from "./pickers/toolDemo";
import { timingFor } from "./timing";
import { FAIL_SUBJECTS, pickFailReasons, pickPassByArea } from "./pickers/mot";
import { WORTH_AFTER_MODELS, curveFalls, pickUsedPriceTrend, pickWorthAfter, threeYearRetention, worthAfterSubjects } from "./pickers/sellers";

// Every curated subject exists in the data it is read from (the pickers throw otherwise).
HOW_MANY_LEFT_MODELS.forEach((_, i) => pickHowManyLeft(i, 0, false));
FAIL_SUBJECTS.forEach((_, i) => pickFailReasons(i, 0, false));
WORTH_AFTER_MODELS.forEach((_, i) => pickWorthAfter(i, 0, false));
// A worth-after clip never shows an older car worth more than a younger one.
// The rule is tested on made-up curves, because which real families rise
// changes with the data.
const curve = (...values: number[]) => ({ newPrice: 20000, points: values.map((value) => ({ value })) });
assert.ok(curveFalls(curve(15000, 9000, 7000, 5000)));
assert.ok(!curveFalls(curve(15000, 7000, 9000, 5000)), "a five-year-old worth more than a three-year-old");
assert.ok(!curveFalls(curve(21000, 9000, 7000, 5000)), "a one-year-old worth more than new");
assert.ok(!curveFalls(curve(15000, 9000, 9000, 5000)), "a flat step");
const fakes: Record<string, ReturnType<typeof curve> | null> = {
  falls: curve(15000, 9000),
  rises: curve(9000, 15000),
  unpriced: null,
  "falls-too": curve(12000, 8000),
};
assert.deepEqual(worthAfterSubjects(Object.keys(fakes), (k) => fakes[k]), ["falls", "falls-too"], "rising and unpriced families are dropped, the order kept");
// And on today's data: every subject a clip can be made from falls.
const subjects = worthAfterSubjects();
assert.ok(subjects.length >= 25, "the subject list keeps most families");
for (let i = 0; i < subjects.length; i++) {
  const { newPrice, points } = pickWorthAfter(i, 0, false).props;
  assert.ok(curveFalls({ newPrice, points }), `worth-after #${i}: the curve must fall with age`);
}
assert.deepEqual(WORTH_AFTER_MODELS.slice(0, 3), ["VOLKSWAGEN|GOLF", "FORD|FIESTA", "NISSAN|QASHQAI"], "the families already posted keep their places");

// This or that: every model in every pair exists in the MOT data with enough
// tests, every pair has a gap worth guessing, none repeats, and the answer is
// the lower pass rate, on side A about as often as on side B.
const PASS_RATES = motPassRates as unknown as Record<string, [number, number]>;
const seenPairs = new Set<string>();
for (const [worse, better] of THIS_OR_THAT_PAIRS) {
  for (const key of [worse, better]) {
    assert.ok(PASS_RATES[key], `this-or-that: ${key} is not in src/data/mot-pass-rates.json`);
    assert.ok(PASS_RATES[key][0] >= MIN_TESTS, `this-or-that: ${key} has only ${PASS_RATES[key][0]} tests`);
  }
  assert.ok(PASS_RATES[better][1] - PASS_RATES[worse][1] >= MIN_GAP, `this-or-that: ${worse} v ${better} is under ${MIN_GAP} points apart`);
  const id = [worse, better].sort().join(" v ");
  assert.ok(!seenPairs.has(id), `this-or-that: ${id} is listed twice`);
  seenPairs.add(id);
}
assert.ok(THIS_OR_THAT_PAIRS.length >= 24 && THIS_OR_THAT_PAIRS.length % 2 === 1, "an odd number of pairs, so a repeat swaps sides");
let aAnswers = 0;
for (let i = 0; i < THIS_OR_THAT_PAIRS.length; i++) {
  const { a, b, failsMore } = pickThisOrThat(i, 0, false).props;
  assert.ok(failsMore === "a" ? a.pass < b.pass : b.pass < a.pass, `this-or-that #${i}: the answer is not the lower pass rate`);
  assert.ok(Math.abs(a.fail + a.pass - 100) < 0.11 && Math.abs(b.fail + b.pass - 100) < 0.11, `this-or-that #${i}: fail is not 100 − pass`);
  if (failsMore === "a") aAnswers++;
}
assert.ok(aAnswers >= 10 && aAnswers <= THIS_OR_THAT_PAIRS.length - 10, `this-or-that: the answer is A ${aAnswers} times in ${THIS_OR_THAT_PAIRS.length}`);
assert.equal(pickThisOrThat(0, 0, false).props.failsMore, "a");
assert.equal(pickThisOrThat(THIS_OR_THAT_PAIRS.length, 0, false).props.failsMore, "b", "a pair that comes round again has its sides swapped");

// Tool demo: only the site's invented example cars, typed on a phone, with the site said to be free.
assert.ok(TOOL_DEMO_CARS.length >= 3, "tool-demo: needs a few example cars");
TOOL_DEMO_CARS.forEach((c, i) => {
  const { props } = pickToolDemo(i, 0, false);
  assert.equal(props.plate, c.plate);
  assert.ok(SAMPLE_CARS.some((s) => s.plate === props.plate && s.title === props.car.title), "tool-demo: a plate that is not a sample car's");
  assert.equal(props.steps.length, 5);
  assert.ok(props.steps.every((t) => t.length <= 36), "tool-demo: a step caption that may wrap onto the phone");
  assert.ok(/free/i.test(props.cta), "tool-demo: the closing card must say the site is free");
  assert.ok(props.car.mot.length === props.car.mileage.length, "tool-demo: one odometer reading per MOT");
});

// Big number: every stat builds from the data and agrees with it.
assert.ok(BIG_NUMBER_IDS.length >= 10, "big-number: keeps a long list of stats");
assert.equal(new Set(BIG_NUMBER_IDS).size, BIG_NUMBER_IDS.length);
for (const id of BIG_NUMBER_IDS) {
  const s = buildBigNumber(id);
  assert.ok(Number.isFinite(s.value) && s.value > 0, `big-number ${id}: bad value ${s.value}`);
  assert.ok(s.label.length > 0 && s.explain.length > 0 && s.source.length > 0, `big-number ${id}: missing words`);
  assert.ok(s.title.length <= 90, `big-number ${id}: title too long`);
}
BIG_NUMBER_IDS.forEach((_, i) => pickBigNumber(i, 0, false));
VALUE_NUMBER_IDS.forEach((_, i) => pickValueNumber(i, 0, false));
assert.ok(VALUE_NUMBER_IDS.length >= 5 && new Set(VALUE_NUMBER_IDS).size === VALUE_NUMBER_IDS.length, "value-number: keeps its own list of valuation stats");
assert.ok(!BIG_NUMBER_IDS.some((id) => VALUE_NUMBER_IDS.includes(id)), "value-number stats are not also on the brand list");
// Every valuation stat is the model's own figure: the share kept after three years of a family in threeYearRetention().
const retention = threeYearRetention();
assert.equal(buildBigNumber("keeps-value").value, Math.round(retention[0].pct));
assert.equal(buildBigNumber("worst-value").value, Math.round(retention[retention.length - 1].pct));
assert.ok(buildBigNumber("runner-up-value").title.includes(retention[1].name));
for (const id of VALUE_NUMBER_IDS) assert.ok(buildBigNumber(id).value > 0 && buildBigNumber(id).value < 100, `${id}: a share of the new price is between 0 and 100`);
assert.equal(buildBigNumber("cars-stolen").value, (theftStats.cars.byYear as Record<string, number>)[String(theftStats.year)], "big-number cars-stolen: not the data's figure");
assert.equal(Math.round(buildBigNumber("most-stolen-multiple").value * 1.56 * 10) / 10, Math.round(theftStats.cars.topByRate[0].per1000 * 10) / 10, "big-number most-stolen-multiple: ratio is off the data");
assert.ok(buildBigNumber("mot-first-pass").value > 50 && buildBigNumber("mot-first-pass").value < 90);

// New formats: a poster inside the clip and before its closing card, and no plate, partner or price on screen.
for (const [id, closing] of [["ThisOrThat", 300], ["ToolDemo", 310], ["BigNumber", 230]] as const) {
  const t = timingFor(id);
  assert.ok(t.poster > 0 && t.poster < t.frames && t.poster < closing, `${id}: poster frame ${t.poster} is not before the closing card`);
}
for (const picked of [pickThisOrThat(0, 0, false), pickToolDemo(0, 0, false), ...BIG_NUMBER_IDS.map((_, i) => pickBigNumber(i, 0, false)), ...VALUE_NUMBER_IDS.map((_, i) => pickValueNumber(i, 0, false))]) {
  const { plate: _plate, ...rest } = picked.props as unknown as Record<string, unknown>;
  const onScreen = JSON.stringify(rest).replace(/"music":(true|false)/, "");
  const text = onScreen.replace(/\b(AB19 CDE|CD21 EFG|GH17 JKL|MN15 PQR|ST20 UVW|XY14 ZAB|C123 XYZ)\b/g, "");
  assert.ok(!/\b[A-Z]{2}\d{2}\s?[A-Z]{3}\b|\b[A-Z]\d{1,3}\s?[A-Z]{3}\b/.test(text), `${picked.composition}: a registration-shaped token on screen`);
  assert.ok(!/carvertical|webuyanycar|wbac|bookmygarage|clickmechanic|warrantywise|fixter|awin|everflow|rakuten|confused/i.test(text), `${picked.composition}: a partner is named on screen`);
}

// The nine weeks already rendered keep their topics, whatever the rotations become.
const queued = ["2026-W45", "2026-W46", "2026-W47", "2026-W48", "2026-W49", "2026-W50", "2026-W51", "2026-W52", "2026-W53"].map((l) => planWeek(parseWeekLabel(l)).slots.map((s) => `${s.topic}#${s.occurrence}`).join(" "));
assert.deepEqual(queued, [
  "theft#0 value-table#0 fail-reasons#0",
  "how-many-left#0 worth-after#0 pass-by-area#0",
  "colours#0 used-price-trend#0 pass-by-model#0",
  "registrations#0 worth-after#1 fail-reasons#1",
  "theft#1 value-table#1 pass-by-area#1",
  "how-many-left#1 worth-after#2 pass-by-model#1",
  "wrong-turn#0 used-price-trend#1 fail-reasons#2",
  "theft#2 worth-after#3 pass-by-area#2",
  "how-many-left#2 value-table#2 pass-by-model#2",
]);
assert.equal(planWeek(parseWeekLabel("2027-W01")).slots[0].topic, "tool-demo", "the new rotations open with the phone demo");

// The price index can be a long way behind, so the clip dates itself
// everywhere and never describes the market as it is now.
const trend = pickUsedPriceTrend(0, 0, false);
const asOfYear = trend.sourceDate.slice(-4);
for (const text of [trend.title, trend.caption, trend.props.hook.map((h) => (typeof h === "string" ? h : h.em)).join(""), trend.props.outro]) {
  assert.ok(text.includes(asOfYear), `used-price-trend: undated: ${text}`);
  assert.ok(!/drifting|where they are now|still |has been/i.test(text), `used-price-trend: reads as current: ${text}`);
}

// Rows of bars must have room. The town clip has the least, under its big number.
const town = pickPassByArea(2, 0, false).props;
assert.ok(town.spotlight, "occurrence 2 is a town");
assert.ok(barRowHeight(town.rows.length, SPOTLIGHT_BARS.top, SPOTLIGHT_BARS.reserve) >= MIN_ROW_HEIGHT, "town clip: rows would overlap");

// ISO week arithmetic
assert.equal(weekLabel(isoWeekOf(new Date("2026-11-01T12:00:00Z"))), "2026-W44");
assert.equal(weekLabel(isoWeekOf(new Date("2027-01-01T12:00:00Z"))), "2026-W53");
assert.equal(weekLabel(isoWeekOf(new Date("2026-12-28T12:00:00Z"))), "2026-W53");
assert.equal(planWeek(parseWeekLabel("2026-W46")).monday, "2026-11-09");
assert.equal(weekLabel(next(parseWeekLabel("2026-W53"))), "2027-W01");

// Batches: three weeks from the series start while a week has three clips (to 2026-W53), then one week at a time (seven clips a week from 2027-W01).
assert.ok(isBatchStart(parseWeekLabel("2026-W45")) && !isBatchStart(parseWeekLabel("2026-W46")) && !isBatchStart(parseWeekLabel("2026-W47")) && isBatchStart(parseWeekLabel("2026-W48")));
assert.deepEqual(batchWeeks(parseWeekLabel("2026-W52")).map(weekLabel), ["2026-W52", "2026-W53", "2027-W01"], "a batch begun before the daily calendar is still three weeks");
assert.deepEqual(batchWeeks(parseWeekLabel("2027-W01")).map(weekLabel), ["2027-W01"], "from 2027-W01 a batch is one week");
const batch = captionsFile(batchWeeks(parseWeekLabel("2026-W48")).map((w) => buildWeek(w, false)));
assert.deepEqual(batch.weeks, ["2026-W48", "2026-W49", "2026-W50"]);
assert.equal(batch.week, "2026-W48");
assert.equal(batch.clips.length, 9);
assert.equal(batch.clips[3].week, "2026-W49");
assert.ok(batch.clips.every((c) => c.file.startsWith(c.week) && c.utm.tiktok.includes(`utm_campaign=${c.week}`)));

// The turn of the year. 2026 has 53 ISO weeks, so the batches are
// W45–W47, W48–W50, W51–W53, then 2027-W01–W03.
assert.equal(weeksInYear(2026), 53);
assert.equal(weeksInYear(2027), 52);
assert.throws(() => parseWeekLabel("2027-W53"), /2027 has 52 ISO weeks/);
assert.equal(parseWeekLabel("2026-W53").week, 53);
assert.equal(isoWeekMonday(parseWeekLabel("2026-W53")).toISOString().slice(0, 10), "2026-12-28");
assert.equal(isoWeekMonday(parseWeekLabel("2027-W01")).toISOString().slice(0, 10), "2027-01-04");
assert.equal(weekDiff(parseWeekLabel("2026-W45"), parseWeekLabel("2027-W01")), 9);
const starts = ["2026-W45", "2026-W48", "2026-W51", "2027-W01", "2027-W02", "2027-W03", "2027-W04", "2027-W30"];
for (const l of starts) assert.ok(isBatchStart(parseWeekLabel(l)), `${l} opens a batch`);
for (const l of ["2026-W46", "2026-W47", "2026-W52", "2026-W53"]) assert.ok(!isBatchStart(parseWeekLabel(l)), `${l} does not`);
assert.deepEqual(batchWeeks(parseWeekLabel("2026-W51")).map(weekLabel), ["2026-W51", "2026-W52", "2026-W53"]);
// Which batch a Saturday render or a Sunday email is waiting for: the week that starts the next Monday.
const saturday = (iso: string) => weekLabel(upcomingWeek(new Date(`${iso}T22:00:00Z`)));
assert.equal(saturday("2026-11-21"), "2026-W48");
assert.equal(saturday("2026-12-12"), "2026-W51");
assert.equal(saturday("2026-12-19"), "2026-W52");
assert.equal(saturday("2026-12-26"), "2026-W53");
assert.equal(saturday("2027-01-02"), "2027-W01", "the Saturday inside 2026-W53 looks ahead into the new year");
assert.equal(saturday("2027-01-09"), "2027-W02", "from 2027-W01 every Saturday renders the week that follows");
assert.equal(saturday("2027-01-23"), "2027-W04");
// Release tags are social-<first week of the batch>, and the files carry their own week.
const boundary = captionsFile(batchWeeks(parseWeekLabel("2026-W51")).map((w) => buildWeek(w, false)));
assert.equal(`social-${boundary.week}`, "social-2026-W51");
assert.deepEqual(boundary.weeks, ["2026-W51", "2026-W52", "2026-W53"]);
const newYear = captionsFile(batchWeeks(parseWeekLabel("2027-W01")).map((w) => buildWeek(w, false)));
assert.equal(`social-${newYear.week}`, "social-2027-W01");
assert.equal(newYear.clips.length, 7, "a daily week has seven clips");
assert.equal(newYear.clips[0].file, "2027-W01-1-brand.mp4");
assert.equal(newYear.clips[0].date, "2027-01-04");
assert.deepEqual(newYear.clips.map((c) => c.day), ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
assert.deepEqual(newYear.clips.map((c) => c.date), ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"]);
assert.deepEqual(newYear.clips.map((c) => c.audience), ["brand", "mot", "sellers", "brand", "mot", "sellers", "brand"]);
assert.ok(/one clip a day/.test(newYear.schedule));
assert.equal(boundary.clips[6].date, "2026-12-28", "Monday of W53");
assert.equal(boundary.clips[8].date, "2027-01-01", "Friday of W53 is in the next calendar year");
// A batch that straddles the boundary: topics keep rotating, no week is skipped or doubled.
const straddle = captionsFile(batchWeeks(parseWeekLabel("2026-W52")).map((w) => buildWeek(w, false)));
assert.deepEqual(straddle.weeks, ["2026-W52", "2026-W53", "2027-W01"]);
assert.equal(straddle.clips.length, 3 + 3 + 7);
assert.equal(new Set(straddle.clips.map((c) => c.file)).size, 13);
// `npm run social:plan` across the boundary
const plan = execFileSync("npx", ["tsx", "src/cli/plan.ts", "--week", "2026-W51", "--weeks", "6"], { cwd: path.resolve(__dirname, ".."), encoding: "utf8" });
assert.deepEqual(plan.trim().split("\n").map((l) => l.split(" ")[0]), ["2026-W51", "2026-W52", "2026-W53", "2027-W01", "2027-W02", "2027-W03"]);

// --out: the workflow passes `social/out/current` from the repo root, through
// `npm --prefix social` (which runs in social/). It must land in <root>/social/out/current,
// where the next step reads it, not in social/social/out/current (the bug behind
// three failed Saturday renders, 6 to 20 Nov 2026).
assert.equal(path.resolve(outBase({ INIT_CWD: "/repo" } as NodeJS.ProcessEnv, "/repo/social"), "social/out/current"), "/repo/social/out/current");
assert.equal(path.resolve(outBase({} as NodeJS.ProcessEnv, "/repo/social"), "out/x"), "/repo/social/out/x", "no INIT_CWD (node run directly): the current directory");
assert.equal(path.resolve(outBase({ INIT_CWD: "/repo" } as NodeJS.ProcessEnv), "/abs/out"), "/abs/out", "an absolute --out is left alone");

// Determinism
const a = JSON.stringify(captionsFile(buildWeek(parseWeekLabel("2026-W45"))));
const b = JSON.stringify(captionsFile(buildWeek(parseWeekLabel("2026-W45"))));
assert.equal(buildWeek(parseWeekLabel("2026-W45")).plan.monday, "2026-11-02", "the series starts on Monday 2 November 2026");
assert.equal(a, b, "the same week must build the same captions");

// Rotation over 70 weeks (three to seven clips a week): no audience repeats a topic back to back, no
// repeated subject within a topic's list, and from 2027-W01 a clip every day that never looks like the day before.
const PLATE = /\b[A-Z]{2}\d{2}\s?[A-Z]{3}\b|\b[A-Z]\d{1,3}\s?[A-Z]{3}\b/;
const SAMPLE_PLATES = /\b(AB19 CDE|CD21 EFG|GH17 JKL|MN15 PQR|ST20 UVW|XY14 ZAB|C123 XYZ)\b/;
const PARTNERS = /carvertical|webuyanycar|wbac|bookmygarage|clickmechanic|warrantywise|fixter|awin|everflow/i;
const WEEKS = 70;
let w = parseWeekLabel("2026-W45");
const lastByAudience = new Map<string, string>();
const titlesByTopic = new Map<string, string[]>();
const labels: string[] = [];
const weekTopics: string[][] = [];
const weekLooks: string[][] = [];
const weekAudiences: string[][] = [];
let prevLook = "";
let seasonWeeks = 0;
for (let i = 0; i < WEEKS; i++) {
  const build = buildWeek(w, false);
  const label = weekLabel(w);
  labels.push(label);
  weekTopics.push(build.clips.map((c) => c.slot.topic));
  weekLooks.push(build.clips.map((c) => c.picked.composition));
  weekAudiences.push(build.clips.map((c) => c.slot.audience));
  assert.ok(build.clips.length === (weekDiff(w, parseWeekLabel("2027-W01")) > 0 ? 3 : 7), `${label}: ${build.clips.length} clips`);
  for (const c of build.clips) {
    const t = c.slot.topic;
    assert.notEqual(t, lastByAudience.get(c.slot.audience), `${label}: topic ${t} repeats the previous ${c.slot.audience} clip`);
    lastByAudience.set(c.slot.audience, t);
    const list = titlesByTopic.get(t) ?? [];
    list.push(c.picked.title);
    titlesByTopic.set(t, list);
    if (t === "season-due") seasonWeeks++;
    // Days in order, and no two days running with the same look (the daily weeks only: the old three-a-week had gaps between clips).
    if (build.clips.length === 7) {
      assert.notEqual(c.picked.composition, prevLook, `${c.id}: the same look as the day before`);
      prevLook = c.picked.composition;
    }
    const props = c.picked.props as { rows?: unknown[]; spotlight?: unknown };
    // Ranked-bar clips at the default position (numbered lists and tiles are taller than a row).
    if (["Theft", "Colours", "ValueTable", "PassByModel"].includes(c.picked.composition) && props.rows) {
      assert.ok(barRowHeight(props.rows.length, 700) >= MIN_ROW_HEIGHT, `${c.id}: ${props.rows.length} rows would overlap`);
    }
  }
  const captions = captionsFile(build);
  for (const c of captions.clips) {
    const text = `${c.title} ${c.headline} ${c.caption}`;
    assert.ok(!PLATE.test(text.replace(SAMPLE_PLATES, "")), `${c.file}: a registration-shaped token in the caption: ${text}`);
    assert.ok(!PARTNERS.test(text), `${c.file}: a partner is named in the caption`);
    assert.ok(c.caption.length <= 2200, `${c.file}: caption over TikTok's 2,200 characters`);
    const tags = c.caption.match(/#\w+/g) ?? [];
    assert.ok(tags.length >= 3 && tags.length <= 5, `${c.file}: ${tags.length} hashtags (Instagram allows 5)`);
    assert.ok(c.utm.tiktok.includes("utm_source=tiktok") && c.utm.tiktok.includes(`utm_campaign=${captions.week}`));
    assert.ok(c.headline.length <= 60, `${c.file}: headline too long for the top third: "${c.headline}"`);
  }
  w = next(w);
}

// The daily weeks (from 2027-W01).
const from = labels.indexOf("2027-W01");
const DAILY = Array.from({ length: WEEKS - from }, (_, i) => from + i);
const DAILY_AUDIENCES = ["brand", "mot", "sellers", "brand", "mot", "sellers", "brand"];
for (const i of DAILY) {
  assert.deepEqual(weekAudiences[i], DAILY_AUDIENCES, `${labels[i]}: audiences by day`);
  // A week never has more than three clips of one look, nor repeats a topic more than once.
  for (const l of new Set(weekLooks[i])) assert.ok(weekLooks[i].filter((x) => x === l).length <= 3, `${labels[i]}: more than three ${l} clips`);
  assert.ok(new Set(weekTopics[i]).size >= 6, `${labels[i]}: too many repeats of a topic in one week`);
}
// How far apart a topic's clips are, in weeks.
const weeksOf = (topic: string) => DAILY.filter((i) => weekTopics[i].includes(topic));
const apart = (topic: string, min: number) => {
  const at = weeksOf(topic);
  assert.ok(at.length >= 3, `${topic} comes up in the daily weeks`);
  at.slice(1).forEach((x, j) => assert.ok(x - at[j] >= min, `${topic} in ${labels[at[j]]} and ${labels[x]}: under ${min} weeks apart`));
};
apart("tool-demo", 3);
apart("wrong-turn", 3);
apart("big-number", 2);
// Used-price-trend (its data stops early in 2025) at most once in any sixteen weeks.
for (let i = from; i + 16 <= WEEKS; i++) {
  const n = weekTopics.slice(i, i + 16).flat().filter((t) => t === "used-price-trend").length;
  assert.ok(n <= 1, `used-price-trend ${n} times in the sixteen weeks from ${labels[i]}`);
}
// The guessing game fills about half of the MOT days; the new formats (phone demo, big number, game) never take over a week.
const motDays = DAILY.flatMap((i) => weekTopics[i].filter((_, d) => weekAudiences[i][d] === "mot"));
const share = motDays.filter((t) => t === "this-or-that").length / motDays.length;
assert.ok(share >= 0.35 && share <= 0.55, `this-or-that is ${Math.round(share * 100)}% of the MOT days`);
for (const i of DAILY) {
  const n = weekLooks[i].filter((l) => ["ToolDemo", "BigNumber", "ThisOrThat"].includes(l)).length;
  assert.ok(n <= 4, `${labels[i]}: ${n} new-format clips in one week`);
}
// The seasonal MOT clip: the first Monday of March and September, in the week's first MOT slot, nowhere else.
for (const i of DAILY) {
  const season = weekTopics[i].filter((t) => t === "season-due").length;
  assert.equal(season, isSeasonWeek(isoWeekMonday(parseWeekLabel(labels[i]))) ? 1 : 0, `${labels[i]}: season-due in the wrong weeks`);
}
assert.ok(labels.filter((_, i) => weekTopics[i].includes("season-due")).includes("2027-W09") && labels.filter((_, i) => weekTopics[i].includes("season-due")).includes("2027-W36"));
assert.ok(seasonWeeks >= 2, "March and September weeks should get the seasonal MOT clip");
for (const t of ["tool-demo", "big-number", "this-or-that"]) assert.ok((titlesByTopic.get(t)?.length ?? 0) >= 5, `${t} comes up too rarely in ${WEEKS} weeks`);

// Each topic walks its whole list of subjects before any repeats: the first
// `distinct` titles of a topic are all different.
for (const [topic, titles] of titlesByTopic) {
  if (topic === "season-due") continue; // the same clip in March and in September, by design
  const distinct = new Set(titles).size;
  const first = titles.slice(0, distinct);
  assert.equal(new Set(first).size, distinct, `${topic} repeats a subject before its list is exhausted: ${first.join(" / ")}`);
  const minDistinct = ["season-due", "wrong-turn", "used-price-trend", "tool-demo"].includes(topic) ? 1 : ["value-table", "colours"].includes(topic) ? 2 : 3;
  assert.ok(distinct >= minDistinct, `${topic} has only ${distinct} distinct clips in ${WEEKS} weeks`);
}

// A week in early March gets the seasonal clip
const march = buildWeek(parseWeekLabel("2027-W09"), false);
assert.equal(march.clips[1].slot.topic, "season-due", "the first MOT day of the week");
assert.ok(march.clips[1].picked.title.includes("March"));

console.log("calendar + pickers: ok (70 weeks checked)");
