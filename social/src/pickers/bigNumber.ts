import theftStats from "@/data/theft-stats.json";
import howManyLeft from "@/data/how-many-left.json";
import motAreas from "@/data/mot-areas.json";
import { registrationData } from "@/lib/stats-data/car-registrations";
import { fmtGbp, fmtInt } from "../format";
import type { BigNumberProps, Picked } from "../props";
import { CTA, EYEBROW, nth, samplePlate } from "./shared";
import { threeYearRetention } from "./sellers";

const THEFT_SOURCE = "DVLA FOI FOIR13058 ÷ DfT VEH0120 licensed vehicles";
const THEFT_YEAR = theftStats.year;
const MOT_SOURCE = "DVSA anonymised MOT results, class 4, first-time result";
const MOT = motAreas as unknown as { year: number; national: { tests: number; passes: number } };
const LEFT = howManyLeft as unknown as Record<string, [number, number]>;

interface Stat {
  hook: BigNumberProps["hook"];
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  label: string;
  explain: string;
  /** Caption body, templated from the same numbers. */
  caption: string;
  tags: string[];
  source: string;
  /** The line on the clip and the release notes' data date. */
  sourceDate: string;
  title: string;
  cta?: string;
}

function ratio(n: number): number {
  return Math.round(n * 10) / 10;
}

function left(key: string): [number, number] {
  const row = LEFT[key];
  if (!row) throw new Error(`big-number: ${key} is not in src/data/how-many-left.json`);
  return row;
}

/** Every stat, in the order the calendar walks them. Each is computed from the data when asked. */
const STATS: ReadonlyArray<{ id: string; build: () => Stat }> = [
  {
    id: "cars-stolen",
    build() {
      const thefts = theftStats.cars.byYear[String(THEFT_YEAR) as keyof typeof theftStats.cars.byYear];
      const oneIn = Math.round(theftStats.cars.licensed / thefts);
      return {
        title: `${fmtInt(thefts)} cars stolen in ${THEFT_YEAR}`,
        hook: ["Cars stolen in the UK in ", { em: String(THEFT_YEAR) }],
        value: thefts,
        label: `cars recorded stolen in ${THEFT_YEAR}`,
        explain: `About one for every ${fmtInt(oneIn)} cars on the road.`,
        caption: `${fmtInt(thefts)} cars were recorded as stolen in the UK in ${THEFT_YEAR}, about one for every ${fmtInt(oneIn)} cars on the road. Theft risk for any car is in the free check.`,
        tags: ["cartheft", "carsecurity"],
        source: THEFT_SOURCE,
        sourceDate: String(THEFT_YEAR),
      };
    },
  },
  {
    id: "most-stolen-multiple",
    build() {
      const top = theftStats.cars.topByRate[0];
      const avg = theftStats.cars.nationalPer1000;
      const times = top.per1000 / avg;
      return {
        title: `The most stolen car is stolen ${Math.round(times)} times as often as average`,
        hook: ["The most stolen car: ", { em: `${Math.round(times)}×` }, " the average"],
        value: times,
        suffix: "×",
        label: "as often as the average car",
        explain: `${top.name}: ${top.per1000.toFixed(1)} stolen per 1,000 on the road. UK average: ${avg}.`,
        caption: `Per 1,000 on the road, the ${top.name} is stolen ${top.per1000.toFixed(1)} times, against ${avg} for the average car in ${THEFT_YEAR}. That is ${Math.round(times)} times as often. Theft risk for any car is in the free check.`,
        tags: ["cartheft", "carsecurity"],
        source: THEFT_SOURCE,
        sourceDate: String(THEFT_YEAR),
      };
    },
  },
  {
    id: "vans-v-cars",
    build() {
      const vans = theftStats.vans.nationalPer1000;
      const cars = theftStats.cars.nationalPer1000;
      const times = ratio(vans / cars);
      return {
        title: "Vans are stolen about twice as often as cars",
        hook: ["Vans get stolen ", { em: `${times}×` }, " as often as cars"],
        value: times,
        decimals: 1,
        suffix: "×",
        label: "the theft rate of a van against a car",
        explain: `${vans} stolen per 1,000 vans on the road, against ${cars} for cars (${THEFT_YEAR}).`,
        caption: `A van is stolen ${times} times as often as a car: ${vans} per 1,000 on the road against ${cars} for cars in ${THEFT_YEAR}. Theft risk for any vehicle is in the free check.`,
        tags: ["vantheft", "cartheft"],
        source: THEFT_SOURCE,
        sourceDate: String(THEFT_YEAR),
      };
    },
  },
  {
    id: "metro-sorn",
    build() {
      const [licensed, sorn] = left("AUSTIN|METRO");
      const share = Math.round((sorn / (licensed + sorn)) * 100);
      return {
        title: `${share}% of surviving Austin Metros are off the road`,
        hook: [{ em: `${share}%` }, " of Austin Metros are off the road"],
        value: share,
        suffix: "%",
        label: "of the surviving Metros are on SORN",
        explain: `${fmtInt(licensed + sorn)} are left, only ${fmtInt(licensed)} licensed to drive.`,
        caption: `${share}% of the Austin Metros still on record are off the road on SORN: ${fmtInt(sorn)} of ${fmtInt(licensed + sorn)}. Only ${fmtInt(licensed)} are licensed. How many are left of any model is in the free check.`,
        tags: ["howmanyleft", "classiccars", "austinmetro"],
        source: "DfT VEH0120 / VEH0124 (DVLA licensing data)",
        sourceDate: "latest quarter",
      };
    },
  },
  {
    id: "mot-first-pass",
    build() {
      const pass = (MOT.national.passes / MOT.national.tests) * 100;
      const fail = Math.round(100 - pass);
      return {
        title: `${Math.round(pass)}% of cars pass the MOT first time`,
        hook: ["Cars that ", { em: "pass" }, " the MOT first time"],
        value: Math.round(pass),
        suffix: "%",
        label: "pass first time",
        explain: `The other ${fail}% fail at least one item. ${(MOT.national.tests / 1e6).toFixed(1)} million tests, ${MOT.year}.`,
        caption: `${Math.round(pass)}% of cars pass their MOT first time. The other ${fail}% fail at least one item. That is across ${(MOT.national.tests / 1e6).toFixed(1)} million tests in ${MOT.year}. Your car's own pass rate and history are in the free check.`,
        tags: ["mot", "motfail", "mottest"],
        source: MOT_SOURCE,
        sourceDate: String(MOT.year),
        cta: CTA.mot,
      };
    },
  },
  {
    id: "escort-sorn",
    build() {
      const [licensed, sorn] = left("FORD|ESCORT");
      return {
        title: `${fmtInt(sorn)} Ford Escorts are hidden away on SORN`,
        hook: [{ em: fmtInt(sorn) }, " Ford Escorts, off the road"],
        value: sorn,
        label: "Escorts kept off the road on SORN",
        explain: `Only ${fmtInt(licensed)} are licensed to drive.`,
        caption: `${fmtInt(sorn)} Ford Escorts are off the road on SORN, against ${fmtInt(licensed)} still licensed. How many of any model are left is in the free check.`,
        tags: ["howmanyleft", "classiccars", "fordescort"],
        source: "DfT VEH0120 / VEH0124 (DVLA licensing data)",
        sourceDate: "latest quarter",
      };
    },
  },
  {
    id: "mot-tests",
    build() {
      const millions = Math.round(MOT.national.tests / 1e5) / 10;
      return {
        title: `${millions} million MOT tests in ${MOT.year}`,
        hook: [{ em: `${millions} million` }, " MOT tests in a year"],
        value: millions,
        decimals: 1,
        suffix: "m",
        label: `MOT tests in ${MOT.year}`,
        explain: `Class 4 cars, first-time results. ${Math.round((MOT.national.passes / MOT.national.tests) * 100)}% passed first time.`,
        caption: `${millions} million MOT tests were done on cars in ${MOT.year}, and ${Math.round((MOT.national.passes / MOT.national.tests) * 100)}% passed first time. When yours is due, and what it failed on before, is in the free check.`,
        tags: ["mot", "mottest", "motdue"],
        source: MOT_SOURCE,
        sourceDate: String(MOT.year),
        cta: CTA.mot,
      };
    },
  },
  {
    id: "hybrid-v-electric",
    build() {
      const fuel = theftStats.cars.byFuel as Array<{ fuel: string; per1000: number }>;
      const hybrid = fuel.find((f) => f.fuel === "Hybrid");
      const ev = fuel.find((f) => f.fuel === "Electric");
      if (!hybrid || !ev) throw new Error("big-number: theft-stats.json has no Hybrid or Electric fuel row");
      const times = ratio(hybrid.per1000 / ev.per1000);
      return {
        title: `Hybrids are stolen ${times} times as often as electric cars`,
        hook: ["Hybrids get stolen ", { em: `${times}×` }, " as often as EVs"],
        value: times,
        decimals: 1,
        suffix: "×",
        label: "the theft rate of a hybrid against an electric car",
        explain: `${hybrid.per1000} against ${ev.per1000} stolen per 1,000 on the road (${THEFT_YEAR}).`,
        caption: `Per 1,000 on the road, hybrids were stolen ${hybrid.per1000} times in ${THEFT_YEAR} and electric cars ${ev.per1000}: ${times} times as often. Theft risk for any car is in the free check.`,
        tags: ["cartheft", "hybrid", "electriccars"],
        source: THEFT_SOURCE,
        sourceDate: String(THEFT_YEAR),
      };
    },
  },
  {
    id: "keeps-value",
    build() {
      const best = threeYearRetention()[0];
      return {
        title: `The ${best.name} keeps about ${Math.round(best.pct)}% of its price after three years`,
        hook: ["Best at ", { em: "holding its value" }],
        value: Math.round(best.pct),
        suffix: "%",
        label: `of its new price kept by a 3-year-old ${best.name}`,
        explain: `Model estimate, from ${fmtGbp(best.newPrice, 100)} new. Most cars keep far less.`,
        caption: `Our valuation model puts a three-year-old ${best.name} at about ${Math.round(best.pct)}% of its new price, the best of the cars we can value. A free valuation takes your plate and mileage.`,
        tags: ["carvaluation", "usedcars", "depreciation"],
        source: "Free Plate Check valuation model, calibrated on live used-car listings",
        sourceDate: "latest calibration",
        cta: CTA.sellers,
      };
    },
  },
  {
    id: "electric-share",
    build() {
      const years = registrationData.filter((r) => r.year >= 2015 && r.bev != null);
      const first = years[0];
      const last = years[years.length - 1];
      return {
        title: `Electric cars: ${last.bev}% of new registrations in ${last.year}`,
        hook: ["Electric cars: ", { em: `${last.bev}%` }, " of new sales"],
        value: last.bev as number,
        decimals: Number.isInteger(last.bev) ? 0 : 1,
        suffix: "%",
        label: `of new UK cars were battery-electric in ${last.year}`,
        explain: `Up from ${first.bev}% in ${first.year}.`,
        caption: `Battery-electric cars were ${last.bev}% of new UK car registrations in ${last.year}, up from ${first.bev}% in ${first.year}. Fuel type, tax and ULEZ status for any car are in the free check.`,
        tags: ["electriccars", "ev", "newcars"],
        source: "SMMT / DfT VEH0160 new car registrations",
        sourceDate: String(last.year),
      };
    },
  },
  {
    id: "worst-value",
    build() {
      const all = threeYearRetention();
      const worst = all[all.length - 1];
      return {
        title: `The ${worst.name} keeps about ${Math.round(worst.pct)}% of its price after three years`,
        hook: ["A three-year-old ", { em: worst.name }, " is worth…"],
        value: Math.round(worst.pct),
        suffix: "%",
        label: `of its new price, for a 3-year-old ${worst.name}`,
        explain: `Model estimate, from ${fmtGbp(worst.newPrice, 100)} new. The lowest of the cars we can value.`,
        caption: `Our valuation model puts a three-year-old ${worst.name} at about ${Math.round(worst.pct)}% of its new price, the lowest of the cars we can value. A free valuation takes your plate and mileage.`,
        tags: ["carvaluation", "usedcars", "depreciation"],
        source: "Free Plate Check valuation model, calibrated on live used-car listings",
        sourceDate: "latest calibration",
        cta: CTA.sellers,
      };
    },
  },
  {
    id: "morris-minor",
    build() {
      const [licensed, sorn] = left("MORRIS|MINOR");
      return {
        title: `${fmtInt(licensed + sorn)} Morris Minors are still on record`,
        hook: [{ em: fmtInt(licensed + sorn) }, " Morris Minors survive"],
        value: licensed + sorn,
        label: "Morris Minors still on record",
        explain: `${fmtInt(licensed)} licensed, ${fmtInt(sorn)} on SORN. Built from 1948.`,
        caption: `${fmtInt(licensed + sorn)} Morris Minors are still on record in the UK: ${fmtInt(licensed)} licensed and ${fmtInt(sorn)} on SORN. How many of any model are left is in the free check.`,
        tags: ["howmanyleft", "classiccars", "morrisminor"],
        source: "DfT VEH0120 / VEH0124 (DVLA licensing data)",
        sourceDate: "latest quarter",
      };
    },
  },
];

/** The ids the calendar walks, for the test. */
export const BIG_NUMBER_IDS: readonly string[] = STATS.map((s) => s.id);

export function buildBigNumber(id: string): Stat {
  const stat = STATS.find((s) => s.id === id);
  if (!stat) throw new Error(`big-number: no stat called ${id}`);
  return stat.build();
}

export function pickBigNumber(occurrence: number, weekIndex: number, music: boolean): Picked<BigNumberProps> {
  const id = nth(BIG_NUMBER_IDS, occurrence);
  const s = buildBigNumber(id);
  return {
    composition: "BigNumber",
    title: s.title,
    caption: s.caption,
    tags: s.tags,
    source: s.source,
    sourceDate: s.sourceDate,
    props: {
      hook: s.hook,
      eyebrow: EYEBROW.brand,
      source: `Source: ${s.source}${/^\d{4}$/.test(s.sourceDate) ? ` · ${s.sourceDate}` : ""}`,
      cta: s.cta ?? CTA.brand,
      plate: samplePlate(weekIndex),
      music,
      value: s.value,
      decimals: s.decimals ?? 0,
      prefix: s.prefix ?? "",
      suffix: s.suffix ?? "",
      label: s.label,
      explain: s.explain,
    },
  };
}
