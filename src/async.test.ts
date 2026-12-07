import { withTimeout } from './async';

describe('withTimeout', () => {
  afterEach(() => vi.useRealTimers());

  it('resolves with the value when the promise settles in time', async () => {
    await expect(withTimeout(Promise.resolve(42), 1000)).resolves.toBe(42);
  });

  it('passes the original rejection through', async () => {
    await expect(withTimeout(Promise.reject(new Error('HTTP 503')), 1000)).rejects.toThrow('HTTP 503');
  });

  it('rejects when the promise takes too long', async () => {
    vi.useFakeTimers();
    const slow = new Promise<number>(() => {});
    const result = expect(withTimeout(slow, 8000)).rejects.toThrow('Timed out after 8000 ms');
    await vi.advanceTimersByTimeAsync(8000);
    await result;
  });
});
