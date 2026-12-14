/**
 * buildFamilies(): the monthly calibration's rule. Invented figures only.
 */
import { buildFamilies, type Observation } from "./lib/calibration";

let failures = 0;
function check(label: string, ok: boolean): void {
  if (!ok) failures++;
  console.log(`  ${ok ? "✓" : "✗"} ${label}`);
}

const obs = (age: number, ebayMedian: number, extra: Partial<Observation> = {}): Observation => ({
  make: "FORD",
  model: "FOCUS",
  year: 2026 - age,
  age,
  ebayMedian,
  ebayListingCount: 5,
  ...extra,
});

/** Four model years, each seen three times at a steady market figure. */
const steady = [3, 4, 5, 6].flatMap((age) => [1, 2, 3].map(() => obs(age, 20_000 - age * 1_000)));
const price = (rows: Observation[]) => buildFamilies(rows).families["FORD|FOCUS"]?.price;

console.log("\nCalibration rule:");
const base = price(steady);
check("a family with enough model years gets a price", typeof base === "number" && base > 0);
check("one odd latest result for a year does not move it", price([...steady, obs(3, 90_000)]) === base);
check("odd latest results for every year do not move it", price([...steady, ...[3, 4, 5, 6].map((a) => obs(a, 90_000))]) === base);
check(
  "thin, internal and visitor-named results are ignored",
  price([
    ...steady,
    ...[obs(3, 90_000, { ebayListingCount: 2 }), obs(4, 90_000, { internal: true }), obs(5, 90_000, { modelFromVisitor: true })].flatMap(
      (o) => [o, o, o, o],
    ),
  ]) === base,
);
check("a thin latest result does not drop the year", price([...steady, obs(3, 1, { ebayListingCount: 1 })]) === base);
check("three model years are not enough", price(steady.filter((o) => o.age !== 6)) === undefined);
check("repeats do not count as extra model years", buildFamilies(steady).families["FORD|FOCUS"].n === 4);

// The same car seen either side of New Year is one model year at two ages.
const acrossNewYear = [...steady, obs(7, 13_000, { year: 2020 }), obs(6, 14_000, { year: 2020 })];
const crossed = buildFamilies(acrossNewYear).families["FORD|FOCUS"];
check("a car seen at two ages counts once, and both ages bound the family", crossed.n === 4 && crossed.maxAge === 7);

if (failures) {
  console.error(`\n${failures} failed`);
  process.exit(1);
}
