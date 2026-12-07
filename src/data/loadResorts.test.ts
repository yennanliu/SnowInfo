import { loadResorts } from './loadResorts';
import type { Resort } from '../types';

const resort = { id: 'a', name: { ja: 'あ', en: 'A' } } as Resort;

describe('loadResorts', () => {
  it('fetches resorts.json relative to the page', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify([resort])));
    await expect(loadResorts(fetchFn)).resolves.toEqual([resort]);
    expect(fetchFn).toHaveBeenCalledWith('./data/resorts.json');
  });

  it('throws with the status when the request fails', async () => {
    const fetchFn = vi.fn(async () => new Response('nope', { status: 404 }));
    await expect(loadResorts(fetchFn)).rejects.toThrow(/404/);
  });
});
