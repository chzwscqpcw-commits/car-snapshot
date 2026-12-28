/**
 * Loudness of rendered clips, one line each:
 *
 *   npm run audio:stats -- social/out/2027-W01/*.mp4
 */
import { measure } from "../audio/loudness";

for (const f of process.argv.slice(2)) {
  const m = measure(f);
  console.log(`${f.split("/").pop()}  ${m.seconds.toFixed(1)} s  ${m.lufs.toFixed(1)} LUFS  LRA ${m.lra.toFixed(1)}  true peak ${m.truePeak.toFixed(1)} dBTP  sample peak ${m.samplePeak.toFixed(1)} dBFS`);
}
