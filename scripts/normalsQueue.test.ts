import { fillNormals, RateLimited } from './normalsQueue';

const quiet = { log: () => {}, warn: () => {} };

describe('fillNormals', () => {
  it('saves each resort in turn, counting skips as neither saved nor failed', async () => {
    const result = await fillNormals(['a', 'b', 'c'], { ...quiet, fill: async (id) => (id === 'b' ? 'skipped' : 'saved') });
    expect(result).toEqual({ saved: ['a', 'c'], stoppedBy: null, failed: false });
  });

  it('stops at a rate limit, keeping what was saved', async () => {
    const fill = vi.fn(async (id: string) => {
      if (id === 'b') throw new RateLimited('429');
      return 'saved' as const;
    });
    const result = await fillNormals(['a', 'b', 'c'], { ...quiet, fill });
    expect(result).toEqual({ saved: ['a'], stoppedBy: 'rate-limit', failed: false });
    expect(fill).toHaveBeenCalledTimes(2);
  });

  it('stops after three failures in a row: the API is down, not one resort broken', async () => {
    const fill = vi.fn(async (): Promise<'saved'> => {
      throw new Error('fetch failed');
    });
    const result = await fillNormals(['a', 'b', 'c', 'd', 'e'], { ...quiet, fill });
    expect(fill).toHaveBeenCalledTimes(3);
    expect(result).toEqual({ saved: [], stoppedBy: 'failing', failed: true });
  });

  it('a success resets the count of failures in a row', async () => {
    const outcomes = ['fail', 'fail', 'ok', 'fail', 'fail', 'ok'];
    const fill = vi.fn(async (id: string) => {
      if (outcomes[Number(id)] === 'fail') throw new Error('flaky');
      return 'saved' as const;
    });
    const result = await fillNormals(['0', '1', '2', '3', '4', '5'], { ...quiet, fill });
    expect(result).toEqual({ saved: ['2', '5'], stoppedBy: null, failed: false });
  });

  it('fails the run when there was work to do and nothing was saved', async () => {
    const result = await fillNormals(['a'], { ...quiet, fill: async () => { throw new Error('fetch failed'); } });
    expect(result.failed).toBe(true);
  });

  it('does not fail a run with nothing to do', async () => {
    expect(await fillNormals([], { ...quiet, fill: async () => 'saved' })).toEqual({ saved: [], stoppedBy: null, failed: false });
  });
});
