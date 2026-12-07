import { useEffect, useState } from 'preact/hooks';
import { hashPath } from './url';

export type Route = { name: 'list' } | { name: 'resort'; id: string } | { name: 'not_found' };

export function parseRoute(hash: string): Route {
  const path = hashPath(hash);
  if (path === '/') return { name: 'list' };
  const m = /^\/resort\/([^/]+)$/.exec(path);
  if (m?.[1]) return { name: 'resort', id: decodeURIComponent(m[1]) };
  return { name: 'not_found' };
}

export const resortHref = (id: string) => `#/resort/${encodeURIComponent(id)}`;

/** The current route, updated on hash changes. */
export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
