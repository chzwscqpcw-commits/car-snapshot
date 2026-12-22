/**
 * The rule that turns valuation telemetry into one "effective new price" per
 * model family. See scripts/calibrate-model-prices.ts for why it exists.
 *
 * TWO MEDIANS. Each make/model/year first gets the median of everything seen
 * for it in the window, then each family gets the median of those years. Until
 * Dec 2026 a year was represented by its latest observation alone, and one odd
 * eBay search could move a family by 30-50% between monthly runs.
 */
import {
  getDepreciationMultiplier,
  getListPriceDeflator,
  getMakeRetentionMultiplier,
} from "../../src/lib/valuation";
import { modelFamily } from "../../src/lib/model-family";

/** A family needs this many make/model/years… */
export const MIN_OBS = 4;
/** …spanning this many distinct ages, so one generation can't define it. */
export const MIN_AGES = 3;
/** Comparables per observation — fewer and the eBay median is one listing. */
export const MIN_LISTINGS = 3;

/** The fields of a `valuation_result` event the rule reads. */
export type Observation = {
  make?: string;
  model?: string;
  year?: number;
  age?: number;
  ebayMedian?: number;
  ebayListingCount?: number;
  internal?: boolean;
  modelFromVisitor?: boolean;
};

export type Family = { price: number; n: number; minAge: number; maxAge: number };

function median(xs: number[]): number {
  const a = [...xs].sort((x, y) => x - y);
  const n = a.length;
  return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
}

export function buildFamilies(observations: Observation[]): {
  families: Record<string, Family>;
  /** make/model/years with at least one usable observation. */
  modelYears: number;
} {
  const years = new Map<string, { fam: string | null; implied: number[]; ages: Set<number> }>();
  for (const o of observations) {
    if (o.internal || !o.make || !o.model || !o.year) continue;
    // During an MOT outage the visitor names the model themselves (see
    // MotOutageNotice). A wrong pick must not teach the calibration.
    if (o.modelFromVisitor) continue;
    if (!(o.ebayMedian! > 0) || (o.ebayListingCount ?? 0) < MIN_LISTINGS) continue;
    if (!(o.age! >= 1 && o.age! <= 25)) continue;
    // Worked out per observation: a window that crosses New Year holds the
    // same car at two ages.
    const perPound =
      getListPriceDeflator(o.age!) *
      getDepreciationMultiplier(o.age!) *
      getMakeRetentionMultiplier(o.make, o.model);
    if (!(perPound > 0)) continue;
    const key = `${o.make}|${o.model}|${o.year}`;
    const y = years.get(key) ?? { fam: modelFamily(o.make, o.model), implied: [], ages: new Set<number>() };
    y.implied.push(o.ebayMedian! / perPound);
    y.ages.add(o.age!);
    years.set(key, y);
  }

  const grouped = new Map<string, { implied: number[]; ages: Set<number> }>();
  for (const y of years.values()) {
    if (!y.fam) continue;
    const f = grouped.get(y.fam) ?? { implied: [], ages: new Set<number>() };
    f.implied.push(median(y.implied));
    for (const age of y.ages) f.ages.add(age);
    grouped.set(y.fam, f);
  }

  // minAge/maxAge bound where the price may be applied (± AGE_MARGIN at
  // runtime). A family is often one generation in the data: every Land Rover
  // Defender observed in Oct 2026 was a 2001-2016 classic, whose effective
  // price (£234k) would value a 3-year-old new-shape Defender at ~£90k.
  const families: Record<string, Family> = {};
  for (const [fam, f] of [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (f.implied.length < MIN_OBS || f.ages.size < MIN_AGES) continue;
    families[fam] = {
      price: Math.round(median(f.implied) / 50) * 50,
      n: f.implied.length,
      minAge: Math.min(...f.ages),
      maxAge: Math.max(...f.ages),
    };
  }
  return { families, modelYears: years.size };
}
