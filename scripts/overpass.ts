/** Asks the Overpass API (OpenStreetMap) one query, backing off while it is busy. */
const ENDPOINT = 'https://overpass-api.de/api/interpreter';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function overpass(q: string): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'SnowInfo/0.1 (https://github.com/yennanliu/SnowInfo)' },
      body: new URLSearchParams({ data: q }),
    });
    if (res.ok) return res.json();
    if (attempt >= 5 || ![429, 502, 503, 504].includes(res.status)) throw new Error(`Overpass HTTP ${res.status}`);
    await sleep(attempt * 15_000); // busy: back off
  }
}
