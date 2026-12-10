import { SNOW_STATUSES } from '../types';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/**
 * Problems with one override entry, leaving out the checks that need the whole
 * file (duplicates) or the resort list (pass `resortIds` for those).
 */
export function overrideProblems(o: unknown, resortIds?: ReadonlySet<string>): string[] {
  const errors: string[] = [];
  const fail = (msg: string) => errors.push(msg);
  if (!isObject(o)) return ['must be an object'];
  const id = String(o.resortId ?? '');
  if (!id) fail('needs a resortId');
  else if (resortIds && !resortIds.has(id)) fail(`unknown resortId "${id}"`);
  if (!(SNOW_STATUSES as readonly unknown[]).includes(o.status)) {
    fail(`status must be one of ${SNOW_STATUSES.join(', ')}`);
  }
  if (typeof o.sourceUrl !== 'string' || !o.sourceUrl.startsWith('https://')) fail('sourceUrl must start with https://');
  if (!isDate(o.updatedAt)) fail('updatedAt must be YYYY-MM-DD');
  if (o.note !== undefined && !(isObject(o.note) && typeof o.note.en === 'string' && typeof o.note.zhTW === 'string')) {
    fail('note needs both en and zhTW');
  }
  return errors;
}

/** Checks public/data/status-overrides.json. Returns problems; empty when valid. */
export function validateOverrides(data: unknown, resortIds: ReadonlySet<string>): string[] {
  if (!Array.isArray(data)) return ['status-overrides.json must be a JSON array'];
  const errors: string[] = [];
  const seen = new Set<string>();
  data.forEach((o: unknown, i) => {
    const fail = (msg: string) => errors.push(`[${i}]: ${msg}`);
    overrideProblems(o, resortIds).forEach(fail);
    if (!isObject(o)) return;
    const id = String(o.resortId ?? '');
    if (seen.has(id)) fail(`duplicate resortId "${id}"`);
    seen.add(id);
  });
  return errors;
}
