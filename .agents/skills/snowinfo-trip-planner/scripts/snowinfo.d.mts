// Types for snowinfo.mjs, used by the website's AI page. Not needed to run the helper.

export type Level = 'firstTimer' | 'snowplough' | 'sTurns' | 'carving' | 'steeps' | 'expert';
export type Feature = 'night' | 'powder' | 'moguls' | 'forest' | 'park' | 'longRun' | 'family' | 'gondola' | 'bus';
export type Sort = 'snow' | 'fresh' | 'distance' | 'price' | 'cost' | 'size';

export const SITE: string;
export const DEFAULT_DATA: string;
export const LEVELS: Level[];
export const FEATURES: Feature[];
export const BASES: Record<string, { name: string; lat: number; lon: number; bus: RegExp }>;

export interface Loader {
  resorts(): Promise<unknown>;
  conditions(): Promise<unknown>;
  overrides(): Promise<unknown>;
  details(id: string): Promise<unknown>;
  normals(id: string): Promise<unknown>;
  pistes(id: string): Promise<unknown>;
}
export function makeLoader(base?: string, fetchFn?: (url: string) => Promise<Response>): Loader;

export interface FindOptions {
  from?: string;
  date?: string;
  today?: string;
  level?: Level[];
  feature?: Feature[];
  maxKm?: number;
  maxDayPass?: number;
  open?: boolean;
  q?: string;
  region?: string;
  sort?: Sort;
  limit?: number;
}

export interface FoundResort {
  id: string;
  name: string;
  nameZhTW: string | null;
  nameJa: string;
  town: string;
  statusToday: { status: string; source: 'official' | 'estimated' };
  onDate: string | null;
  snowDepthCm: number | null;
  snowfall7dCm: number | null;
  forecast3dCm: number | null;
  km: number | null;
  dayPass: { adult: number; child: number | null; label: string; season: string | null; source: string } | null;
  bus: { from: string; operator: string; minutes: number | null; adult: number | null; free: boolean; reservation: boolean; package: boolean; url: string } | null;
  dayCost: { total: number; parts: string; includesBus: boolean } | null;
  features: Feature[];
  page: string;
  official: string | null;
}

export interface FindResult {
  today: string;
  date: string;
  from: string | null;
  weatherFetchedAt: string | null;
  total: number;
  resorts: FoundResort[];
}
export function find(load: Loader, opts: FindOptions): Promise<FindResult>;

export type Grade = 'high' | 'medium' | 'low' | 'missing';
export interface AuditResult {
  id: string;
  name: string;
  today: string;
  season: string;
  overall: number;
  checks: { field: string; grade: Grade; why: string; source: string | null }[];
}
export function audit(load: Loader, id: string, opts?: { today?: string }): Promise<AuditResult>;

export function findMarkdown(res: FindResult): string;
export function auditMarkdown(a: AuditResult): string;
