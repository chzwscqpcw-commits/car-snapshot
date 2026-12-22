import { SAMPLE_CARS } from "@/components/home/sample-cars";
import type { Picked, ToolDemoProps } from "../props";
import { EYEBROW, nth } from "./shared";

/** The cars the demo can type in: the site's made-up example cars, none of them a real vehicle. */
export const TOOL_DEMO_CARS = SAMPLE_CARS.filter((c) => c.mot.length >= 3 && c.mileage.length === c.mot.length);

export function pickToolDemo(occurrence: number, _weekIndex: number, music: boolean): Picked<ToolDemoProps> {
  const car = nth(TOOL_DEMO_CARS, occurrence);
  const retests = car.mot.filter((m) => m === "retest").length;
  const history = `${car.mot.length} MOTs on record${retests ? `, ${retests} failed first time` : ", all first-time passes"}`;
  return {
    composition: "ToolDemo",
    title: "How the free check works",
    caption: `How the free check works: type a number plate, tap Check, and the car's MOT status and expiry, mileage and test history build up in seconds. No sign-up, no charge. This is an example car with made-up details, so try it on your own.`,
    tags: ["carcheck", "motcheck", "freecarcheck"],
    source: "Example car with invented details",
    sourceDate: "example",
    props: {
      hook: ["Any car's history, ", { em: "free" }, ", in seconds"],
      eyebrow: EYEBROW.brand,
      source: "Example car, invented details. Your own check is real data.",
      cta: "Free, no sign-up. Try it on your own car.",
      // The plate typed on the phone is the sample plate the closing card shows.
      plate: car.plate,
      music,
      car: {
        title: car.title,
        spec: car.spec,
        motUntil: car.motUntil,
        mot: car.mot,
        mileage: car.mileage,
        mileageNote: car.mileageNote,
      },
      steps: [
        "1. Type any plate",
        "2. Tap Check. No sign-up",
        "3. MOT status and expiry, at once",
        `4. Mileage and test history: ${history}`,
        "That's it. Free, every time.",
      ],
    },
  };
}
