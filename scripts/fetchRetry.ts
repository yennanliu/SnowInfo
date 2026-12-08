/**
 * fetch with a timeout per try and retries for network and server errors, for
 * the data scripts. Node's fetch reports every network problem as a bare
 * "fetch failed"; errorDetail adds the cause (for example a connect timeout).
 */

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export interface RetryOptions {
  fetchFn?: FetchFn;
  tries?: number;
  timeoutMs?: number;
  /** Wait before the first retry; doubles for each later one. */
  backoffMs?: number;
  sleep?: (ms: number) => Promise<void>;
  log?: (message: string) => void;
}

export function errorDetail(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  const cause = e.cause as { code?: string; message?: string } | undefined;
  if (!cause) return e.message;
  const inner = [cause.code, cause.message].filter(Boolean).join(': ');
  return inner ? `${e.message} (${inner})` : e.message;
}

export async function fetchWithRetry(url: string, opts: RetryOptions = {}): Promise<Response> {
  const {
    fetchFn = (u, init) => fetch(u, init),
    tries = 3,
    timeoutMs = 60_000,
    backoffMs = 10_000,
    sleep = (ms) => new Promise<void>((r) => setTimeout(r, ms)),
    log = () => {},
  } = opts;
  let last = '';
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (res.status < 500) return res;
      last = `HTTP ${res.status}`;
    } catch (e) {
      last = errorDetail(e);
    }
    if (attempt < tries) {
      const wait = backoffMs * 2 ** (attempt - 1);
      log(`try ${attempt} of ${tries} failed: ${last}; retrying in ${wait / 1000} s`);
      await sleep(wait);
    }
  }
  throw new Error(`${last} (after ${tries} tries)`);
}
