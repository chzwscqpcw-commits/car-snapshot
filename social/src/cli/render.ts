/**
 * Render a week's three clips, their stills and captions.json:
 *
 *   npm run social:render -- --week 2026-W45 [--out social/out/2026-W45] [--silent] [--no-sfx] [--voice] [--still-only]
 *
 * Runs from the repo root (the root script) or from social/ (npm run render).
 * A relative --out is relative to the directory npm was started in, either way
 * (see ../outdir.ts).
 * Deterministic: the same week gives the same three clips. Output:
 *   <out>/<week>-1-brand.mp4 (.png)   Monday
 *   <out>/<week>-2-sellers.mp4 (.png) Wednesday
 *   <out>/<week>-3-mot.mp4 (.png)     Friday
 *   <out>/captions.json
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { batchWeeks, parseWeekLabel, upcomingWeek } from "../calendar";
import { captionsFile } from "../captions";
import { outBase } from "../outdir";
import { applyAudio } from "../audio/plan";
import { TRACKS } from "../audio/tracks";
import { buildWeek } from "../plan";
import { timingFor } from "../timing";
import { withSiteAlias } from "../webpack";

const SOCIAL_DIR = path.resolve(__dirname, "..", "..");


async function main() {
  const args = process.argv.slice(2);
  const flag = (name: string): string | undefined => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const week = flag("week") ? parseWeekLabel(flag("week")!) : upcomingWeek();
  let music = !args.includes("--silent");
  const missing = Object.values(TRACKS).filter((t) => !existsSync(path.join(SOCIAL_DIR, "public", t.file)));
  if (music && missing.length) {
    console.warn(`No music file at ${missing.map((t) => t.file).join(", ")}; rendering silent.`);
    music = false;
  }
  // Sound: --silent turns everything off; --no-sfx only the effects; --voice asks for the AI voice-over (needs SOCIAL_VOICE_API_KEY).
  const audioOpts = { sfx: !args.includes("--no-sfx"), voice: args.includes("--voice") };
  const stillOnly = args.includes("--still-only");

  const nWeeks = Math.max(1, Number(flag("weeks") ?? 1));
  const weeks = batchWeeks(week, nWeeks);
  const builds = weeks.map((w) => buildWeek(w, music));
  for (const [i, b] of builds.entries()) await applyAudio(weeks[i], b, audioOpts, console.log);
  const first = builds[0].plan.label;
  const last = builds[builds.length - 1].plan.label;
  const outDir = path.resolve(outBase(), flag("out") ?? path.join(SOCIAL_DIR, "out", nWeeks > 1 ? `${first}-${last}` : first));
  mkdirSync(outDir, { recursive: true });

  const captions = captionsFile(builds);
  writeFileSync(path.join(outDir, "captions.json"), JSON.stringify(captions, null, 2) + "\n");
  console.log(`${nWeeks > 1 ? `Weeks ${first} to ${last}` : `Week ${first}`} (from Monday ${builds[0].plan.monday}), music ${music ? "on" : "off"}${music ? `, effects ${audioOpts.sfx ? "on" : "off"}, voice ${audioOpts.voice ? "requested" : "off"}` : ""}`);
  for (const build of builds) for (const c of build.clips) console.log(`  ${build.plan.label}  ${c.slot.day.padEnd(9)} ${c.slot.topic.padEnd(16)} ${c.picked.title}${c.picked.props.audio ? `  [${c.picked.props.audio.track}${c.picked.props.audio.voice ? " + voice" : ""}]` : ""}`);

  const started = Date.now();
  console.log("Bundling…");
  const serveUrl = await bundle({
    entryPoint: path.join(SOCIAL_DIR, "src", "index.ts"),
    publicDir: path.join(SOCIAL_DIR, "public"),
    webpackOverride: withSiteAlias,
  });

  for (const clip of builds.flatMap((b) => b.clips)) {
    const inputProps = clip.picked.props as unknown as Record<string, unknown>;
    const composition = await selectComposition({ serveUrl, id: clip.picked.composition, inputProps });
    const still = path.join(outDir, `${clip.id}.png`);
    // The poster: the hook and the whole data area on screen, before the outro.
    await renderStill({ composition, serveUrl, output: still, frame: timingFor(clip.picked.composition).poster, inputProps, imageFormat: "png" });
    console.log(`  still  ${path.relative(process.cwd(), still)}`);
    if (stillOnly) continue;
    const mp4 = path.join(outDir, `${clip.id}.mp4`);
    let lastPct = -1;
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      outputLocation: mp4,
      inputProps,
      // Social platforms re-encode anyway; a clean, moderate bitrate is enough.
      crf: 20,
      x264Preset: "medium",
      audioCodec: music ? "aac" : undefined,
      muted: !music,
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 10) * 10;
        if (pct !== lastPct) {
          lastPct = pct;
          process.stdout.write(`\r  video  ${clip.id}.mp4 ${pct}%`);
        }
      },
    });
    process.stdout.write("\n");
  }
  console.log(`Done in ${((Date.now() - started) / 1000).toFixed(0)}s → ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
