/**
 * One-off clips outside the calendar: one of each newer format, rendered
 * to a folder with a captions.json in the pipeline's style, for queueing by
 * hand. Nothing is posted.
 *   npm run bonus -- --out out/bonus-2026-12
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import type { Audience } from "../calendar";
import { fullCaption, headlineText, utmLink } from "../captions";
import { outBase } from "../outdir";
import { pickBigNumber } from "../pickers/bigNumber";
import { pickThisOrThat } from "../pickers/thisOrThat";
import { pickToolDemo } from "../pickers/toolDemo";
import type { AnyProps, Picked } from "../props";
import { timingFor } from "../timing";
import { withSiteAlias } from "../webpack";

const SOCIAL_DIR = path.resolve(__dirname, "..", "..");
const CAMPAIGN = "bonus-2026-12";
/** Sample-plate index for the closing card: the week of 28 December (2026-W53). */
const W = 8;

const CLIPS: Array<{ id: string; audience: Audience; day: string; date: string; topic: string; picked: Picked<AnyProps> }> = [
  { id: "bonus-1-tool-demo", audience: "brand", day: "Monday", date: "2026-12-28", topic: "tool-demo", picked: pickToolDemo(0, W, true) },
  { id: "bonus-2-big-number", audience: "brand", day: "Wednesday", date: "2026-12-30", topic: "big-number", picked: pickBigNumber(1, W, true) },
  { id: "bonus-3-this-or-that", audience: "mot", day: "Friday", date: "2027-01-01", topic: "this-or-that", picked: pickThisOrThat(3, W, true) },
];

async function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf("--out");
  const outDir = path.resolve(outBase(), i >= 0 ? args[i + 1] : path.join(SOCIAL_DIR, "out", CAMPAIGN));
  mkdirSync(outDir, { recursive: true });
  const music = existsSync(path.join(SOCIAL_DIR, "public", "audio", "music", "digital-clouds.mp3"));
  const captions = {
    week: CAMPAIGN,
    weeks: [] as string[],
    monday: "2026-12-28",
    schedule: "Bonus set for the week of 28 December: queue by hand in Buffer, one post to TikTok, Instagram and Facebook together. Days are suggestions.",
    clips: CLIPS.map((c) => ({
      week: CAMPAIGN,
      file: `${c.id}.mp4`,
      still: `${c.id}.png`,
      day: c.day,
      date: c.date,
      audience: c.audience,
      topic: c.topic,
      title: c.picked.title,
      headline: headlineText(c.picked.props.hook),
      caption: fullCaption(c.picked.caption, c.picked.tags, c.audience),
      source: c.picked.source,
      sourceDate: c.picked.sourceDate,
      utm: { tiktok: utmLink("tiktok", CAMPAIGN), instagram: utmLink("instagram", CAMPAIGN), facebook: utmLink("facebook", CAMPAIGN) },
    })),
  };
  writeFileSync(path.join(outDir, "captions.json"), JSON.stringify(captions, null, 2) + "\n");
  const serveUrl = await bundle({ entryPoint: path.join(SOCIAL_DIR, "src", "index.ts"), publicDir: path.join(SOCIAL_DIR, "public"), webpackOverride: withSiteAlias });
  for (const c of CLIPS) {
    const props = { ...(c.picked.props as unknown as Record<string, unknown>), music };
    const composition = await selectComposition({ serveUrl, id: c.picked.composition, inputProps: props });
    await renderStill({ composition, serveUrl, output: path.join(outDir, `${c.id}.png`), frame: timingFor(c.picked.composition).poster, inputProps: props, imageFormat: "png" });
    await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: path.join(outDir, `${c.id}.mp4`), inputProps: props, crf: 20, x264Preset: "medium", audioCodec: music ? "aac" : undefined, muted: !music });
    console.log(`  ${c.id}`);
  }
  console.log(`→ ${outDir}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
