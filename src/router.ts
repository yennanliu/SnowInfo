import { useEffect, useState } from 'preact/hooks';
import { compareIdsFromQuery } from './data/compare';
import { hashPath, hashQuery } from './url';

export type Route = { name: 'home' } | { name: 'list' } | { name: 'ai' } | { name: 'plans' } | { name: 'compare'; ids: string[] } | { name: 'resort'; id: string } | { name: 'trailmap'; id: string } | { name: 'not_found' };

export function parseRoute(hash: string): Route {
  const path = hashPath(hash);
  // "#/?q=x" is how list links looked before the landing page; keep them working.
  if (path === '/') return hashQuery(hash) ? { name: 'list' } : { name: 'home' };
  if (path === '/resorts') return { name: 'list' };
  if (path === '/ai') return { name: 'ai' };
  if (path === '/plans') return { name: 'plans' };
  if (path === '/compare') return { name: 'compare', ids: compareIdsFromQuery(hashQuery(hash)) };
  const m = /^\/resort\/([^/]+)(\/map)?$/.exec(path);
  if (m?.[1]) return { name: m[2] ? 'trailmap' : 'resort', id: decodeURIComponent(m[1]) };
  return { name: 'not_found' };
}

export const LIST_PATH = '#/resorts';
export const listHref = (query: string) => (query ? `${LIST_PATH}?${query}` : LIST_PATH);

export const AI_PATH = '#/ai';
export const PLANS_PATH = '#/plans';

export const resortHref = (id: string) => `#/resort/${encodeURIComponent(id)}`;
export const trailMapHref = (id: string) => `${resortHref(id)}/map`;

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
