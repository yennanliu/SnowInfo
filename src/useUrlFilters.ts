import { useEffect, useState } from 'preact/hooks';
import { filtersToQuery, queryToFilters, type Filters } from './filters';
import { listHref as toListHref, type Route } from './router';
import { hashQuery } from './url';

const filtersInUrl = () => queryToFilters(hashQuery(window.location.hash));

/**
 * The list filters, kept in the URL while the list is shown, so a list can be
 * shared and survives a reload. On other pages the URL is left alone and
 * `listHref` links back to the list as it was.
 */
export function useUrlFilters(route: Route): { filters: Filters; setFilters: (f: Filters) => void; listHref: string } {
  const [filters, setFilters] = useState<Filters>(filtersInUrl);
  const onList = route.name === 'list';

  // Arriving on the list (from a link with filters, or back): take the filters from the URL.
  // Must run before the effect below, which writes the URL from the filters.
  useEffect(() => {
    if (onList) setFilters(filtersInUrl());
  }, [route, onList]);

  useEffect(() => {
    if (!onList) return;
    // Also moves old "#/?q=x" links to "#/resorts?q=x".
    const next = toListHref(filtersToQuery(filters));
    if (next !== window.location.hash) history.replaceState(null, '', next);
  }, [filters, onList]);

  return { filters, setFilters, listHref: toListHref(filtersToQuery(filters)) };
}
