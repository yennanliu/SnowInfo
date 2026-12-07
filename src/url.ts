/** Path part of a hash route: "#/resort/x?q=1" -> "/resort/x". */
export function hashPath(hash: string): string {
  const path = hash.replace(/^#/, '').split('?')[0] ?? '';
  return path || '/';
}

/** Query part of a hash route: "#/?q=1" -> "q=1". */
export function hashQuery(hash: string): string {
  const i = hash.indexOf('?');
  return i === -1 ? '' : hash.slice(i + 1);
}

export function withHashQuery(hash: string, query: string): string {
  const path = hashPath(hash);
  return `#${path}${query ? `?${query}` : ''}`;
}
