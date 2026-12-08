import { errorDetail, fetchWithRetry } from './fetchRetry';

const networkError = () => Object.assign(new TypeError('fetch failed'), {
  cause: Object.assign(new Error('Connect Timeout Error'), { code: 'UND_ERR_CONNECT_TIMEOUT' }),
});

describe('errorDetail', () => {
  it('shows the cause behind a bare "fetch failed"', () => {
    expect(errorDetail(networkError())).toBe('fetch failed (UND_ERR_CONNECT_TIMEOUT: Connect Timeout Error)');
  });

  it('keeps plain errors as they are', () => {
    expect(errorDetail(new Error('HTTP 500'))).toBe('HTTP 500');
    expect(errorDetail('oops')).toBe('oops');
  });
});

describe('fetchWithRetry', () => {
  const noSleep = async () => {};

  it('retries network errors and returns the first answer', async () => {
    const calls: string[] = [];
    const fetchFn = async (url: string) => {
      calls.push(url);
      if (calls.length < 3) throw networkError();
      return new Response('ok');
    };
    const logs: string[] = [];
    const res = await fetchWithRetry('https://x/', { fetchFn, sleep: noSleep, log: (m) => logs.push(m) });
    expect(await res.text()).toBe('ok');
    expect(calls).toHaveLength(3);
    expect(logs[0]).toContain('UND_ERR_CONNECT_TIMEOUT');
  });

  it('retries server errors but returns 4xx answers, such as a rate limit, at once', async () => {
    let n = 0;
    const res = await fetchWithRetry('https://x/', { fetchFn: async () => new Response('', { status: ++n === 1 ? 503 : 429 }), sleep: noSleep });
    expect(res.status).toBe(429);
    expect(n).toBe(2);
  });

  it('gives up after the last try with the cause in the error', async () => {
    let n = 0;
    const fetchFn = async () => { n++; throw networkError(); };
    await expect(fetchWithRetry('https://x/', { fetchFn, sleep: noSleep, tries: 2 })).rejects.toThrow(/UND_ERR_CONNECT_TIMEOUT/);
    expect(n).toBe(2);
  });

  it('waits longer before each retry', async () => {
    const waits: number[] = [];
    const fetchFn = async () => { throw networkError(); };
    await expect(fetchWithRetry('https://x/', { fetchFn, sleep: async (ms) => { waits.push(ms); }, tries: 3, backoffMs: 1000 })).rejects.toThrow();
    expect(waits).toEqual([1000, 2000]);
  });

  it('gives each try a timeout', async () => {
    let signal: AbortSignal | undefined;
    await fetchWithRetry('https://x/', { fetchFn: async (_u, init) => { signal = init?.signal ?? undefined; return new Response('ok'); }, timeoutMs: 5000 });
    expect(signal).toBeInstanceOf(AbortSignal);
  });
});
