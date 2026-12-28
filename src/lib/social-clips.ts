/**
 * "The next clips": the latest `social-<first ISO week>` GitHub release (made
 * by .github/workflows/social-clips.yml on a Saturday night: a batch of one
 * week, seven clips, from 2027-W01; three weeks, nine clips, before), read through the public API with no
 * token, so a missing release, a rate limit or a network blip costs one line
 * of the email and never the email itself. The section goes out on its own
 * on the Sunday after a batch (/api/cron/social-clips, the founder's cue to
 * queue the batch in Buffer) and again inside the Friday audit.
 *
 * Also the "Social" traffic line: visitors who arrived with
 * utm_source=tiktok|instagram|facebook, and what those sessions went on to do.
 */

import type { BufferRecord } from "../../social/src/buffer";
import { batchWeeks, isBatchStart, upcomingWeek, weekLabel } from "../../social/src/calendar";

export const SOCIAL_REPO = "chzwscqpcw-commits/car-snapshot";
export const SOCIAL_SOURCES = ["tiktok", "instagram", "facebook"] as const;
export type SocialSource = (typeof SOCIAL_SOURCES)[number];

export interface SocialClip {
  /** The clip's ISO week, e.g. "2026-W46". */
  week: string;
  file: string;
  day: string;
  date: string;
  audience: string;
  topic: string;
  title: string;
  headline: string;
  caption: string;
  source: string;
  sourceDate: string;
  /** The poster PNG on the release, or null if the asset is missing. */
  still: string | null;
  /** The MP4 on the release, or null if the asset is missing. */
  download: string | null;
}

/**
 * What the Saturday job did with Buffer: the `buffer.json` the workflow's last
 * step attaches to the release (social/src/buffer.ts writes it: services,
 * files, times and outcomes, no ids). "none" = the release has no such file:
 * it predates the step, or the step never got as far as writing it.
 */
export type BufferStatus = { kind: "none" } | { kind: "record"; record: BufferRecord };

export interface SocialClipsData {
  /** The first week on the release. */
  week: string;
  /** Every week on the release, in order. */
  weeks: string[];
  monday: string;
  releaseUrl: string;
  publishedAt: string;
  schedule: string;
  clips: SocialClip[];
  /** Whether the batch was sent to Buffer. */
  buffer: BufferStatus;
}

export type SocialClipsResult = { ok: true; data: SocialClipsData } | { ok: false; note: string };

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
}
interface Release {
  tag_name: string;
  draft: boolean;
  html_url: string;
  published_at: string | null;
  created_at: string;
  assets: ReleaseAsset[];
}
interface CaptionsFile {
  week: string;
  /** Absent on a single-week file from before batches. */
  weeks?: string[];
  monday: string;
  schedule: string;
  clips: Array<Omit<SocialClip, "still" | "download" | "week"> & { still: string; week?: string }>;
}

export const SOCIAL_TAG = /^social-(\d{4}-W\d{2})$/;

type Fetch = typeof fetch;

/** The newest published `social-*` release, or null. */
export function latestSocialRelease(releases: Release[]): Release | null {
  const social = releases.filter((r) => !r.draft && SOCIAL_TAG.test(r.tag_name));
  social.sort((a, b) => (b.published_at ?? b.created_at).localeCompare(a.published_at ?? a.created_at));
  return social[0] ?? null;
}

/** Join a release's assets to its captions.json. */
export function clipsFromRelease(release: Release, captions: CaptionsFile, buffer: BufferStatus = { kind: "none" }): SocialClipsData {
  const byName = new Map(release.assets.map((a) => [a.name, a.browser_download_url]));
  return {
    week: captions.week,
    weeks: captions.weeks ?? [captions.week],
    monday: captions.monday,
    releaseUrl: release.html_url,
    publishedAt: (release.published_at ?? release.created_at).slice(0, 10),
    schedule: captions.schedule,
    buffer,
    clips: captions.clips.map((c) => ({
      week: c.week ?? captions.week,
      file: c.file,
      day: c.day,
      date: c.date,
      audience: c.audience,
      topic: c.topic,
      title: c.title,
      headline: c.headline,
      caption: c.caption,
      source: c.source,
      sourceDate: c.sourceDate,
      still: byName.get(c.still) ?? null,
      download: byName.get(c.file) ?? null,
    })),
  };
}

/**
 * Fetch the latest clips (or the release with this `tag`). Two requests, 8 s
 * each, no token. Any failure
 * returns `{ ok: false, note }` for the email to print as one line.
 */
export async function fetchSocialClips(fetchImpl: Fetch = fetch, repo = SOCIAL_REPO, tag?: string): Promise<SocialClipsResult> {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "freeplatecheck-weekly-audit" };
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/releases?per_page=20`, {
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { ok: false, note: `GitHub releases API answered ${res.status}` };
    const releases = (await res.json()) as Release[];
    // With a tag, only that batch's release will do: an older batch's release
    // is not the clips this Sunday was waiting for.
    const release = tag ? (releases.find((r) => !r.draft && r.tag_name === tag) ?? null) : latestSocialRelease(releases);
    if (!release) return { ok: false, note: tag ? `no ${tag} release published` : "no social-<week> release published yet" };
    const captionsAsset = release.assets.find((a) => a.name === "captions.json");
    if (!captionsAsset) return { ok: false, note: `${release.tag_name} has no captions.json` };
    const cap = await fetchImpl(captionsAsset.browser_download_url, { signal: AbortSignal.timeout(8000) });
    if (!cap.ok) return { ok: false, note: `captions.json on ${release.tag_name} answered ${cap.status}` };
    const captions = (await cap.json()) as CaptionsFile;
    return { ok: true, data: clipsFromRelease(release, captions, await fetchBufferStatus(fetchImpl, release)) };
  } catch (err) {
    return { ok: false, note: `clips unavailable (${err instanceof Error ? err.message : String(err)})` };
  }
}

/** The release's buffer.json, or "none": fail-soft like everything else here (a missing or unreadable file is one quiet line). */
export async function fetchBufferStatus(fetchImpl: Fetch, release: Release): Promise<BufferStatus> {
  const asset = release.assets.find((a) => a.name === "buffer.json");
  if (!asset) return { kind: "none" };
  try {
    const res = await fetchImpl(asset.browser_download_url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return { kind: "none" };
    const rec = (await res.json()) as BufferRecord;
    return rec && rec.version === 1 && rec.counts && Array.isArray(rec.rows) ? { kind: "record", record: rec } : { kind: "none" };
  } catch {
    return { kind: "none" };
  }
}

export interface BufferLine {
  /** ok: nothing to do by hand; warn: check or finish by hand; muted: not used. */
  tone: "ok" | "warn" | "muted";
  /** True when every clip is in Buffer, so the email need not tell the founder to queue by hand. */
  allSent: boolean;
  text: string;
  /** Up to three failed or skipped posts, for the email. */
  problems: string[];
}

/** One plain sentence on whether the batch went to Buffer, shared by the Sunday email, the Friday audit and the subject. */
export function describeBuffer(b: BufferStatus): BufferLine {
  if (b.kind === "none") {
    return { tone: "muted", allSent: false, text: "Buffer: this batch's release has no Buffer report (the render predates the Buffer step, or the step did not run): queue the clips by hand.", problems: [] };
  }
  const r = b.record;
  const c = r.counts;
  const total = c.created + c.exists + c.failed + c.skipped;
  const problems = r.rows
    .filter((x) => x.outcome === "failed" || x.outcome === "skipped")
    .slice(0, 3)
    .map((x) => `${x.service} ${x.file}${x.note ? `: ${x.note}` : ""}`);
  if (r.status === "skipped") {
    const why = r.reason ?? "skipped";
    const noKey = /BUFFER_API_KEY is not set/.test(why);
    return { tone: "muted", allSent: false, text: `Buffer: not used, ${noKey ? "the BUFFER_API_KEY secret is not set" : why}. Queue the clips by hand.`, problems: [] };
  }
  if (r.status === "failed") {
    const partial = c.created + c.exists > 0 ? ` ${c.created + c.exists} of ${total} posts did go in.` : "";
    return { tone: "warn", allSent: false, text: `Buffer: failed${r.reason ? ` (${r.reason})` : ""}.${partial} Queue the rest by hand.`, problems };
  }
  const where = r.mode === "drafts" ? "as drafts" : r.mode === "queue" ? "to the queue" : "at their slots";
  const done = r.mode === "drafts" ? `${c.created} drafts created` : r.mode === "queue" ? `${c.created} posts queued` : `${c.created} posts scheduled`;
  const extra = [c.exists ? `${c.exists} already there` : "", c.failed ? `${c.failed} failed` : "", c.skipped ? `${c.skipped} skipped` : ""].filter(Boolean);
  const clean = c.failed === 0 && c.skipped === 0;
  const next =
    r.mode === "drafts"
      ? " Nothing is scheduled: open the drafts in Buffer, check them, and schedule them."
      : clean
        ? " Open Buffer's queue to check them."
        : " Queue the missing ones by hand.";
  return {
    tone: clean ? "ok" : "warn",
    allSent: clean && r.mode !== "drafts",
    text: `Buffer: ${done} ${where}${extra.length ? ` (${extra.join(", ")})` : ""}.${next}`,
    problems,
  };
}

/**
 * Was the release published in the last `days` days? The Sunday cron fires
 * every week; with batches of three weeks (before 2027-W01) a release arrived
 * every third week and on the other Sundays the latest was weeks old and had
 * already been emailed.
 */
export function isFreshRelease(data: SocialClipsData, now: Date, days = 6): boolean {
  const published = Date.parse(`${data.publishedAt}T00:00:00Z`);
  if (!Number.isFinite(published)) return false;
  const age = (now.getTime() - published) / 864e5;
  return age >= -1 && age <= days;
}

// ─── Which batch a Sunday is waiting for ────────────────────────────────────

export const SOCIAL_WORKFLOW = "social-clips.yml";
export const SOCIAL_ACTIONS_URL = `https://github.com/${SOCIAL_REPO}/actions/workflows/${SOCIAL_WORKFLOW}`;

export interface ExpectedBatch {
  /** The first week of the batch, e.g. "2026-W48". */
  first: string;
  weeks: string[];
  /** The release the Saturday job publishes: social-<first week>. */
  tag: string;
}

/**
 * The batch a Sunday is waiting for: the one that opens on the coming Monday,
 * or null on the Sundays in between (two of every three). Same calendar as the
 * workflow's own decision (social/src/calendar.ts), so the cron and the
 * Saturday job cannot disagree about which Sunday matters, across the turn of
 * the year (2026 has 53 ISO weeks: W51–W53, then 2027-W01).
 */
export function expectedBatch(now: Date): ExpectedBatch | null {
  const next = upcomingWeek(now);
  if (!isBatchStart(next)) return null;
  const weeks = batchWeeks(next).map(weekLabel);
  return { first: weeks[0], weeks, tag: `social-${weeks[0]}` };
}

// ─── The Social Clips workflow's latest run ─────────────────────────────────

export interface SocialRun {
  /** "success", "failure", "cancelled", … or null while it is still running. */
  conclusion: string | null;
  status: string;
  createdAt: string;
  url: string;
}

export type SocialRunResult = { ok: true; run: SocialRun | null } | { ok: false; note: string };

interface WorkflowRun {
  status: string;
  conclusion: string | null;
  created_at: string;
  html_url: string;
}

/** The most recent run of the Social Clips workflow (public API, no token, fail-soft). */
export async function fetchSocialRun(fetchImpl: Fetch = fetch, repo = SOCIAL_REPO): Promise<SocialRunResult> {
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/actions/workflows/${SOCIAL_WORKFLOW}/runs?per_page=5`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "freeplatecheck-weekly-audit" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { ok: false, note: `GitHub runs API answered ${res.status}` };
    const runs = ((await res.json()) as { workflow_runs?: WorkflowRun[] }).workflow_runs ?? [];
    const latest = [...runs].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    if (!latest) return { ok: true, run: null };
    return { ok: true, run: { conclusion: latest.conclusion, status: latest.status, createdAt: latest.created_at, url: latest.html_url } };
  } catch (err) {
    return { ok: false, note: `run status unavailable (${err instanceof Error ? err.message : String(err)})` };
  }
}

/** A run that needs the founder's eye: it ended badly. */
export function runFailed(r: SocialRunResult): boolean {
  return r.ok && r.run !== null && r.run.status === "completed" && r.run.conclusion !== null && !["success", "skipped"].includes(r.run.conclusion);
}

// ─── Social traffic ─────────────────────────────────────────────────────────

export interface SocialTrafficWindow {
  /** Unique visitors (ip_hash) by utm_source, in SOCIAL_SOURCES order. */
  visitors: Record<SocialSource, number>;
  /** What those visitors' sessions went on to do, within the window. */
  resultsViews: number;
  carsSaved: number;
  partnerClicks: number;
}

export interface SocialTrafficAudit {
  cur: SocialTrafficWindow;
  prev: SocialTrafficWindow;
}

interface Row {
  metadata: Record<string, unknown> | null;
  ip_hash: string | null;
  created_at: string;
}

function isSocialSource(v: unknown): v is SocialSource {
  return typeof v === "string" && (SOCIAL_SOURCES as readonly string[]).includes(v);
}

/**
 * One window of the social line. `pageViews` are the window's page_view rows;
 * the other lists are the window's results_view / car_saved / partner_click
 * rows, counted when their ip_hash arrived from a social source in the window.
 */
export function socialTrafficWindow(pageViews: Row[], resultsViews: Row[], carsSaved: Row[], partnerClicks: Row[]): SocialTrafficWindow {
  const bySource: Record<SocialSource, Set<string>> = { tiktok: new Set(), instagram: new Set(), facebook: new Set() };
  const all = new Set<string>();
  for (const r of pageViews) {
    const src = r.metadata?.utm_source;
    if (!isSocialSource(src) || !r.ip_hash) continue;
    bySource[src].add(r.ip_hash);
    all.add(r.ip_hash);
  }
  const fromSocial = (rows: Row[]) => rows.filter((r) => r.ip_hash != null && all.has(r.ip_hash)).length;
  return {
    visitors: { tiktok: bySource.tiktok.size, instagram: bySource.instagram.size, facebook: bySource.facebook.size },
    resultsViews: fromSocial(resultsViews),
    carsSaved: fromSocial(carsSaved),
    partnerClicks: fromSocial(partnerClicks),
  };
}

// ─── HTML ───────────────────────────────────────────────────────────────────

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function n(x: number): string {
  return x.toLocaleString("en-GB");
}

/** The "Social" line for the traffic section. */
export function renderSocialTraffic(s: SocialTrafficAudit): string {
  const total = (w: SocialTrafficWindow) => SOCIAL_SOURCES.reduce((sum, k) => sum + w.visitors[k], 0);
  const sources = SOCIAL_SOURCES.map((k) => `${k} ${n(s.cur.visitors[k])}`).join(" · ");
  return `
  <p style="margin:0 0 20px;font-size:14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px">
    <strong>Social:</strong> ${n(total(s.cur))} visitors tagged utm_source (${sources}; prior week ${n(total(s.prev))}) ·
    from those sessions: ${n(s.cur.resultsViews)} results views, ${n(s.cur.carsSaved)} cars saved, ${n(s.cur.partnerClicks)} partner clicks
    <span style="color:#94a3b8">(prior week ${n(s.prev.resultsViews)} / ${n(s.prev.carsSaved)} / ${n(s.prev.partnerClicks)})</span>.
    <span style="color:#94a3b8">Go/no-go after 8 weeks: 200 tagged visits a month.</span>
  </p>`;
}

/** "Clip render" line for the Friday audit: the Social Clips workflow's latest run, red when it failed. */
export function renderSocialRun(r: SocialRunResult): string {
  const base = "margin:-12px 0 20px;font-size:13px;padding:0 4px";
  if (!r.ok) return `<p style="${base};color:#94a3b8"><strong>Clip render:</strong> could not check the latest Social Clips run (${esc(r.note)}).</p>`;
  if (!r.run) return `<p style="${base};color:#94a3b8"><strong>Clip render:</strong> the Social Clips workflow has not run yet.</p>`;
  const day = r.run.createdAt.slice(0, 10);
  const link = `<a href="${esc(r.run.url)}" style="color:#0e7490">${esc(day)}</a>`;
  if (runFailed(r)) {
    return `<p style="${base};color:#b91c1c"><strong>Clip render FAILED</strong> (${esc(r.run.conclusion ?? "")}) on ${link}: the next batch of clips may not exist. Re-run it from Actions (steps in docs/social-pipeline.md).</p>`;
  }
  if (r.run.status !== "completed") return `<p style="${base};color:#94a3b8"><strong>Clip render:</strong> the latest run (${link}) is still ${esc(r.run.status.replace("_", " "))}.</p>`;
  return `<p style="${base};color:#94a3b8"><strong>Clip render:</strong> the latest Social Clips run (${link}) passed.</p>`;
}

/** The "This week's clips" section: stills, download links, copyable captions. */
export function renderSocialClips(r: SocialClipsResult): string {
  if (!r.ok) {
    return `
  <h3 style="margin:24px 0 6px;font-size:15px">This week's clips</h3>
  <p style="margin:0 0 20px;font-size:14px;color:#64748b">No clips to post this week: ${esc(r.note)}. The Saturday job is <code>.github/workflows/social-clips.yml</code> (it renders every Saturday night; run it by hand from Actions if a batch was missed).</p>`;
  }
  const d = r.data;
  const mondayOf = (week: string) => d.clips.find((c) => c.week === week)?.date ?? "";
  const card = (c: SocialClip) => `
    <table style="border-collapse:collapse;width:100%;margin:0 0 14px;border:1px solid #e2e8f0;border-radius:8px">
      <tr>
        <td style="width:120px;padding:10px;vertical-align:top">${
          c.still
            ? `<img src="${esc(c.still)}" width="108" height="192" alt="${esc(c.headline)}" style="display:block;width:108px;height:192px;border-radius:6px;background:#070b14">`
            : `<div style="width:108px;height:192px;border-radius:6px;background:#070b14"></div>`
        }</td>
        <td style="padding:10px 12px 10px 0;vertical-align:top;font-size:14px">
          <div style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#0e7490;margin:0 0 2px">${esc(c.day)} · ${esc(c.audience)}</div>
          <div style="font-weight:700;margin:0 0 6px">${esc(c.title)}</div>
          <div style="margin:0 0 8px">${
            c.download ? `<a href="${esc(c.download)}" style="color:#0e7490;font-weight:600">Download ${esc(c.file)}</a>` : `<span style="color:#94a3b8">MP4 missing from the release</span>`
          }</div>
          <pre style="margin:0;padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-size:12px;line-height:1.45;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(c.caption)}</pre>
          <div style="margin:6px 0 0;font-size:11px;color:#94a3b8">${esc(c.source)} · ${esc(c.sourceDate)}</div>
        </td>
      </tr>
    </table>`;
  const groups = d.weeks
    .map((week) => {
      const clips = d.clips.filter((c) => c.week === week);
      if (clips.length === 0) return "";
      return `
    <h4 style="margin:18px 0 8px;font-size:14px;color:#334155">Week of ${esc(mondayOf(week) || week)} <span style="color:#94a3b8;font-weight:400">(${esc(week)})</span></h4>
    ${clips.map(card).join("")}`;
    })
    .join("");
  const n = d.clips.length;
  const buf = describeBuffer(d.buffer);
  const color = buf.tone === "ok" ? "#166534" : buf.tone === "warn" ? "#b91c1c" : "#64748b";
  const bufHtml = `<p style="margin:0 0 10px;font-size:14px;color:${color}"><strong>${esc(buf.text)}</strong>${
    buf.problems.length ? `<br><span style="font-weight:400">${buf.problems.map(esc).join("<br>")}</span>` : ""
  }</p>`;
  const how = buf.allSent
    ? `${n} clips, already in Buffer: the captions below are the ones it holds, for checking.`
    : `${n} clips, ${d.weeks.length > 1 ? "about half an hour" : "ten minutes"}: download the MP4s, make one Buffer post per clip to all three channels, paste its caption as it is, and <em>Add to queue</em>: the queue's slot is <strong>18:00</strong> each day, so the clips land in order: brand on <strong>Monday</strong>, <strong>Thursday</strong> and <strong>Sunday</strong>, MOT on <strong>Tuesday</strong> and <strong>Friday</strong>, sellers on <strong>Wednesday</strong> and <strong>Saturday</strong> (before 2027-W01: Monday, Wednesday, Friday). Five hashtags each (Instagram's limit).`;
  return `
  <h3 style="margin:24px 0 6px;font-size:15px">The next clips <span style="color:#94a3b8;font-weight:400">(${d.weeks.length > 1 ? `${esc(d.weeks[0])} to ${esc(d.weeks[d.weeks.length - 1])}` : esc(d.week)}, from Monday ${esc(d.monday)})</span></h3>
  ${bufHtml}
  <p style="margin:0 0 10px;font-size:14px">${how} <a href="${esc(d.releaseUrl)}" style="color:#0e7490">All files on the release</a> (published ${esc(d.publishedAt)}).</p>
  ${groups}`;
}

/** Subject of the Sunday email. */
export function socialClipsSubject(r: SocialClipsResult): string {
  if (!r.ok) return "FPC clips: none this week";
  const d = r.data;
  if (d.buffer.kind === "record" && d.buffer.record.status === "sent") {
    const c = d.buffer.record.counts;
    const mode = d.buffer.record.mode === "drafts" ? "drafts" : d.buffer.record.mode === "queue" ? "queued" : "scheduled";
    const tail = c.failed + c.skipped > 0 ? `, ${c.failed + c.skipped} to do by hand` : "";
    if (d.weeks.length > 1) return `FPC clips: ${c.created + c.exists} posts in Buffer (${mode}) for ${d.weeks.length} weeks from ${d.monday}${tail}`;
  }
  if (d.buffer.kind === "record" && d.buffer.record.status === "failed" && d.weeks.length > 1) {
    return `FPC clips: ${d.clips.length} to queue for ${d.weeks.length} weeks from ${d.monday} (Buffer failed)`;
  }
  if (d.weeks.length > 1) return `FPC clips: ${d.clips.length} to queue for ${d.weeks.length} weeks from ${d.monday}`;
  return `FPC clips for the week of ${d.monday}: ${d.clips.map((c) => c.title).join(" · ")}`;
}

/** The Sunday email: the clips section in the audit's frame, nothing else. */
export function renderSocialClipsEmail(r: SocialClipsResult): string {
  return `
<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:680px;margin:0 auto;color:#0f172a;line-height:1.5">
  <h2 style="margin:0 0 2px">Free Plate Check — the next clips</h2>
  <p style="color:#64748b;margin:0 0 8px;font-size:14px">Rendered last night from the site's data. The Buffer line below says whether they are already in Buffer; the routine is in docs/social-pipeline.md.</p>
  ${renderSocialClips(r)}
  <p style="color:#94a3b8;font-size:12px;margin:28px 0 0;border-top:1px solid #e2e8f0;padding-top:12px">Sent by /api/cron/social-clips on the Sunday after each batch · the Friday audit carries the same section and the Social traffic line.</p>
</div>`;
}

/** Subject of the note sent on a batch Sunday when the batch's release is not there. */
export function missedBatchSubject(b: ExpectedBatch): string {
  return `FPC clips did not render: the batch from ${b.first}`;
}

/**
 * The note for a batch Sunday with no release for the batch. Short on purpose:
 * what is missing, where to look, how to re-run. `run` is the workflow's
 * latest run when the API could be read.
 */
export function renderMissedBatchEmail(b: ExpectedBatch, note: string, run: SocialRunResult): string {
  const runLine = !run.ok
    ? `Latest run: ${esc(run.note)}.`
    : !run.run
      ? "The workflow has no runs at all."
      : `Latest run: <a href="${esc(run.run.url)}" style="color:#0e7490"><strong>${esc(run.run.conclusion ?? run.run.status)}</strong>, ${esc(run.run.createdAt.slice(0, 16).replace("T", " "))} UTC</a>.`;
  return `
<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:680px;margin:0 auto;color:#0f172a;line-height:1.5">
  <h2 style="margin:0 0 2px">The clips did not render</h2>
  <p style="color:#64748b;margin:0 0 12px;font-size:14px">Saturday night's job should have published the batch ${esc(b.weeks[0])} to ${esc(b.weeks[b.weeks.length - 1])} as the release <code>${esc(b.tag)}</code>. ${esc(note)}.</p>
  <p style="margin:0 0 10px;font-size:14px">${runLine} <a href="${esc(SOCIAL_ACTIONS_URL)}" style="color:#0e7490">All runs of the Social Clips workflow</a>.</p>
  <p style="margin:0 0 6px;font-size:14px"><strong>To re-run:</strong></p>
  <ol style="margin:0 0 14px;padding-left:22px;font-size:14px">
    <li>Open the workflow's page above, choose <em>Run workflow</em>, type <code>${esc(b.first)}</code> as the week, and run it (about 2 minutes on the runner).</li>
    <li>When it finishes, the release <code>${esc(b.tag)}</code> holds the clips and their captions: queue them in Buffer as usual (docs/social-pipeline.md).</li>
    <li>If it fails again, the red step in the run says why; send that to me.</li>
  </ol>
  <p style="color:#94a3b8;font-size:12px;margin:24px 0 0;border-top:1px solid #e2e8f0;padding-top:12px">Sent by /api/cron/social-clips on a batch Sunday when the batch's release is missing. This is the one email that says nothing rendered; between batches nothing is sent.</p>
</div>`;
}
