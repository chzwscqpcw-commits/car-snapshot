/**
 * Reads a long stretch of site_events in date windows.
 *
 * The anon role's statement timeout is about 3s and only `created_at` is
 * indexed. A filtered query with no upper bound ("the next 1,000 matches after
 * here") has to walk as far as it takes to fill the page, and from Dec 2026
 * that was too far: the monthly calibration was cancelled mid-read. With both
 * ends bounded, the work per query is capped by the window.
 */

export interface PageQuery {
  from: string;
  /** false once `from` is the last row already read. */
  includeFrom: boolean;
  /** Exclusive. */
  to: string;
  limit: number;
}

export interface PageResult<T> {
  data: T[] | null;
  error: { message: string; code?: string } | null;
}

const DAY_MS = 86_400_000;
/** Narrower than this and a timeout is not about the window's size. */
const MIN_WINDOW_MS = 60_000;
/** Postgres "query_canceled", which is what a statement timeout raises. */
const TIMEOUT_CODE = "57014";
const RETRIES_AT_MIN = 2;

/**
 * Every row with `fromMs <= created_at < toMs`, oldest first. A window that
 * times out is halved and read again; the next one goes back to full size.
 */
export async function pullByDateWindows<T extends { created_at: string }>(
  page: (q: PageQuery) => PromiseLike<PageResult<T>>,
  { fromMs, toMs, windowMs = DAY_MS, pageSize = 1000 }: { fromMs: number; toMs: number; windowMs?: number; pageSize?: number },
): Promise<T[]> {
  const rows: T[] = [];
  let start = fromMs;
  let size = windowMs;
  let retries = 0;

  while (start < toMs) {
    const end = Math.min(start + size, toMs);
    const to = new Date(end).toISOString();
    const found: T[] = [];
    let from = new Date(start).toISOString();
    let includeFrom = true;
    let timedOut: string | null = null;

    for (;;) {
      const { data, error } = await page({ from, includeFrom, to, limit: pageSize });
      if (error) {
        if (error.code !== TIMEOUT_CODE) throw new Error(`site_events: ${error.message}`);
        timedOut = error.message;
        break;
      }
      const batch = data ?? [];
      found.push(...batch);
      if (batch.length < pageSize) break;
      from = batch[batch.length - 1].created_at;
      includeFrom = false;
    }

    if (timedOut !== null) {
      if (size > MIN_WINDOW_MS) size = Math.max(MIN_WINDOW_MS, Math.floor(size / 2));
      else if (++retries > RETRIES_AT_MIN) throw new Error(`site_events: ${timedOut} (window from ${new Date(start).toISOString()})`);
      continue;
    }

    rows.push(...found);
    start = end;
    size = windowMs;
    retries = 0;
  }
  return rows;
}
