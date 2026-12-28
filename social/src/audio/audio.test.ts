/**
 * Pins the sound:
 *   - the rotation is the same every time and never gives two clips in a row one track;
 *   - the nine queued weeks keep their track;
 *   - every track file exists and sits near -14 LUFS without clipping (needs ffmpeg);
 *   - every effect file exists and its cues stay inside the clip and in order;
 *   - narration files parse and only say what the clip shows.
 * Run: npm test (in social/).
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { nextWeek, parseWeekLabel, planWeek, ROTATION_CUTOVER } from "../calendar";
import { timingFor } from "../timing";
import { cuesFor, SFX_FRAMES, SFX_GAIN, type Beats } from "./cues";
import { ffmpegAvailable, measure } from "./loudness";
import { formatOf, LEGACY_TRACK, POOLS, TRACKS, tracksForWeek, type TrackId } from "./tracks";
import { fillNarration, inWords, loadNarration, NARRATED, parseNarration, spellOut, spoken } from "./voice";

const PUBLIC = path.resolve(__dirname, "..", "..", "public");

// ---- rotation
const first = parseWeekLabel("2027-W01");
assert.deepEqual(first, { ...ROTATION_CUTOVER });
const seq: TrackId[] = [];
for (let i = 0; i < 130; i++) seq.push(...tracksForWeek(nextWeek(first, i)));
assert.deepEqual(seq, Array.from({ length: 130 }, (_, i) => tracksForWeek(nextWeek(first, i))).flat(), "rotation changes between runs");
for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], `clips ${i - 1} and ${i} share "${seq[i]}"`);
assert.equal(LEGACY_TRACK, "digital-clouds");
assert.notEqual(seq[0], LEGACY_TRACK, "the first rotated clip repeats the last legacy one");
for (const l of ["2026-W45", "2026-W49", "2026-W53"]) assert.deepEqual(tracksForWeek(parseWeekLabel(l)), [LEGACY_TRACK, LEGACY_TRACK, LEGACY_TRACK], `${l}: queued week changed track`);
for (const t of new Set(seq)) assert.ok(t in TRACKS);
// Each format only gets its own tracks, and every track is used somewhere in a year.
for (let i = 0; i < 52; i++) {
  const w = nextWeek(first, i);
  planWeek(w).slots.forEach((s, k) => assert.ok(POOLS[formatOf(s.topic)].includes(tracksForWeek(w)[k]), `${s.topic} got a track outside its pool`));
}
for (const id of Object.keys(TRACKS)) assert.ok(seq.includes(id as TrackId), `${id} never plays`);
for (const [f, pool] of Object.entries(POOLS)) assert.ok(pool.length >= 2, `${f}: needs two tracks to avoid repeats`);

// ---- files
for (const t of Object.values(TRACKS)) assert.ok(existsSync(path.join(PUBLIC, t.file)), `${t.file} is missing`);
for (const s of Object.keys(SFX_GAIN)) assert.ok(existsSync(path.join(PUBLIC, "audio", "sfx", `${s}.wav`)), `${s}.wav is missing`);

// ---- loudness (about -14 LUFS integrated, nothing clipping)
if (ffmpegAvailable()) {
  for (const [id, t] of Object.entries(TRACKS)) {
    const m = measure(path.join(PUBLIC, t.file));
    assert.ok(m.lufs > -15 && m.lufs < -13, `${id}: ${m.lufs} LUFS is not about -14`);
    assert.ok(m.samplePeak < -0.5, `${id}: sample peak ${m.samplePeak} dBFS is too close to clipping`);
  }
  for (const s of Object.keys(SFX_GAIN)) {
    const m = measure(path.join(PUBLIC, "audio", "sfx", `${s}.wav`));
    assert.ok(m.samplePeak < -1, `${s}.wav peaks at ${m.samplePeak} dBFS`);
  }
} else console.warn("audio.test: ffmpeg not found, loudness checks skipped");

// ---- rendered clips (optional): SOCIAL_RENDERED_DIR=social/out/2027-W01 npm test
if (process.env.SOCIAL_RENDERED_DIR && ffmpegAvailable()) {
  const dir = path.resolve(process.env.SOCIAL_RENDERED_DIR);
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".mp4"))) {
    const m = measure(path.join(dir, f));
    assert.ok(m.lufs > -16.5 && m.lufs < -12.5, `${f}: ${m.lufs} LUFS is not about -14`);
    assert.ok(m.truePeak < -1 && m.samplePeak < -1, `${f}: peaks at ${m.truePeak} dBTP, too close to clipping`);
  }
}

// ---- cues
const beats: Beats = {
  clip: { data: 56, outro: 215, closing: 280, stagger: 12 },
  tot: { cardA: 30, cardB: 44, countdown: 96, seconds: 3, reveal: 192, closing: 300 },
  demo: { phoneIn: 6, type: 30, perChar: 4, tap: 84, car: 104, mot: 124, mileage: 150, history: 178, closing: 310 },
  big: { from: 18, to: 72, closing: 230 },
};
const loud = Object.entries(SFX_GAIN);
assert.ok(loud.every(([, g]) => g > 0 && g <= 0.35), "an effect is louder than a bed accent should be");
for (const [id, props] of [
  ["Theft", { rows: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], outro: "x" }],
  ["Registrations", { columns: [1, 2], outro: "x" }],
  ["ThisOrThat", {}],
  ["ToolDemo", { plate: "AB19 CDE" }],
  ["BigNumber", {}],
  ["WrongTurn", { lines: ["a", "b", "c"] }],
] as const) {
  const frames = timingFor(id).frames;
  const cues = cuesFor(id, props as never, beats, frames);
  assert.ok(cues.length >= 3, `${id}: too few cues`);
  assert.ok(cues.some((c) => c.sfx === "close"), `${id}: no closing sound`);
  cues.forEach((c, i) => {
    assert.ok(c.at >= 0 && c.at + SFX_FRAMES[c.sfx] <= frames, `${id}: a ${c.sfx} runs off the clip`);
    if (i) assert.ok(c.at >= cues[i - 1].at, `${id}: cues out of order`);
  });
  assert.ok(cues.filter((c) => c.sfx === "tick").length <= 10 + (id === "ToolDemo" ? 8 : 0), `${id}: too many ticks to stay light`);
}
assert.deepEqual(cuesFor("Theft", { rows: [1] }, beats, 600).map((c) => c.sfx), ["whoosh", "tick", "close"], "no outro, no hit");

// ---- narration
for (const [id, file] of Object.entries(NARRATED)) {
  const lines = loadNarration(id as never)!;
  assert.ok(lines.length >= 1, `${file}: too short`);
  const frames = timingFor(id as never).frames;
  lines.forEach((l, i) => {
    assert.ok(l.from >= 0 && l.from < frames - 60, `${file}: line ${i + 1} starts too late`);
    if (i) assert.ok(l.from > lines[i - 1].from, `${file}: lines out of order`);
    assert.ok(!/carvertical|webuyanycar|wbac|bookmygarage|clickmechanic|warrantywise|fixter|awin|everflow|rakuten|confused|£|!/i.test(l.text), `${file}: a partner, a price or hype in "${l.text}"`);
    assert.ok(!/\b[A-Z]{2}\d{2}\s?[A-Z]{3}\b/.test(l.text), `${file}: a registration-shaped token`);
  });
}
assert.deepEqual(parseNarration("# c\n\n12 | Hello there.\n"), [{ from: 12, text: "Hello there." }]);
assert.throws(() => parseNarration("no frame here"));
assert.equal(spoken({ prefix: "", value: 13.788, decimals: 1, suffix: "×" }), "13.8 times");
assert.equal(spoken({ value: 33.1, decimals: 1, suffix: "m" }), "33.1 million");
assert.equal(spoken({ value: 72, decimals: 0, suffix: "%" }), "72 percent");
assert.equal(spoken({ value: 53652, decimals: 0 }), "53,652");
assert.deepEqual(fillNarration(parseNarration("30 | {number} {label}.\n120 | {explain}"), { value: 72, suffix: "%", label: "pass first time", explain: "The other 28% fail (2024)." }).map((l) => l.text), ["72 percent pass first time.", "The other 28% fail."]);

assert.equal(spellOut("The MOT and DVLA say so; a BEV, not a SORN."), "The M O T and D V L A say so; a B E V, not a SORN.");
assert.equal(spellOut("Motorway"), "Motorway");
assert.deepEqual(fillNarration(parseNarration("1 | {number} {label}."), { value: 72, suffix: "%", label: "pass the MOT first time" }).map((l) => l.text), ["72 percent pass the M O T first time."]);

console.log("audio.test: ok");

// ---- big figures said as words
assert.equal(inWords(44600), "forty-four thousand six hundred");
assert.equal(inWords(942999), "nine hundred and forty-two thousand, nine hundred and ninety-nine");
assert.equal(inWords(21000), "twenty-one thousand");
