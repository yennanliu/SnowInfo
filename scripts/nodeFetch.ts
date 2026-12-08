/**
 * A fetch for the data scripts on Node's own http(s), for when the built-in
 * fetch's fixed 10 s connect timeout and address choice are the problem: it can
 * force IPv4 or IPv6 (`family`) and wait longer to connect (`connectTimeoutMs`).
 * Returns a standard Response; network errors are thrown as "request failed"
 * with the original error (code and address) as the cause.
 */
import http from 'node:http';
import https from 'node:https';

export interface NodeFetchOptions {
  /** 4 or 6 to use only that address family; 0 (default) for either. */
  family?: 0 | 4 | 6;
  connectTimeoutMs?: number;
}

export function nodeFetch({ family = 0, connectTimeoutMs = 30_000 }: NodeFetchOptions = {}) {
  return (url: string, init?: RequestInit): Promise<Response> =>
    new Promise((resolve, reject) => {
      const fail = (cause: unknown) => reject(Object.assign(new Error('request failed'), { cause }));
      const get = url.startsWith('https:') ? https.get : http.get;
      const req = get(url, { family, signal: init?.signal ?? undefined }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('error', fail);
        res.on('end', () => resolve(new Response(Buffer.concat(chunks), { status: res.statusCode ?? 0 })));
      });
      req.on('error', fail);
      const timer = setTimeout(() => {
        req.destroy(Object.assign(new Error(`Connect timeout after ${connectTimeoutMs} ms`), { code: 'ECONNECT_TIMEOUT' }));
      }, connectTimeoutMs);
      req.on('socket', (s) => {
        if (!s.connecting) clearTimeout(timer);
        else s.once('connect', () => clearTimeout(timer));
      });
      req.on('close', () => clearTimeout(timer));
    });
}
