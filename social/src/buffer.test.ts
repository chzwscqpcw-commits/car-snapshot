/**
 * Pins the Buffer step (src/buffer.ts) with a fake fetch that answers in the
 * shapes Buffer's reference documents. Nothing here calls Buffer.
 *   - the slots are Mon/Wed/Fri 18:00 London across the clock change;
 *   - one post per clip per channel, caption byte for byte, in time order;
 *   - request bodies: scheduled, draft, queue, reminders, Instagram/Facebook metadata;
 *   - a re-run creates nothing twice; one failed post does not stop the rest;
 *   - the key never appears in an error, a row or the record, and no id does either;
 *   - a bad key or no connection becomes a record the email can read.
 * Run: npm test (in social/).
 */
import assert from "node:assert/strict";
import {
  BufferClient,
  buildCreateInput,
  londonSlotUtc,
  planPosts,
  releaseAssetUrl,
  runSend,
  schedulingTypeFor,
  textProblem,
  type Channel,
  type SendOptions,
} from "./buffer";
import type { CaptionsFile } from "./captions";
import { batchWeeks, parseWeekLabel, weekLabel } from "./calendar";
import { buildWeek } from "./plan";
import { captionsFile } from "./captions";

const KEY = "test-key-0123456789abcdef";

// ── Slots ────────────────────────────────────────────────────────────────────
assert.equal(londonSlotUtc("2027-01-04").toISOString(), "2027-01-04T18:00:00.000Z", "winter: 18:00 London is 18:00Z");
assert.equal(londonSlotUtc("2027-03-26").toISOString(), "2027-03-26T18:00:00.000Z", "Friday before the change");
assert.equal(londonSlotUtc("2027-03-29").toISOString(), "2027-03-29T17:00:00.000Z", "summer: 18:00 London is 17:00Z");
assert.equal(londonSlotUtc("2026-10-23").toISOString(), "2026-10-23T17:00:00.000Z", "Friday before clocks go back (25 Oct)");
assert.equal(londonSlotUtc("2026-10-26").toISOString(), "2026-10-26T18:00:00.000Z", "Monday after");

// ── Plan, from a real rendered-batch captions file ───────────────────────────
const weeks = batchWeeks(parseWeekLabel("2027-W01"));
const captions: CaptionsFile = captionsFile(weeks.map((w) => buildWeek(w, false)));
const repo = "owner/name";
const tag = `social-${weekLabel(weeks[0])}`;
const plan = planPosts(captions, repo, tag);
assert.equal(captions.clips.length, 7, "a daily week is seven clips");
assert.equal(plan.length, 21, "seven clips x three channels (under Buffer's ten queued posts a channel)");
assert.deepEqual([...new Set(plan.map((p) => p.service))], ["tiktok", "instagram", "facebook"]);
assert.deepEqual(
  plan.map((p) => p.dueAt.getTime()),
  [...plan.map((p) => p.dueAt.getTime())].sort((a, b) => a - b),
  "in time order",
);
for (const p of plan) {
  const clip = captions.clips.find((c) => c.file === p.file)!;
  assert.equal(p.text, clip.caption, "caption exactly as in captions.json");
  assert.equal(p.videoUrl, `https://github.com/owner/name/releases/download/${tag}/${p.file}`);
  assert.equal(textProblem(p), null, `${p.file} fits every network's limit`);
}
assert.deepEqual([...new Set(plan.map((p) => p.dueAt.getUTCDay()))].sort(), [0, 1, 2, 3, 4, 5, 6], "a clip every day");
assert.equal(planPosts(captions, repo, tag, { first: 1, services: ["tiktok"] }).length, 1);
const late = planPosts(captions, repo, tag, { from: captions.clips[3].date });
assert.equal(late.length, 3 * (captions.clips.length - 3), "--from drops the earlier clips, all channels of the rest stay");
assert.ok(late.every((p) => p.dueAt >= londonSlotUtc(captions.clips[3].date)));
assert.equal(planPosts(captions, repo, tag, { from: "2099-01-01" }).length, 0);
assert.equal(releaseAssetUrl("a/b", "social-2027-W01", "x y.mp4"), "https://github.com/a/b/releases/download/social-2027-W01/x%20y.mp4");

// ── Request shapes ───────────────────────────────────────────────────────────
const ig: Channel = { id: "ch-ig", service: "instagram", type: "business", isLocked: false, isDisconnected: false };
const now = new Date("2026-12-22T10:00:00Z");
const base: SendOptions = { mode: "schedule", scheduling: "auto", now };
const p0 = plan.find((p) => p.service === "instagram")!;
const sched = buildCreateInput(p0, ig, "asset1", base).input;
assert.deepEqual(sched, {
  channelId: "ch-ig",
  text: p0.text,
  schedulingType: "automatic",
  assets: [{ video: { id: "asset1" } }],
  metadata: { instagram: { type: "reel", shouldShareToFeed: true } },
  mode: "customScheduled",
  dueAt: p0.dueAt.toISOString(),
});
const draft = buildCreateInput(p0, ig, "asset1", { ...base, mode: "drafts" }).input;
assert.equal(draft.saveToDraft, true);
assert.equal(draft.mode, "customScheduled");
const queued = buildCreateInput(p0, ig, "asset1", { ...base, mode: "queue" }).input;
assert.equal(queued.mode, "addToQueue");
assert.equal("dueAt" in queued, false);
const old = buildCreateInput({ ...p0, dueAt: new Date("2026-01-01T18:00:00Z") }, ig, "a", { ...base, mode: "drafts" });
assert.equal(old.undated, true, "a draft whose slot has gone has no date");
assert.equal(old.input.mode, "addToQueue");
const fb = buildCreateInput(plan.find((p) => p.service === "facebook")!, { ...ig, id: "ch-fb", service: "facebook" }, "a", base).input;
assert.deepEqual(fb.metadata, { facebook: { type: "reel" } });
const tt = buildCreateInput(plan.find((p) => p.service === "tiktok")!, { ...ig, id: "ch-tt", service: "tiktok" }, "a", base).input;
assert.equal("metadata" in tt, false, "TikTok needs no metadata");
assert.equal(schedulingTypeFor({ service: "instagram", type: "profile" }, "auto"), "notification", "an Instagram personal profile can only be reminded");
assert.equal(schedulingTypeFor({ service: "facebook", type: "group" }, "auto"), "notification");
assert.equal(schedulingTypeFor({ service: "tiktok", type: "account" }, "auto"), "automatic");
assert.equal(schedulingTypeFor({ service: "tiktok", type: "account" }, "notification"), "notification");
assert.notEqual(textProblem({ ...p0, text: "x".repeat(2201) }), null);
assert.equal(textProblem({ ...p0, text: "x".repeat(1200) + "\n".repeat(1100) }) !== null, true, "Instagram counts a line break as 2");

// ── A fake Buffer ────────────────────────────────────────────────────────────
interface Calls {
  creates: Array<{ mode?: string; saveToDraft?: boolean }>;
  uploads: string[];
  headersSeen: string[];
}
function fake(opts: { existing?: Array<{ text: string; channelId: string }>; status?: number; createMessage?: (n: number) => string | null; uploadUrlStatus?: number; echoKey?: boolean } = {}) {
  const calls: Calls = { creates: [], uploads: [], headersSeen: [] };
  let n = 0;
  const channels = [
    { id: "ch-tt", service: "tiktok", type: "account", isLocked: false, isDisconnected: false },
    { id: "ch-ig", service: "instagram", type: "business", isLocked: false, isDisconnected: false },
    { id: "ch-fb", service: "facebook", type: "page", isLocked: false, isDisconnected: false },
  ];
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
  const f = (async (url: string, init?: RequestInit) => {
    calls.headersSeen.push(JSON.stringify(init?.headers ?? {}));
    if (url.startsWith("https://uploads.buffer.com/uploads/url")) {
      const body = JSON.parse(String(init?.body));
      calls.uploads.push(`url:${body.metadata.filename}`);
      if (opts.uploadUrlStatus && opts.uploadUrlStatus !== 200) return new Response("no", { status: opts.uploadUrlStatus });
      return json({ id: `asset-${calls.uploads.length}`, status: "ready" });
    }
    if (url === "https://uploads.buffer.com/uploads") {
      calls.uploads.push("bytes");
      return json({ id: `asset-${calls.uploads.length}`, status: "ready" }, 201);
    }
    if (url.startsWith("https://github.com/")) return new Response(new Uint8Array([1, 2, 3]));
    if (url !== "https://api.buffer.com") throw new Error(`unexpected ${url}`);
    if (opts.status) return new Response("x", { status: opts.status });
    const { query, variables } = JSON.parse(String(init?.body));
    if (query.includes("organizations")) return json({ data: { account: { organizations: [{ id: "org-1" }] } } });
    if (query.includes("channels(")) return json({ data: { channels } });
    if (query.includes("posts(")) return json({ data: { posts: { edges: (opts.existing ?? []).map((node) => ({ node })), pageInfo: { hasNextPage: false, endCursor: null } } } });
    if (query.includes("createPost")) {
      n++;
      calls.creates.push(variables.input);
      const message = opts.createMessage?.(n) ?? null;
      if (message) return json({ data: { createPost: { message: opts.echoKey ? `${message} ${KEY}` : message } } });
      return json({ data: { createPost: { post: { id: `post-${n}`, status: "scheduled", dueAt: variables.input.dueAt ?? null } } } });
    }
    throw new Error("unexpected query");
  }) as unknown as typeof fetch;
  return { client: new BufferClient(KEY, { fetch: f, sleep: async () => {} }), calls };
}
const run = (client: BufferClient, o: Partial<SendOptions> = {}, posts = plan) => runSend(client, { week: "2027-W01", posts, options: { ...base, ...o }, log: () => {} });
const noSecrets = (v: unknown) => {
  const s = JSON.stringify(v);
  assert.ok(!s.includes(KEY), "the key is not in the output");
  assert.ok(!/ch-(tt|ig|fb)|org-1|asset-\d|post-\d/.test(s), "no channel, organization, asset or post id in the output");
};

(async () => {
  const future = new Date("2026-12-22T10:00:00Z");

  // Drafts: one upload per clip, one post per clip per channel, all in draft.
  {
    const { client, calls } = fake();
    const rec = await run(client, { mode: "drafts", now: future });
    assert.equal(rec.status, "sent");
    assert.deepEqual(rec.counts, { created: 21, exists: 0, failed: 0, skipped: 0 });
    assert.equal(calls.creates.length, 21);
    assert.equal(calls.uploads.length, 7, "each clip is uploaded once and attached to its three posts");
    assert.ok(calls.creates.every((c) => c.saveToDraft === true));
    assert.ok(calls.headersSeen.every((h) => !h.includes("[key]")));
    noSecrets(rec);
  }

  // A re-run creates nothing twice.
  {
    const existing = plan.map((p) => ({ text: p.text, channelId: p.service === "tiktok" ? "ch-tt" : p.service === "instagram" ? "ch-ig" : "ch-fb" }));
    const { client, calls } = fake({ existing });
    const rec = await run(client, { mode: "drafts" });
    assert.deepEqual(rec.counts, { created: 0, exists: 21, failed: 0, skipped: 0 });
    assert.equal(calls.creates.length + calls.uploads.length, 0, "no upload and no post");
    // Half there: only the rest is made.
    const half = fake({ existing: existing.slice(0, 13) });
    const rec2 = await run(half.client, { mode: "drafts" });
    assert.equal(rec2.counts.exists, 13);
    assert.equal(rec2.counts.created, 8);
  }

  // One post failing does not stop the others; Buffer's reason is kept, the key is not.
  {
    const { client, calls } = fake({ createMessage: (n) => (n === 2 || n === 3 ? "Instagram personal profile channels require notification scheduling." : null), echoKey: true });
    const rec = await run(client, { mode: "drafts" });
    assert.equal(rec.status, "sent");
    assert.equal(rec.counts.failed, 1);
    assert.equal(rec.counts.created, 20);
    assert.equal(calls.creates.length, 22, "the failed draft was tried again without a date, the rest went on");
    assert.match(rec.rows.find((r) => r.outcome === "failed")!.note!, /notification scheduling/);
    noSecrets(rec);
  }

  // A draft that refuses a date is kept without one.
  {
    const { client, calls } = fake({ createMessage: (n) => (n === 1 ? "dueAt not allowed on a draft" : null) });
    const rec = await run(client, { mode: "drafts" }, plan.slice(0, 3));
    assert.equal(rec.counts.created, 3);
    assert.equal(calls.creates.length, 4);
    assert.equal(calls.creates[1].mode, "addToQueue");
  }

  // A slot that has passed is skipped when scheduling, never sent as a past time.
  {
    const { client, calls } = fake();
    const rec = await run(client, { mode: "schedule", now: new Date("2027-01-05T00:00:00Z") });
    assert.equal(rec.counts.skipped, 3, "Monday 4 Jan's three posts");
    assert.equal(rec.counts.created, 18);
    assert.ok(calls.creates.every((c) => c.mode === "customScheduled" && !c.saveToDraft));
  }

  // Buffer cannot fetch the URL: the bytes go instead.
  {
    const { client, calls } = fake({ uploadUrlStatus: 422 });
    const rec = await run(client, { mode: "drafts" }, plan.slice(0, 3));
    assert.equal(rec.counts.created, 3);
    assert.deepEqual(calls.uploads, ["url:2027-W01-1-brand.mp4", "bytes"], "the URL was tried first, then the bytes");
  }

  // A refused key is one clear line in the record, nothing created, nothing leaked.
  {
    const { client, calls } = fake({ status: 401 });
    const rec = await run(client, { mode: "drafts" });
    assert.equal(rec.status, "failed");
    assert.match(rec.reason!, /refused the API key/);
    assert.equal(calls.creates.length, 0);
    noSecrets(rec);
  }

  // Every post failing is a failed run, with the first reason.
  {
    const { client } = fake({ createMessage: () => "Text is required" });
    const rec = await run(client, { mode: "drafts" }, plan.slice(0, 3));
    assert.equal(rec.status, "failed");
    assert.equal(rec.reason, "Text is required");
  }

  // GraphQL-level errors keep Buffer's code and message but not the key.
  {
    const f = (async () => new Response(JSON.stringify({ errors: [{ message: `Not authorized ${KEY}`, extensions: { code: "UNAUTHORIZED" } }] }), { status: 200 })) as unknown as typeof fetch;
    const rec = await run(new BufferClient(KEY, { fetch: f, sleep: async () => {} }), { mode: "drafts" });
    assert.equal(rec.status, "failed");
    assert.match(rec.reason!, /UNAUTHORIZED/);
    noSecrets(rec);
  }

  console.log("buffer: ok");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
