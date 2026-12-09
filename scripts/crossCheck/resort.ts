/**
 * Resort data from three sources:
 * - A: data/resort-list.csv, read from the official site (lat/lon, base and top elevation);
 * - B: OpenStreetMap runs and lifts (public/data/pistes) and the lowest and
 *   highest lift stations found in them (public/data/levels.json, with heights
 *   from Open-Meteo's 90 m terrain model);
 * - C: the Geospatial Information Authority of Japan's 5-10 m terrain model
 *   (GSI 標高API) at those same stations.
 * The official top can be above the highest lift (hike-up terrain), so only a
 * lift station clearly above the official top, or a base clearly off, counts,
 * and only as a warning: OpenStreetMap may also give a resort an access
 * ropeway or a neighbour's lifts (Kurodake, NASPA), so the official figure is
 * usually right. Errors are kept for a pin far from the runs and for terrain
 * models that disagree.
 */
import { distanceM, type LatLon, type PisteData } from '../../src/data/pistes';
import type { ResortLevels } from '../../src/data/levels';
import type { CheckResult, Finding } from './findings';

export const gsiUrl = (lat: number, lon: number) =>
  `https://cyberjapandata2.gsi.go.jp/general/dem/scripts/getelevation.php?lon=${lon}&lat=${lat}&outtype=JSON`;

/** The GSI answer: a height in metres, or "-----" for the sea and places with no data. */
export function parseGsi(raw: { elevation?: number | string }): number | null {
  return typeof raw.elevation === 'number' && Number.isFinite(raw.elevation) ? raw.elevation : null;
}

/** The middle of every run and lift point: where OpenStreetMap puts the ski area. */
export function pisteCentre(p: PisteData): LatLon | null {
  const pts = [...p.runs, ...p.lifts].flatMap((x) => x.line);
  if (!pts.length) return null;
  return [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length];
}

export interface ResortInput {
  id: string;
  lat: number;
  lon: number;
  baseM?: number | undefined;
  topM?: number | undefined;
  pistes?: PisteData | null | undefined;
  levels?: ResortLevels | null | undefined;
  /** GSI heights at the levels' base and summit, and at the resort's own point. */
  gsi?: { base?: number | null; summit?: number | null; point?: number | null } | undefined;
}

export function compareResorts(inputs: ResortInput[]): CheckResult {
  const findings: Finding[] = [];
  const add = (f: Omit<Finding, 'area'>) => findings.push({ area: 'resort', ...f });
  const loc = { compared: 0, agreed: 0, skipped: 0 };
  const dem = { compared: 0, agreed: 0, skipped: 0 };
  const official = { compared: 0, agreed: 0, skipped: 0 };

  for (const r of inputs) {
    // Location: the pin against the middle of the mapped runs and lifts.
    const centre = r.pistes ? pisteCentre(r.pistes) : null;
    if (!centre) loc.skipped++;
    else {
      const km = distanceM([r.lat, r.lon], centre) / 1000;
      loc.compared++;
      if (km <= 3) loc.agreed++;
      else {
        add({
          id: r.id, level: km > 8 ? 'error' : 'warn', check: 'location vs OpenStreetMap runs',
          a: `${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}`, b: `runs centred at ${centre[0].toFixed(5)}, ${centre[1].toFixed(5)} (${km.toFixed(1)} km away)`,
        });
      }
    }

    // Terrain models: Open-Meteo's 90 m heights (used for the base and summit weather) against GSI's.
    const pairs = (['base', 'summit'] as const).flatMap((k) => {
      const m = r.levels?.[k]?.m;
      const g = r.gsi?.[k];
      return m !== undefined && g != null ? [{ k, m, g }] : [];
    });
    // No GSI heights at all means the terrain checks did not run (offline), not that this resort was skipped.
    if (!r.gsi) continue;
    if (!pairs.length) dem.skipped++;
    for (const { k, m, g } of pairs) {
      dem.compared++;
      const d = Math.abs(m - g);
      if (d <= 80) dem.agreed++;
      else {
        add({
          id: r.id, level: d > 200 ? 'error' : 'warn', check: `${k} lift station height: terrain models`,
          a: `${m} m (Open-Meteo 90 m DEM, used for ${k} weather)`, b: `${Math.round(g)} m (GSI DEM)`,
        });
      }
    }

    // Official elevations against the lift stations measured on GSI's model.
    const summit = r.gsi?.summit;
    const base = r.gsi?.base;
    if ((r.topM === undefined || summit == null) && (r.baseM === undefined || base == null)) {
      // No lift stations: at least the resort's own point should sit within its official range.
      const p = r.gsi?.point;
      if (p != null && r.baseM !== undefined && r.topM !== undefined) {
        official.compared++;
        if (p >= r.baseM - 150 && p <= r.topM + 150) official.agreed++;
        else add({ id: r.id, level: 'warn', check: 'resort point height vs official range', a: `${r.baseM}–${r.topM} m`, b: `${Math.round(p)} m at the resort's lat/lon (GSI)` });
      } else official.skipped++;
      continue;
    }
    if (r.topM !== undefined && summit != null) {
      official.compared++;
      const over = summit - r.topM;
      if (over <= 100) official.agreed++;
      else {
        add({
          id: r.id, level: 'warn', check: 'official top vs highest lift station',
          a: `top ${r.topM} m (official)`, b: `highest lift station ${Math.round(summit)} m (OSM lift, GSI height)`,
          note: 'a lift above the official top: check the top, or OSM gives this resort a neighbour\'s lift',
        });
      }
    }
    if (r.baseM !== undefined && base != null) {
      official.compared++;
      const d = r.baseM - base;
      if (d <= 100 && d >= -150) official.agreed++;
      else {
        add({
          id: r.id, level: 'warn', check: 'official base vs lowest lift station',
          a: `base ${r.baseM} m (official)`, b: `lowest lift station ${Math.round(base)} m (OSM lift, GSI height)`,
        });
      }
    }
  }
  const coverage: CheckResult['coverage'] = { 'Resort: location vs OpenStreetMap': loc };
  if (inputs.some((r) => r.gsi)) {
    coverage['Resort: lift station heights, Open-Meteo vs GSI'] = dem;
    coverage['Resort: official elevations vs lift stations'] = official;
  }
  return { findings, coverage };
}
