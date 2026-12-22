/**
 * Send a batch's clips to Buffer (optional; the founder can still queue by hand):
 *
 *   npm run buffer -- --week 2027-W01 --dry-run          print what would be sent, call nothing
 *   npm run buffer -- --week 2027-W01 --drafts           save drafts (nothing publishes)
 *   npm run buffer -- --week 2027-W01                    schedule each clip at its 18:00 London slot
 *   npm run buffer -- --week 2027-W01 --queue            add to Buffer's queue instead of a fixed time
 *
 * Other flags: --from <YYYY-MM-DD|today> (only clips dated then or later:
 * for a batch that is already part-posted), --first N (only the first N clips, for a one-post test),
 * --services tiktok,instagram,facebook, --notify (reminders instead of automatic
 * publishing), --dir <folder with captions.json> (default: fetched from the
 * release), --repo owner/name, --record <file> (write the buffer.json the
 * Sunday email reads), --soft (always exit 0: the workflow's setting),
 * --list-channels (services and states only, no names or ids).
 *
 * The key is BUFFER_API_KEY (a GitHub Actions secret in the workflow; an
 * environment variable locally). It is never printed. Unset = a quiet skip.
 * Details and the unconfirmed parts: docs/social-pipeline.md.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CaptionsFile } from "../captions";
import { parseWeekLabel, weekLabel } from "../calendar";
import { outBase } from "../outdir";
import {
  BufferClient,
  BufferError,
  SERVICES,
  makeRecord,
  parseMode,
  planPosts,
  releaseAssetUrl,
  runSend,
  textProblem,
  type BufferRecord,
  type Service,
} from "../buffer";

const DEFAULT_REPO = "chzwscqpcw-commits/car-snapshot";

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const flag = (name: string): string | undefined => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const has = (name: string) => args.includes(`--${name}`);
  const soft = has("soft");
  const week = weekLabel(parseWeekLabel(flag("week") ?? ""));
  const tag = `social-${week}`;
  const repo = flag("repo") ?? process.env.GITHUB_REPOSITORY ?? DEFAULT_REPO;
  const mode = parseMode(has("drafts"), has("queue"));
  const recordPath = flag("record") ? path.resolve(outBase(), flag("record")!) : null;
  const write = (rec: BufferRecord) => {
    if (recordPath) writeFileSync(recordPath, JSON.stringify(rec, null, 2) + "\n");
  };
  const now = new Date();
  const key = process.env.BUFFER_API_KEY?.trim();

  // Off, or no key: say so once and stop. The workflow still publishes the release.
  if (flag("mode") === "off" || process.env.BUFFER_MODE === "off") {
    write(makeRecord(week, "off", "skipped", [], now, "sending to Buffer is switched off"));
    console.log("Buffer: switched off, nothing sent.");
    return 0;
  }
  if (!key && !has("dry-run") && !has("list-channels")) {
    write(makeRecord(week, mode, "skipped", [], now, "BUFFER_API_KEY is not set"));
    console.log("Buffer: BUFFER_API_KEY is not set, skipping (queue the clips by hand, docs/social-pipeline.md).");
    return 0;
  }

  if (has("list-channels")) {
    if (!key) throw new BufferError("BUFFER_API_KEY is not set");
    const client = new BufferClient(key);
    const org = await client.organizationId(process.env.BUFFER_ORGANIZATION_ID);
    for (const c of await client.channels(org)) console.log(`${c.service} (${c.type})${c.isLocked ? " locked" : ""}${c.isDisconnected ? " disconnected" : ""}`);
    return 0;
  }

  try {
    const captions = await loadCaptions(flag("dir"), repo, tag);
    const services = (flag("services")?.split(",").map((s) => s.trim()) ?? [...SERVICES]) as Service[];
    for (const s of services) if (!SERVICES.includes(s)) throw new Error(`Unknown service ${s} (expected ${SERVICES.join(", ")})`);
    const first = flag("first") ? Number(flag("first")) : undefined;
    const fromRaw = flag("from");
    const from = fromRaw === "today" ? now.toISOString().slice(0, 10) : fromRaw;
    if (from && !/^\d{4}-\d{2}-\d{2}$/.test(from)) throw new Error(`--from must be YYYY-MM-DD or today, not ${from}`);
    const posts = planPosts(captions, repo, tag, { services, first, from });
    if (posts.length === 0) throw new Error(from ? `no clips dated ${from} or later in ${tag}` : "captions.json has no clips");

    if (has("dry-run")) {
      console.log(`Dry run: ${posts.length} posts for ${week} (${mode}${has("notify") ? ", reminders" : ""}). Nothing is sent to Buffer.`);
      for (const p of posts) {
        const problem = textProblem(p);
        const slot = p.dueAt.toISOString().replace(":00.000Z", "Z");
        const past = p.dueAt.getTime() <= now.getTime() ? "  [slot has passed]" : "";
        console.log(`  ${p.service.padEnd(9)} ${slot}  ${p.file}${past}${problem ? `  [PROBLEM: ${problem}]` : ""}`);
        console.log(`            caption: ${JSON.stringify(p.text.slice(0, 60))}…`);
        console.log(`            video:   ${p.videoUrl}`);
      }
      return 0;
    }

    const client = new BufferClient(key!);
    const rec = await runSend(client, {
      week,
      posts,
      options: { mode, scheduling: has("notify") ? "notification" : "auto", now },
      orgId: process.env.BUFFER_ORGANIZATION_ID?.trim() || undefined,
      log: (l) => console.log(`Buffer: ${l}`),
    });
    write(rec);
    summarise(rec);
    return rec.status === "failed" && !soft ? 1 : 0;
  } catch (err) {
    // Reading captions or planning failed: a message with no request details in it.
    const reason = err instanceof Error ? err.message : "unknown error";
    write(makeRecord(week, mode, "failed", [], now, reason));
    console.log(`Buffer: could not start (${reason}).`);
    return soft ? 0 : 1;
  }
}

function summarise(rec: BufferRecord) {
  const c = rec.counts;
  const what = rec.mode === "drafts" ? "drafts" : rec.mode === "queue" ? "queued" : "scheduled";
  console.log(`Buffer: ${rec.status}. ${c.created} ${what}, ${c.exists} already there, ${c.failed} failed, ${c.skipped} skipped.${rec.reason ? ` ${rec.reason}` : ""}`);
  for (const r of rec.rows.filter((x) => x.outcome === "failed" || x.outcome === "skipped")) console.log(`  ${r.outcome}: ${r.service} ${r.file}${r.note ? ` (${r.note})` : ""}`);
  if (process.env.GITHUB_ACTIONS && rec.status === "failed") console.log(`::warning::Buffer step did not complete: ${rec.reason ?? "see log"}. The release is published; queue the clips by hand.`);
}

async function loadCaptions(dir: string | undefined, repo: string, tag: string): Promise<CaptionsFile> {
  if (dir) {
    const file = path.join(path.resolve(outBase(), dir), "captions.json");
    if (!existsSync(file)) throw new Error(`no captions.json in ${dir}`);
    return JSON.parse(readFileSync(file, "utf8")) as CaptionsFile;
  }
  const res = await fetch(releaseAssetUrl(repo, tag, "captions.json"), { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`captions.json on release ${tag} answered HTTP ${res.status}`);
  return (await res.json()) as CaptionsFile;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(`Buffer: ${err instanceof Error ? err.message : "failed"}`);
    process.exit(process.argv.includes("--soft") ? 0 : 1);
  },
);
