/**
 * pullByDateWindows(): the calibration's read of site_events. It has to return
 * every row once, in order, and survive the statement timeout by narrowing.
 */
import { pullByDateWindows, type PageQuery } from "./lib/date-windows";

let failures = 0;
function check(label: string, ok: boolean): void {
  if (!ok) failures++;
  console.log(`  ${ok ? "✓" : "✗"} ${label}`);
}

const HOUR = 3_600_000;
const T0 = Date.parse("2026-01-01T00:00:00.000Z");
// Ten days of one row an hour.
const TABLE = Array.from({ length: 240 }, (_, i) => ({ created_at: new Date(T0 + i * HOUR).toISOString(), i }));

function read(q: PageQuery) {
  return TABLE.filter(
    (r) => (q.includeFrom ? r.created_at >= q.from : r.created_at > q.from) && r.created_at < q.to,
  ).slice(0, q.limit);
}

const range = { fromMs: T0, toMs: T0 + 240 * HOUR };
const inOrderOnce = (rows: { i: number }[]) => rows.length === 240 && rows.every((r, n) => r.i === n);
const timeout = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };

async function main(): Promise<void> {
  console.log("\nDate-window paging:");

  const paged = await pullByDateWindows(async (q) => ({ data: read(q), error: null }), { ...range, pageSize: 7 });
  check("every row once, across pages and windows", inOrderOnce(paged));

  const widths: number[] = [];
  const narrowed = await pullByDateWindows(
    async (q) => {
      const width = Date.parse(q.to) - Date.parse(q.from);
      if (width > 6 * HOUR) return timeout;
      widths.push(width);
      return { data: read(q), error: null };
    },
    { ...range, pageSize: 4 },
  );
  check("a timed-out window is narrowed until it reads", inOrderOnce(narrowed));
  check("no read was wider than the limit that worked", widths.every((w) => w <= 6 * HOUR));

  // A timeout on a later page must not leave the first page's rows in twice.
  let failedOnce = false;
  const midway = await pullByDateWindows(
    async (q) => {
      if (!q.includeFrom && !failedOnce) {
        failedOnce = true;
        return timeout;
      }
      return { data: read(q), error: null };
    },
    { ...range, pageSize: 5 },
  );
  check("a timeout part-way through a window adds no duplicates", failedOnce && inOrderOnce(midway));

  const rejects = async (p: Promise<unknown>) => p.then(() => false, () => true);
  check("gives up if even the narrowest window times out", await rejects(pullByDateWindows(async () => timeout, range)));
  check(
    "any other error stops the run at once",
    await rejects(pullByDateWindows(async () => ({ data: null, error: { code: "42501", message: "denied" } }), range)),
  );

  if (failures) {
    console.error(`\n${failures} failed`);
    process.exit(1);
  }
}

main();
