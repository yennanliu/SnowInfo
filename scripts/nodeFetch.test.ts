import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { errorDetail } from './fetchRetry';
import { nodeFetch } from './nodeFetch';

let server: Server;
let base: string;
let lastFamily: string | undefined;

beforeAll(async () => {
  server = createServer((req, res) => {
    lastFamily = req.socket.remoteFamily;
    if (req.url === '/slow') return void setTimeout(() => res.end('late'), 2000);
    res.writeHead(req.url === '/missing' ? 404 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ path: req.url }));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe('nodeFetch', () => {
  it('returns a Response with the status and body', async () => {
    const res = await nodeFetch({ family: 4 })(`${base}/a?x=1`);
    expect(res.ok).toBe(true);
    expect(await res.json()).toEqual({ path: '/a?x=1' });
    expect(lastFamily).toBe('IPv4');
  });

  it('returns error statuses rather than throwing', async () => {
    const res = await nodeFetch()(`${base}/missing`);
    expect(res.status).toBe(404);
  });

  it('stops when the signal aborts', async () => {
    await expect(nodeFetch()(`${base}/slow`, { signal: AbortSignal.timeout(100) })).rejects.toThrow();
  });

  it('reports network errors with their cause', async () => {
    const closed = `http://127.0.0.1:1/`;
    const err = await nodeFetch({ family: 4 })(closed).catch((e: unknown) => e);
    expect(errorDetail(err)).toMatch(/^request failed \(ECONNREFUSED/);
  });
});
