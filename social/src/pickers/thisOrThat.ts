import motPassRates from "@/data/mot-pass-rates.json";
import motAreas from "@/data/mot-areas.json";
import { fmtInt, prettyName } from "../format";
import type { Picked, ThisOrThatProps, VersusOption } from "../props";
import { CTA, EYEBROW, nth, samplePlate } from "./shared";

const PASS = motPassRates as unknown as Record<string, [number, number]>;
const YEAR = (motAreas as { year: number }).year;
const SRC = "DVSA anonymised MOT results, class 4, first-time result";

/** A pair must be at least this far apart (percentage points) to be a surprise, not a coin toss. */
export const MIN_GAP = 7;
/** Both models need this many tests behind their rate. */
export const MIN_TESTS = 60_000;

/**
 * The pairs, each as [fails more, fails less] by the data's first-time pass
 * rate. Picked for a gap people would not guess: the same car under two
 * badges, a mainstream hatchback against its premium cousin, two rivals a
 * decade of motorway miles apart. The picker swaps sides on alternate
 * appearances, so the answer is not always the same letter. The test checks
 * every name exists in src/data/mot-pass-rates.json and every gap holds.
 */
export const THIS_OR_THAT_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["FORD|FIESTA", "VOLKSWAGEN|UP"],
  ["PEUGEOT|107", "TOYOTA|AYGO"],
  ["RENAULT|CLIO", "HONDA|JAZZ"],
  ["FIAT|PANDA", "SUZUKI|VITARA"],
  ["FORD|MONDEO", "BMW|5 SERIES"],
  ["VOLKSWAGEN|POLO", "AUDI|A1"],
  ["NISSAN|QASHQAI", "VOLKSWAGEN|TIGUAN"],
  ["VAUXHALL|CORSA", "PEUGEOT|208"],
  ["RENAULT|MEGANE", "SKODA|OCTAVIA"],
  ["LAND ROVER|DISCOVERY", "LAND ROVER|RANGE ROVER EVOQUE"],
  ["VAUXHALL|INSIGNIA", "SKODA|SUPERB"],
  ["NISSAN|MICRA", "HYUNDAI|I10"],
  ["FORD|FOCUS", "MERCEDES BENZ|A CLASS"],
  ["CITROEN|C4", "TOYOTA|AURIS"],
  ["VAUXHALL|ASTRA", "VOLKSWAGEN|GOLF"],
  ["FORD|S-MAX", "VOLVO|XC60"],
  ["NISSAN|NOTE", "RENAULT|CAPTUR"],
  ["NISSAN|JUKE", "TOYOTA|C-HR"],
  ["VAUXHALL|ZAFIRA", "TOYOTA|PRIUS"],
  ["BMW|1 SERIES", "BMW|2 SERIES"],
  ["CITROEN|BERLINGO", "VOLKSWAGEN|TRANSPORTER"],
  ["PEUGEOT|308", "SEAT|LEON"],
  ["VAUXHALL|MERIVA", "SKODA|FABIA"],
  ["VOLKSWAGEN|PASSAT", "AUDI|A6"],
  ["CITROEN|C3", "VAUXHALL|MOKKA"],
  ["HONDA|CIVIC", "AUDI|A3"],
  ["SEAT|IBIZA", "HYUNDAI|I20"],
];

function option(key: string): VersusOption {
  const row = PASS[key];
  if (!row) throw new Error(`this-or-that: ${key} is not in src/data/mot-pass-rates.json`);
  const [tests, pass] = row;
  return { name: prettyName(key), pass, fail: Math.round((100 - pass) * 10) / 10, tests };
}

export function pickThisOrThat(occurrence: number, weekIndex: number, music: boolean): Picked<ThisOrThatProps> {
  const pair = nth(THIS_OR_THAT_PAIRS, occurrence);
  // Alternate which side is the answer. The list is an odd length, so a pair
  // that comes round again has its sides the other way.
  const swap = occurrence % 2 === 1;
  const [worse, better] = pair.map(option);
  const [a, b] = swap ? [better, worse] : [worse, better];
  const failsMore: "a" | "b" = swap ? "b" : "a";
  const winner = failsMore === "a" ? a : b;
  const other = failsMore === "a" ? b : a;
  const gap = Math.round((winner.fail - other.fail) * 10) / 10;
  const minTests = Math.min(a.tests, b.tests);
  return {
    composition: "ThisOrThat",
    title: `Which fails its MOT more: ${a.name} or ${b.name}?`,
    caption: `Which fails its MOT more often: the ${a.name} or the ${b.name}? Have a guess in the comments, the answer is at the end of the clip. Based on ${YEAR} first-time MOT results, at least ${fmtInt(Math.floor(minTests / 1000) * 1000)} tests each. Your own car's pass rate and fail history are in the free check.`,
    tags: ["mot", "motfail", "thisorthat"],
    source: SRC,
    sourceDate: String(YEAR),
    props: {
      hook: ["Which fails its ", { em: "MOT" }, " more?"],
      eyebrow: EYEBROW.mot,
      source: `Source: ${SRC} · ${YEAR}`,
      cta: CTA.mot,
      plate: samplePlate(weekIndex),
      music,
      a,
      b,
      failsMore,
      intro: "Which fails first time more often?",
      outro: `${winner.name} fails first time ${gap} points more often. Your own car's record is in the free check.`,
    },
  };
}
