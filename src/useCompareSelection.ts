import { useEffect, useMemo, useState } from 'preact/hooks';
import type { CompareSelection } from './compareContext';
import { compareHref, readCompare, toggleCompare, writeCompare } from './data/compare';
import type { Route } from './router';
import { safeStorage } from './storage';

/**
 * The resorts picked for comparison: remembered in the browser, taken from a
 * shared compare link, and written back to the link while the compare page is
 * open. Once `knownIds` is known, ids of resorts not in the data (an old or
 * mistyped link) are dropped.
 */
export function useCompareSelection(route: Route, knownIds: ReadonlySet<string> | null): CompareSelection {
  const [ids, setIds] = useState<string[]>(() => readCompare(safeStorage()));
  const onCompare = route.name === 'compare';
  const linkIds = onCompare ? route.ids.join(',') : null;

  useEffect(() => {
    if (linkIds) setIds(linkIds.split(','));
  }, [linkIds]);

  useEffect(() => {
    writeCompare(safeStorage(), ids);
    if (!onCompare) return;
    const next = compareHref(ids);
    if (next !== window.location.hash) history.replaceState(null, '', next);
  }, [ids, onCompare]);

  // linkIds: a new link may bring unknown ids after the data is in.
  useEffect(() => {
    if (!knownIds) return;
    setIds((current) => (current.every((id) => knownIds.has(id)) ? current : current.filter((id) => knownIds.has(id))));
  }, [knownIds, linkIds]);

  return useMemo(() => ({ ids, toggle: (id: string) => setIds((c) => toggleCompare(c, id)), set: setIds }), [ids]);
}
