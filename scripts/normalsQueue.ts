/**
 * The run policy of `npm run normals`: fill resorts one at a time, stop cleanly
 * at a rate limit, stop when several resorts in a row fail (the API is then
 * unreachable, not one resort broken), and report a run that had work but
 * saved nothing as failed, so a broken job cannot pass unnoticed.
 */
import { errorDetail } from './fetchRetry';

export class RateLimited extends Error {}

export const MAX_FAILS_IN_A_ROW = 3;

export interface QueueDeps {
  /** Fetches and saves one resort's normals; 'skipped' when there is no complete season. */
  fill: (id: string) => Promise<'saved' | 'skipped'>;
  log: (message: string) => void;
  warn: (message: string) => void;
}

export interface QueueResult {
  saved: string[];
  stoppedBy: 'rate-limit' | 'failing' | null;
  /** Work to do, nothing saved: the run should exit with an error. */
  failed: boolean;
}

export async function fillNormals(todo: readonly string[], deps: QueueDeps): Promise<QueueResult> {
  const saved: string[] = [];
  let stoppedBy: QueueResult['stoppedBy'] = null;
  let failsInARow = 0;
  for (const id of todo) {
    try {
      if ((await deps.fill(id)) === 'saved') saved.push(id);
      failsInARow = 0;
    } catch (e) {
      if (e instanceof RateLimited) {
        deps.warn(`Open-Meteo rate limit reached; stopping. ${e.message.slice(0, 200)}`);
        stoppedBy = 'rate-limit';
        break;
      }
      deps.warn(`${id}: ${errorDetail(e)}`);
      if (++failsInARow >= MAX_FAILS_IN_A_ROW) {
        deps.warn(`${MAX_FAILS_IN_A_ROW} resorts in a row failed; stopping.`);
        stoppedBy = 'failing';
        break;
      }
    }
  }
  return { saved, stoppedBy, failed: todo.length > 0 && saved.length === 0 };
}
