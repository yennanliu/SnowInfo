import type { Resort } from '../types';
import { seasonSummary } from '../format';

export function ResortCard({ resort }: { resort: Resort }) {
  return (
    <article class="card">
      <h2 class="card__name">{resort.name.en}</h2>
      <p class="card__ja" lang="ja">{resort.name.ja}</p>
      <p class="card__place">{`${resort.municipality.en}, ${resort.prefecture}`}</p>
      <p class="card__season">{seasonSummary(resort)}</p>
    </article>
  );
}
