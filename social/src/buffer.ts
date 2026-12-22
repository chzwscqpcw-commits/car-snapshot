/**
 * Send a rendered batch to Buffer (https://developers.buffer.com), one post
 * per clip per channel, as drafts or scheduled at the clip's own slot.
 *
 * Written from Buffer's official API reference (Dec 2026); the parts that were
 * read in the docs but never run against a real account are listed in
 * docs/social-pipeline.md ("What is confirmed"). Nothing here has called Buffer
 * for real: the tests use recorded request shapes and a fake fetch.
 *
 * Rules this file keeps:
 * - The API key is read by the CLI, handed to `BufferClient`, and used only in
 *   the Authorization header. Every error message is built here from a status,
 *   a code or Buffer's own message: never from a request, its headers or the key
 *   (`scrub` removes it again from anything Buffer echoes back).
 * - Logs and the record on the public release name no channel, post or
 *   organization id and no account handle: services, files, times and
 *   outcomes only.
 */
import type { CaptionEntry, CaptionsFile } from "./captions";

export const BUFFER_API = "https://api.buffer.com";
export const BUFFER_UPLOADS = "https://uploads.buffer.com";
/** The three networks the founder posts to. */
export const SERVICES = ["tiktok", "instagram", "facebook"] as const;
export type Service = (typeof SERVICES)[number];
export type Mode = "drafts" | "schedule" | "queue";

/** The queue slot every clip is made for: Monday/Wednesday/Friday at 18:00 London. */
export const SLOT_HOUR_LONDON = 18;
export const SLOT_ZONE = "Europe/London";

// ─── Time ───────────────────────────────────────────────────────────────────

function zoneOffsetMs(ts: number, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ts));
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return asUtc - Math.floor(ts / 1000) * 1000;
}

/** 18:00 (or `hour`) on an ISO date in Europe/London, as a UTC instant. Handles the clocks changing. */
export function londonSlotUtc(isoDate: string, hour = SLOT_HOUR_LONDON): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) throw new Error(`Not an ISO date: ${isoDate}`);
  const wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hour);
  let t = wall - zoneOffsetMs(wall, SLOT_ZONE);
  const again = zoneOffsetMs(t, SLOT_ZONE);
  if (wall - again !== t) t = wall - again;
  return new Date(t);
}

// ─── Plan ───────────────────────────────────────────────────────────────────

export interface PlannedPost {
  file: string;
  clipWeek: string;
  day: string;
  title: string;
  service: Service;
  /** The caption exactly as in captions.json. */
  text: string;
  dueAt: Date;
  /** The clip on the release (public URL). */
  videoUrl: string;
}

export interface PlanOptions {
  services?: readonly Service[];
  /** Only the first N clips (the founder's one-real-post test). */
  first?: number;
  /** Only clips dated on or after this ISO date (a batch already part-posted). */
  from?: string;
}

export function releaseAssetUrl(repo: string, tag: string, file: string): string {
  return `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(file)}`;
}

/** One planned post per clip per service, in the order they will go out. */
export function planPosts(captions: CaptionsFile, repo: string, tag: string, opts: PlanOptions = {}): PlannedPost[] {
  const services = opts.services ?? SERVICES;
  const clips = [...captions.clips]
    .filter((c) => !opts.from || c.date >= opts.from)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, opts.first ?? captions.clips.length);
  const out: PlannedPost[] = [];
  for (const c of clips) {
    for (const service of services) {
      out.push({
        file: c.file,
        clipWeek: c.week,
        day: c.day,
        title: c.title,
        service,
        text: c.caption,
        dueAt: londonSlotUtc(c.date),
        videoUrl: releaseAssetUrl(repo, tag, c.file),
      });
    }
  }
  return out;
}

/** Instagram counts a line break as 2 (Buffer's character-limit guide); TikTok with a video allows 2,200 too. */
export function countedLength(text: string, service: Service): number {
  if (service === "instagram") return text.length + (text.match(/\n/g)?.length ?? 0);
  return text.length;
}
export const TEXT_LIMIT: Record<Service, number> = { tiktok: 2200, instagram: 2200, facebook: 5000 };

export function textProblem(p: PlannedPost): string | null {
  const n = countedLength(p.text, p.service);
  return n > TEXT_LIMIT[p.service] ? `caption is ${n} characters, over ${p.service}'s ${TEXT_LIMIT[p.service]}` : null;
}

// ─── Request shapes ─────────────────────────────────────────────────────────

export interface Channel {
  id: string;
  service: string;
  type: string;
  isLocked: boolean;
  isDisconnected: boolean;
}

export interface SendOptions {
  mode: Mode;
  /** "auto": notification only where Buffer says the channel needs it; "notification": a reminder everywhere. */
  scheduling: "auto" | "notification";
  now: Date;
}

export interface CreateOutcome {
  input: Record<string, unknown>;
  /** A draft whose slot has gone has no date. */
  undated: boolean;
}

/**
 * Channels that cannot publish themselves (docs: Posts & Scheduling):
 * an Instagram personal profile and a Facebook group are notification only.
 */
export function schedulingTypeFor(ch: Pick<Channel, "service" | "type">, pref: SendOptions["scheduling"]): "automatic" | "notification" {
  if (pref === "notification") return "notification";
  if ((ch.service === "instagram" && ch.type === "profile") || (ch.service === "facebook" && ch.type === "group")) return "notification";
  return "automatic";
}

/** Per-network metadata Buffer requires: Instagram needs a type and shouldShareToFeed, Facebook a type; TikTok none. */
export function metadataFor(service: Service): Record<string, unknown> | undefined {
  if (service === "instagram") return { instagram: { type: "reel", shouldShareToFeed: true } };
  if (service === "facebook") return { facebook: { type: "reel" } };
  return undefined;
}

/** The `createPost` input for one clip on one channel, once its video is an asset. */
export function buildCreateInput(p: PlannedPost, ch: Channel, assetId: string, o: SendOptions): CreateOutcome {
  const input: Record<string, unknown> = {
    channelId: ch.id,
    text: p.text,
    schedulingType: schedulingTypeFor(ch, o.scheduling),
    assets: [{ video: { id: assetId } }],
  };
  const md = metadataFor(p.service);
  if (md) input.metadata = md;
  const past = p.dueAt.getTime() <= o.now.getTime();
  let undated = false;
  if (o.mode === "queue" || (past && o.mode === "drafts")) {
    input.mode = "addToQueue";
    undated = past && o.mode === "drafts";
  } else {
    input.mode = "customScheduled";
    input.dueAt = p.dueAt.toISOString();
  }
  if (o.mode === "drafts") input.saveToDraft = true;
  return { input, undated };
}

export const Q_ORGS = `query Orgs { account { organizations { id } } }`;
export const Q_CHANNELS = `query Channels($input: ChannelsInput!) { channels(input: $input) { id service type isLocked isDisconnected } }`;
export const Q_POSTS = `query Posts($input: PostsInput!, $first: Int, $after: String) {
  posts(first: $first, after: $after, input: $input) {
    edges { node { id text channelId status } }
    pageInfo { hasNextPage endCursor }
  }
}`;
export const Q_ASSET = `query Asset($input: AssetsInput!) { assets(input: $input) { edges { node { id status type } } } }`;
export const M_CREATE = `mutation Create($input: CreatePostInput!) {
  createPost(input: $input) {
    ... on PostActionSuccess { post { id status dueAt } }
    ... on MutationError { message }
  }
}`;

/** Statuses that mean "this clip is already there for the channel". */
export const EXISTING_STATUSES = ["draft", "scheduled", "sending", "sent", "needs_approval"];

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
export const existingKey = (channelId: string, text: string) => `${channelId}\u0000${norm(text)}`;

// ─── Client ─────────────────────────────────────────────────────────────────

type Fetch = typeof fetch;

export class BufferError extends Error {
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message);
    this.name = "BufferError";
  }
}

export interface ClientDeps {
  fetch?: Fetch;
  sleep?: (ms: number) => Promise<void>;
}

export class BufferClient {
  private readonly f: Fetch;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(
    private readonly key: string,
    deps: ClientDeps = {},
  ) {
    if (!key) throw new BufferError("no API key");
    this.f = deps.fetch ?? fetch;
    this.sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  /** Text safe to print: the key removed from anything the other side echoed. */
  scrub(s: string): string {
    return s.split(this.key).join("[key]").slice(0, 400);
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return { Authorization: `Bearer ${this.key}`, ...extra };
  }

  /** One GraphQL call. Errors carry the status or Buffer's message and code, never a header. */
  async gql<T>(query: string, variables: Record<string, unknown> = {}, attempt = 0): Promise<T> {
    let res: Response;
    try {
      res = await this.f(BUFFER_API, {
        method: "POST",
        headers: this.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (err) {
      throw new BufferError(`could not reach Buffer (${this.scrub(err instanceof Error ? err.name : "error")})`, true);
    }
    if (res.status === 429 && attempt < 2) {
      const wait = Math.min(Math.max(Number(res.headers.get("retry-after")) || 15, 1), 120);
      await this.sleep(wait * 1000);
      return this.gql<T>(query, variables, attempt + 1);
    }
    if (res.status === 401 || res.status === 403) throw new BufferError(`Buffer refused the API key (HTTP ${res.status}): check the BUFFER_API_KEY secret`);
    if (res.status === 429) throw new BufferError("Buffer's rate limit is used up (HTTP 429); try again later", true);
    if (!res.ok) throw new BufferError(`Buffer answered HTTP ${res.status}`, res.status >= 500);
    const body = (await res.json().catch(() => null)) as { data?: T; errors?: Array<{ message?: string; extensions?: { code?: string } }> } | null;
    if (!body) throw new BufferError("Buffer's answer was not JSON");
    if (body.errors?.length) {
      const e = body.errors[0];
      throw new BufferError(`Buffer error ${e.extensions?.code ?? ""}: ${this.scrub(e.message ?? "no message")}`.replace("error :", "error:"));
    }
    if (!body.data) throw new BufferError("Buffer's answer had no data");
    return body.data;
  }

  async organizationId(preferred?: string): Promise<string> {
    const d = await this.gql<{ account: { organizations: Array<{ id: string }> } }>(Q_ORGS);
    const orgs = d.account.organizations;
    if (preferred) {
      if (!orgs.some((o) => o.id === preferred)) throw new BufferError("BUFFER_ORGANIZATION_ID is not one of this key's organizations");
      return preferred;
    }
    if (orgs.length === 0) throw new BufferError("this Buffer account has no organization");
    return orgs[0].id;
  }

  async channels(orgId: string): Promise<Channel[]> {
    return (await this.gql<{ channels: Channel[] }>(Q_CHANNELS, { input: { organizationId: orgId } })).channels;
  }

  /** Keys of the posts already on these channels (drafts, scheduled, sent): re-runs skip them. */
  async existing(orgId: string, channelIds: string[]): Promise<Set<string>> {
    const seen = new Set<string>();
    let after: string | null = null;
    for (let page = 0; page < 10; page++) {
      const d: { posts: { edges: Array<{ node: { text: string; channelId: string } }>; pageInfo: { hasNextPage: boolean; endCursor: string | null } } } = await this.gql(Q_POSTS, {
        input: { organizationId: orgId, filter: { channelIds, status: EXISTING_STATUSES } },
        first: 100,
        after,
      });
      for (const e of d.posts.edges) seen.add(existingKey(e.node.channelId, e.node.text));
      if (!d.posts.pageInfo.hasNextPage) break;
      after = d.posts.pageInfo.endCursor;
    }
    return seen;
  }

  /**
   * The clip as a Buffer asset. Buffer fetches a public URL itself
   * (uploads.buffer.com/uploads/url); when a site refuses it (422, 502, 504)
   * we download the file and send the bytes in one tus request instead.
   */
  async uploadVideo(orgId: string, url: string, filename: string): Promise<string> {
    let asset = await this.uploadFromUrl(orgId, url, filename);
    if (asset === null) asset = await this.uploadBytes(orgId, url, filename);
    return this.waitReady(orgId, asset);
  }

  private async uploadFromUrl(orgId: string, url: string, filename: string): Promise<{ id: string; status: string } | null> {
    let res: Response;
    try {
      res = await this.f(`${BUFFER_UPLOADS}/uploads/url`, {
        method: "POST",
        headers: this.headers({ "Content-Type": "application/json", Prefer: "wait=60" }),
        body: JSON.stringify({ url, metadata: { filename, organizationId: orgId } }),
        signal: AbortSignal.timeout(90_000),
      });
    } catch {
      return null;
    }
    if (res.status === 200 || res.status === 202) return (await res.json()) as { id: string; status: string };
    if ([422, 502, 504].includes(res.status)) return null;
    throw this.uploadError(res.status);
  }

  private async uploadBytes(orgId: string, url: string, filename: string): Promise<{ id: string; status: string }> {
    const src = await this.f(url, { signal: AbortSignal.timeout(60_000) });
    if (!src.ok) throw new BufferError(`could not download ${filename} from the release (HTTP ${src.status})`);
    const bytes = Buffer.from(await src.arrayBuffer());
    if (bytes.length > 100 * 1024 * 1024) throw new BufferError(`${filename} is over 100 MB, which one upload request cannot carry`);
    const b64 = (s: string) => Buffer.from(s).toString("base64");
    const res = await this.f(`${BUFFER_UPLOADS}/uploads`, {
      method: "POST",
      headers: this.headers({
        "Tus-Resumable": "1.0.0",
        "Content-Type": "application/offset+octet-stream",
        "Upload-Length": String(bytes.length),
        "Upload-Metadata": `filename ${b64(filename)},organizationId ${b64(orgId)}`,
      }),
      body: bytes,
      signal: AbortSignal.timeout(120_000),
    });
    if (res.status !== 201 && res.status !== 200) throw this.uploadError(res.status);
    return (await res.json()) as { id: string; status: string };
  }

  private uploadError(status: number): BufferError {
    if (status === 401) return new BufferError("Buffer refused the API key for uploads (HTTP 401)");
    if (status === 403) return new BufferError("the API key cannot upload media (HTTP 403): make a key with the assets:write and assets:read scopes");
    if (status === 429) return new BufferError("Buffer's upload limit is used up (HTTP 429); try again later", true);
    return new BufferError(`Buffer's upload service answered HTTP ${status}`, status >= 500);
  }

  /** Poll `assets` until ready: 5 s, doubling, at most 60 s between polls (the docs' own schedule). */
  private async waitReady(orgId: string, asset: { id: string; status: string }): Promise<string> {
    let wait = 5000;
    let status = asset.status;
    for (let i = 0; i < 8 && status !== "ready"; i++) {
      if (status === "failed") throw new BufferError("Buffer could not process the clip (asset failed)");
      await this.sleep(wait);
      wait = Math.min(wait * 2, 60_000);
      const d = await this.gql<{ assets: { edges: Array<{ node: { id: string; status: string } }> } }>(Q_ASSET, { input: { organizationId: orgId, ids: [asset.id] } });
      status = d.assets.edges.find((e) => e.node.id === asset.id)?.node.status ?? "processing";
    }
    if (status !== "ready") throw new BufferError("the clip was still processing at Buffer after several minutes");
    return asset.id;
  }

  /** Returns null on success or Buffer's own message. A thrown BufferError is a transport or auth failure. */
  async createPost(input: Record<string, unknown>): Promise<{ ok: true } | { ok: false; message: string }> {
    const d = await this.gql<{ createPost: { post?: { id: string }; message?: string } }>(M_CREATE, { input });
    if (d.createPost.post) return { ok: true };
    return { ok: false, message: this.scrub(d.createPost.message ?? "Buffer gave no reason") };
  }
}

// ─── The run ────────────────────────────────────────────────────────────────

export type Outcome = "created" | "exists" | "failed" | "skipped";

export interface Row {
  file: string;
  service: Service;
  outcome: Outcome;
  dueAt: string;
  note?: string;
}

/** What the release's buffer.json says (the Sunday email and the Friday audit read it). No ids, no handles. */
export interface BufferRecord {
  version: 1;
  /** The batch's first week. */
  week: string;
  /** "sent" ran; "skipped" never called Buffer; "failed" stopped on an error. */
  status: "sent" | "skipped" | "failed";
  mode: Mode | "off";
  at: string;
  /** Why it skipped or failed, one line. */
  reason?: string;
  counts: Record<Outcome, number>;
  rows: Row[];
}

export function tally(rows: Row[]): Record<Outcome, number> {
  const c: Record<Outcome, number> = { created: 0, exists: 0, failed: 0, skipped: 0 };
  for (const r of rows) c[r.outcome]++;
  return c;
}

export function makeRecord(week: string, mode: Mode | "off", status: BufferRecord["status"], rows: Row[], now: Date, reason?: string): BufferRecord {
  return { version: 1, week, status, mode, at: now.toISOString(), ...(reason ? { reason } : {}), counts: tally(rows), rows };
}

export interface RunInput {
  week: string;
  posts: PlannedPost[];
  options: SendOptions;
  orgId?: string;
  log: (line: string) => void;
}

/**
 * Create the planned posts. A failure on one post is recorded and the next goes
 * on; a failure of the connection or key stops the run and is recorded as such.
 */
export async function runSend(client: BufferClient, input: RunInput): Promise<BufferRecord> {
  const { posts, options, log } = input;
  const rows: Row[] = [];
  const row = (p: PlannedPost, outcome: Outcome, note?: string) => rows.push({ file: p.file, service: p.service, outcome, dueAt: p.dueAt.toISOString(), ...(note ? { note } : {}) });
  try {
    const orgId = await client.organizationId(input.orgId);
    const channels = (await client.channels(orgId)).filter((c) => !c.isLocked && !c.isDisconnected);
    const byService = new Map<string, Channel>();
    for (const s of new Set(posts.map((p) => p.service))) {
      const ch = channels.find((c) => c.service === s);
      if (ch) byService.set(s, ch);
    }
    const missing = [...new Set(posts.map((p) => p.service))].filter((s) => !byService.has(s));
    if (missing.length) log(`No connected ${missing.join(", ")} channel in Buffer: those posts are skipped.`);
    const have = await client.existing(orgId, [...byService.values()].map((c) => c.id));

    const assetByFile = new Map<string, string>();
    for (const p of posts) {
      const ch = byService.get(p.service);
      if (!ch) {
        row(p, "skipped", "no connected channel");
        continue;
      }
      if (have.has(existingKey(ch.id, p.text))) {
        row(p, "exists");
        continue;
      }
      const problem = textProblem(p);
      if (problem) {
        row(p, "failed", problem);
        continue;
      }
      if (options.mode !== "drafts" && options.mode !== "queue" && p.dueAt.getTime() <= options.now.getTime()) {
        row(p, "skipped", "its slot has passed");
        continue;
      }
      try {
        let asset = assetByFile.get(p.file);
        if (!asset) {
          asset = await client.uploadVideo(orgId, p.videoUrl, p.file);
          assetByFile.set(p.file, asset);
        }
        let { input: create, undated } = buildCreateInput(p, ch, asset, options);
        let res = await client.createPost(create);
        if (!res.ok && options.mode === "drafts" && create.mode === "customScheduled") {
          // A draft may refuse a date (unconfirmed in the docs): keep the draft, drop the date.
          ({ input: create, undated } = buildCreateInput({ ...p, dueAt: new Date(0) }, ch, asset, options));
          res = await client.createPost(create);
        }
        if (res.ok) row(p, "created", undated ? "no date: its slot has passed or the draft refused one" : undefined);
        else row(p, "failed", res.message);
      } catch (err) {
        if (err instanceof BufferError && !err.retryable && /key|scope/i.test(err.message)) throw err;
        row(p, "failed", err instanceof Error ? client.scrub(err.message) : "error");
        if (err instanceof BufferError && err.retryable && /rate limit|limit is used up/.test(err.message)) {
          for (const rest of posts.slice(posts.indexOf(p) + 1)) row(rest, "skipped", "stopped at Buffer's rate limit");
          return makeRecord(input.week, options.mode, "failed", rows, options.now, err.message);
        }
      }
    }
    const c = tally(rows);
    const status = c.failed > 0 && c.created + c.exists === 0 ? "failed" : "sent";
    return makeRecord(input.week, options.mode, status, rows, options.now, status === "failed" ? (rows.find((r) => r.outcome === "failed")?.note ?? "every post failed") : undefined);
  } catch (err) {
    const reason = err instanceof BufferError ? err.message : `unexpected error (${err instanceof Error ? client.scrub(err.name) : "unknown"})`;
    return makeRecord(input.week, options.mode, "failed", rows, options.now, reason);
  }
}

export function parseMode(drafts: boolean, queue: boolean): Mode {
  if (drafts) return "drafts";
  return queue ? "queue" : "schedule";
}

export type { CaptionEntry };
