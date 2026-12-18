/**
 * Builds src/data/model-price-calibration.json — a market-calibrated
 * "effective new price" per model family, from our own valuation telemetry.
 *
 * Usage (needs the Supabase URL + anon key — from the environment, else
 * .env.local; monthly in CI via .github/workflows/calibrate-valuations.yml):
 *   npx tsx scripts/calibrate-model-prices.ts               # last 120 days
 *   npx tsx scripts/calibrate-model-prices.ts --days=180
 *
 * WHY. The depreciation baseline is list-price × deflator × curve × retention,
 * and list price is the weak link. new-prices.json is scraped from Parkers,
 * which only prices cars on sale today, keeps one price per make+model, and
 * takes it from whichever review was touched last — so whole marques are
 * missing (no Mercedes or Jaguar rows in Oct 2026), discontinued models fall
 * to a make average (a third of all valuations), and older generations get
 * today's price (every Range Rover at £108,960).
 *
 * Every `valuation_result` event that found eBay comparables records what
 * that make/model/year actually sells for. Dividing that market median by
 * deflator × curve × retention gives the list price that WOULD have produced
 * it; the median of those across a family's years is its effective price
 * (the rule itself is in scripts/lib/calibration.ts).
 * Leave-one-out on Oct 2026 data: per-car error 38% -> 22%, share within
 * ±25% of market 36% -> 54%, covering families behind 71% of valuations.
 *
 * Not a feedback loop: the input is eBay's market median (already discounted
 * 4% to transaction in the valuation route), never our own estimate.
 *
 * The effective price is NOT a list price and must never be displayed as
 * "new from £X" — cars like the Citroen C1 hold their value in pounds, so
 * their effective price sits well above what they cost new. It only feeds
 * calculateDepreciationBaseline.
 *
 * Re-run after changing the depreciation curve, retention or deflator: the
 * effective price is defined relative to them.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { buildFamilies, MIN_AGES, MIN_LISTINGS, MIN_OBS, type Observation } from "./lib/calibration";
import { pullByDateWindows } from "./lib/date-windows";

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "src", "data", "model-price-calibration.json");

function readEnv(): Record<string, string> {
  // CI passes these as secrets; locally they live in .env.local. Both are the
  // public, read-only values the site already ships to every browser.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    };
  }
  const raw = fs.readFileSync(path.join(ROOT, ".env.local"), "utf8");
  return Object.fromEntries(
    raw
      .split("\n")
      .filter((l) => l.includes("=") && !l.startsWith("#"))
      .map((l) => {
        const i = l.indexOf("=");
        return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
      }),
  );
}

async function main(): Promise<void> {
  const daysArg = process.argv.find((a) => a.startsWith("--days="));
  const days = daysArg ? Number(daysArg.split("=")[1]) : 120;
  const now = Date.now();

  const env = readEnv();
  const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  // Read in date windows: see scripts/lib/date-windows.ts.
  const rows = await pullByDateWindows<{ metadata: unknown; created_at: string }>(
    ({ from, includeFrom, to, limit }) => {
      const q = sb
        .from("site_events")
        .select("metadata,created_at")
        .eq("event_type", "valuation_result")
        .not("metadata->>ebayMedian", "is", null)
        .lt("created_at", to)
        .order("created_at")
        .limit(limit);
      return includeFrom ? q.gte("created_at", from) : q.gt("created_at", from);
    },
    { fromMs: now - days * 86_400_000, toMs: now },
  );

  const events = rows.length;
  const { families: out, modelYears } = buildFamilies(rows.map((r) => r.metadata as Observation));

  const payload = {
    generatedAt: new Date().toISOString().slice(0, 10),
    windowDays: days,
    events,
    observations: modelYears,
    rule: `median per make/model/year, then per family, of ebayMedian / (deflator x curve x retention); >=${MIN_OBS} obs over >=${MIN_AGES} ages, >=${MIN_LISTINGS} listings each; applied only within minAge-2..maxAge+2`,
    families: out,
  };
  fs.writeFileSync(OUT, JSON.stringify(payload, null, 2) + "\n");
  console.log(
    `${events} events -> ${modelYears} make/model/years -> ${Object.keys(out).length} calibrated families -> ${path.relative(ROOT, OUT)}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
