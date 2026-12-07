import type { Resort } from '../types';
import { ResortCard } from '../components/ResortCard';

export type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; resorts: Resort[] };

export function ResortList({ state }: { state: LoadState }) {
  if (state.status === 'loading') return <p class="muted">Loading resorts…</p>;
  if (state.status === 'error') return <p role="alert" class="error">{state.message}</p>;

  const resorts = [...state.resorts].sort((a, b) => a.name.en.localeCompare(b.name.en));
  return (
    <section>
      <p class="muted">{`${resorts.length} resorts`}</p>
      <div class="grid">
        {resorts.map((r) => (
          <ResortCard key={r.id} resort={r} />
        ))}
      </div>
    </section>
  );
}
