/**
 * The AI voice-over: every format except the 404 game, opt-in, and silent about it when it cannot run.
 *
 *   npm run social:render -- --week 2027-W01 --voice
 *
 * The voice is made only when `--voice` is passed AND the key is in the
 * environment (SOCIAL_VOICE_API_KEY). With no key, or on any error, the clip
 * is rendered with the music (and effects) only, and one line says why. The
 * key is read from the environment, never written to a file, a log or the
 * repository; in GitHub Actions it would be a repository secret.
 *
 * Provider: a text-to-speech service's speech endpoint (ENDPOINT below) with a stock voice (no cloned
 * voice). Its terms ask for telling listeners the voice is AI-generated: a
 * clip with a voice-over says so in its caption (see captions.ts), and
 * docs/social-pipeline.md has the terms and the platforms' labelling rules.
 * Lines are cached under .voice-cache/ by their text, so a re-render costs
 * nothing and sounds the same.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CompositionId } from "../props";
import type { AudioPlan } from "./tracks";

const SOCIAL_DIR = path.resolve(__dirname, "..", "..");
const KEY_VAR = "SOCIAL_VOICE_API_KEY";
/** "google" (default) or "openai". The OpenAI speech models are retired on 6 Jan 2027. */
const PROVIDER = process.env.SOCIAL_VOICE_PROVIDER === "openai" ? "openai" : "google";
// Endpoint overridable only so the wiring can be tested against a local stand-in.
const ENDPOINT =
  process.env.SOCIAL_VOICE_ENDPOINT ||
  (PROVIDER === "google" ? "https://texttospeech.googleapis.com/v1/text:synthesize" : "https://api.openai.com/v1/audio/speech");
const MODEL = process.env.SOCIAL_VOICE_MODEL || "gpt-4o-mini-tts";
/** A British female voice by default; `npm run social:voices` makes a sample of each to choose from. */
const VOICE = process.env.SOCIAL_VOICE_NAME || (PROVIDER === "google" ? "en-GB-Chirp3-HD-Aoede" : "coral");
/** Speaking rate for the Google voices (1 is natural; a little quicker sounds less robotic). */
const RATE = Number(process.env.SOCIAL_VOICE_RATE) || 1.08;
/** How the voice should sound, for models that take a style instruction. */
const STYLE =
  process.env.SOCIAL_VOICE_STYLE ||
  "Speak as a young British woman: conversational and vibrant, like chatting to a friend. A smooth, warm, velvety tone with a smile in the voice; lively but softly spoken and relaxed, never loud or salesy. Natural, unhurried pacing.";
/** Loudness of each spoken line before mixing (LUFS). Bump LEVEL_TAG with it, so cached lines are made again. */
const LUFS = -13;
const LEVEL_TAG = "v3";
/** Playback speeds tried in turn; the first that fits the clip is used. */
const TEMPOS = [1, 1.06, 1.12, 1.2];
const FPS = 30;

/** The narration file of each composition that has one. */
export const NARRATED: Partial<Record<CompositionId, string>> = {
  ToolDemo: "tool-demo.txt",
  BigNumber: "big-number.txt",
  WorthAfter: "chart-clip.txt",
  FailReasons: "chart-clip.txt",
  Theft: "chart-clip.txt",
  Colours: "chart-clip.txt",
  Registrations: "chart-intro.txt",
  ValueTable: "chart-clip.txt",
  UsedPriceTrend: "chart-intro.txt",
  PassByArea: "chart-clip.txt",
  PassByModel: "chart-clip.txt",
  SeasonDue: "chart-clip.txt",
  HowManyLeft: "how-many-left.txt",
  ThisOrThat: "this-or-that.txt",
};

export interface Line {
  from: number;
  text: string;
}

/** Parse a narration file: `frame | words`, `#` comments and blank lines ignored. */
export function parseNarration(src: string): Line[] {
  return src
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const m = /^(\d+)\s*\|\s*(.+)$/.exec(l);
      if (!m) throw new Error(`narration: not "frame | words": ${l}`);
      return { from: Number(m[1]), text: m[2] };
    });
}

export function loadNarration(id: CompositionId): Line[] | null {
  const file = NARRATED[id];
  return file ? parseNarration(readFileSync(path.join(SOCIAL_DIR, "narration", file), "utf8")) : null;
}

/** A figure as it is said: "13.8×" → "13.8 times", "33.1m" → "33.1 million", "72%" → "72 percent". */
export function spoken(p: { prefix?: string; value?: number; decimals?: number; suffix?: string }): string {
  const n = (p.decimals ?? 0) > 0 ? (p.value ?? 0).toFixed(p.decimals) : Math.round(p.value ?? 0).toLocaleString("en-GB");
  const suffix = (p.suffix ?? "").replace("×", " times").replace(/m$/, " million").replace("%", " percent");
  return `${p.prefix ?? ""}${n}${suffix}`.replace("£", "£").trim();
}

/** Initialisms said one letter at a time. Words people say as words (SORN, NCAP) are left alone. */
const SPELLED = /\b(MOT|DVLA|DVSA|VRM|BEV|EV|VES)\b/g;
export function spellOut(text: string): string {
  return text.replace(SPELLED, (m) => m.split("").join(" "));
}

/** A caption line as it is said: "72%" → "72 percent", "100k+" → "100k plus". */
function onScreen(v: unknown): string {
  return String(v ?? "")
    .replace(/£(\d{1,3}(?:,\d{3})+)/g, (_, n: string) => `${inWords(Number(n.replace(/,/g, "")))} pounds`)
    .replace(/\b\d{1,3}(?:,\d{3})+\b/g, (n) => inWords(Number(n.replace(/,/g, ""))))
    .replace(/(\d)%/g, "$1 percent")
    .replace(/(\d)k\+/g, "$1k plus")
    .replace(/(\d)m\b/g, "$1 million");
}

const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** A whole number as words, British style: 44600 → "forty-four thousand six hundred", 942999 → "nine hundred and forty-two thousand, nine hundred and ninety-nine". */
export function inWords(n: number): string {
  if (n < 20) return n === 0 ? "zero" : ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "");
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${inWords(n % 100)}` : ""}`;
  const unit = n < 1e6 ? 1e3 : 1e6;
  const name = n < 1e6 ? "thousand" : "million";
  const rest = n % unit;
  const head = `${inWords(Math.floor(n / unit))} ${name}`;
  if (!rest) return head;
  if (rest < 100) return `${head} and ${inWords(rest)}`;
  return `${head}${rest % 100 === 0 && n < 1e6 ? " " : ", "}${inWords(rest)}`;
}

/** This-or-that: who fails first time more often, and both rates as whole percents. */
function versus(props: Record<string, unknown>): Record<string, string> {
  const a = props.a as { name?: string; fail?: number } | undefined;
  const b = props.b as { name?: string; fail?: number } | undefined;
  if (!a || !b) return {};
  const aWins = props.failsMore === "a";
  const [w, l] = aWins ? [a, b] : [b, a];
  return { winner: String(w.name ?? ""), loser: String(l.name ?? ""), winnerFail: String(Math.round(w.fail ?? 0)), loserFail: String(Math.round(l.fail ?? 0)) };
}

/** The words of each line, with the clip's own text filled in. */
export function fillNarration(lines: Line[], props: Record<string, unknown>): Line[] {
  const vars: Record<string, string> = {
    number: spoken(props as never),
    label: String(props.label ?? ""),
    explain: String(props.explain ?? ""),
    hook: (Array.isArray(props.hook) ? props.hook : []).map((s: unknown) => (typeof s === "string" ? s : String((s as { em?: string }).em ?? ""))).join(""),
    name: String(props.name ?? ""),
    licensed: inWords(Math.round(Number(props.licensed ?? 0))),
    sorn: inWords(Math.round(Number(props.sorn ?? 0))),
    a: String((props.a as { name?: string } | undefined)?.name ?? ""),
    b: String((props.b as { name?: string } | undefined)?.name ?? ""),
    ...versus(props),
    intro: onScreen(props.intro),
    outro: onScreen(props.outro),
  };
  return lines.map((l) => ({
    from: l.from,
    text: spellOut(l.text
      .replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ""))
      .replace(/\([^)]*\)/g, "")
      .replace(/\s+/g, " ")
      .replace(/\s+([.,])/g, "$1")
      .trim(),
  }));
}

function probeSeconds(file: string): number {
  return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).trim());
}

async function speak(text: string, key: string): Promise<string> {
  const hash = createHash("sha1").update(`${LEVEL_TAG}|${PROVIDER}|${MODEL}|${VOICE}|${PROVIDER === "google" ? RATE : MODEL.startsWith("gpt-4o") ? STYLE : ""}|${text}`).digest("hex").slice(0, 16);
  const cache = path.join(SOCIAL_DIR, ".voice-cache");
  mkdirSync(cache, { recursive: true });
  const out = path.join(cache, `${hash}.mp3`);
  if (existsSync(out)) return out;
  const res =
    PROVIDER === "google"
      ? await fetch(ENDPOINT, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            input: { text },
            voice: { languageCode: "en-GB", name: VOICE },
            audioConfig: { audioEncoding: "MP3", speakingRate: RATE },
          }),
        })
      : await fetch(ENDPOINT, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
          body: JSON.stringify({ model: MODEL, voice: VOICE, input: text, response_format: "mp3", ...(MODEL.startsWith("gpt-4o") ? { instructions: STYLE } : {}) }),
        });
  // Never echo the response body or headers: say only the status.
  if (!res.ok) throw new Error(`the voice service answered ${res.status}`);
  const raw = out + ".raw";
  if (PROVIDER === "google") {
    const { audioContent } = (await res.json()) as { audioContent?: string };
    if (!audioContent) throw new Error("the voice service sent no audio");
    writeFileSync(raw, Buffer.from(audioContent, "base64"));
  } else {
    writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
  }
  // Level it above the music bed (about -13 LUFS, peaks under -1.5 dB).
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", raw, "-af", `loudnorm=I=${LUFS}:TP=-1.5:LRA=7`, "-ar", "44100", "-ac", "1", "-b:a", "96k", out]);
  return out;
}

/**
 * Make (or fetch from the cache) the voice for a clip and place it on the
 * clip's timeline. Returns null, with the reason, when the clip is rendered
 * without a voice.
 */
export async function makeVoice(
  id: CompositionId,
  clipId: string,
  props: Record<string, unknown>,
  totalFrames: number,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ voice: AudioPlan["voice"]; script: string } | { skip: string }> {
  const lines = loadNarration(id);
  if (!lines) return { skip: "no narration for this format" };
  const key = env[KEY_VAR];
  if (!key) return { skip: `${KEY_VAR} is not set` };
  try {
    const filled = fillNarration(lines, props);
    const dir = path.join(SOCIAL_DIR, "public", "audio", "voice");
    mkdirSync(dir, { recursive: true });
    const files: Array<{ file: string; seconds: number; from: number }> = [];
    for (const l of filled) {
      const file = await speak(l.text, key);
      files.push({ file, seconds: probeSeconds(file), from: l.from });
    }
    // Natural pace first; if the lines would not finish in time, speed them up
    // a little (pitch unchanged) rather than lose the voice.
    for (const tempo of TEMPOS) {
      const placed: NonNullable<AudioPlan["voice"]> = [];
      let free = 0;
      for (const [i, f] of files.entries()) {
        const frames = Math.ceil((f.seconds / tempo) * FPS);
        const from = Math.max(f.from, free);
        placed.push({ file: `audio/voice/${clipId}-${i + 1}.mp3`, from, frames });
        free = from + frames + 6;
      }
      // Must be done before the clip ends, or the voice is dropped rather than cut.
      if (free > totalFrames - 20) continue;
      for (const [i, f] of files.entries()) {
        const dest = path.join(dir, `${clipId}-${i + 1}.mp3`);
        if (tempo === 1) writeFileSync(dest, readFileSync(f.file));
        else execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", f.file, "-af", `atempo=${tempo}`, "-b:a", "96k", dest]);
      }
      return { voice: placed, script: filled.map((l) => l.text).join(" ") };
    }
    return { skip: "the lines run past the end of the clip, even sped up" };
  } catch (e) {
    return { skip: e instanceof Error ? e.message : "the voice step failed" };
  }
}
