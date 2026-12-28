/**
 * Is the coming week the start of a batch, and which weeks are in it?
 * The Saturday workflow runs every week and uses this to decide whether to
 * render (in social/):
 *
 *   npm run batch                 → {"batch":true,"first":"2026-W48","weeks":["2026-W48","2026-W49","2026-W50"],"clips":9}
 *   npm run batch -- --week 2026-W49   the batch starting at that week, batch:true regardless
 *   npm run batch -- --week 2026-W53 --weeks 1   only that week
 */
import { batchWeeks, isBatchStart, parseWeekLabel, planWeek, upcomingWeek, weekLabel } from "../calendar";

const args = process.argv.slice(2);
const i = args.indexOf("--week");
const explicit = i >= 0 ? parseWeekLabel(args[i + 1]) : null;
const first = explicit ?? upcomingWeek();
// --weeks N: render just N weeks from --week (a re-render of one week, say), whatever the calendar's batch length.
const n = args.indexOf("--weeks") >= 0 ? Math.max(1, Number(args[args.indexOf("--weeks") + 1])) : undefined;
const list = batchWeeks(first, n);
const weeks = list.map(weekLabel);
const clips = list.reduce((sum, w) => sum + planWeek(w).slots.length, 0);
console.log(JSON.stringify({ batch: explicit ? true : isBatchStart(first), first: weekLabel(first), weeks, clips }));
