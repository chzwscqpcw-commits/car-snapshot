/**
 * Loudness of an audio or video file, read with ffmpeg's EBU R128 filter.
 * Used by audio.test.ts and by `npm run audio:stats` on rendered clips.
 */
import { spawnSync } from "node:child_process";

export interface Loudness {
  /** Integrated loudness, LUFS. */
  lufs: number;
  /** Loudness range, LU. */
  lra: number;
  /** True peak, dBTP. */
  truePeak: number;
  /** Highest sample, dBFS (the clipping check). */
  samplePeak: number;
  seconds: number;
}

export function ffmpegAvailable(): boolean {
  return spawnSync("ffmpeg", ["-version"]).status === 0;
}

export function measure(file: string): Loudness {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-vn", "-af", "ebur128=peak=true,astats=metadata=0:measure_perchannel=none", "-f", "null", "-"], { encoding: "utf8" });
  const out = `${r.stderr}`;
  const num = (re: RegExp) => {
    const m = [...out.matchAll(re)].pop();
    if (!m) throw new Error(`audio: no ${re} in ffmpeg output for ${file}`);
    return Number(m[1]);
  };
  const dur = /Duration: (\d+):(\d+):([\d.]+)/.exec(out);
  return {
    lufs: num(/^\s+I:\s+(-?[\d.]+) LUFS/gm),
    lra: num(/^\s+LRA:\s+(-?[\d.]+) LU/gm),
    truePeak: num(/^\s+Peak:\s+(-?[\d.]+) dBFS/gm),
    samplePeak: num(/Peak level dB:\s+(-?[\d.]+)/g),
    seconds: dur ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3]) : 0,
  };
}
