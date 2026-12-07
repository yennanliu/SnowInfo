import { useEffect, useState } from 'preact/hooks';
import { loadResorts } from './data/loadResorts';
import { ResortList, type LoadState } from './pages/ResortList';

export function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    loadResorts()
      .then((resorts) => setState({ status: 'ready', resorts }))
      .catch((e: unknown) => setState({ status: 'error', message: e instanceof Error ? e.message : String(e) }));
  }, []);

  return (
    <>
      <header class="site-header">
        <h1>SnowInfo</h1>
        <p class="muted">Japan ski resorts · 2026–27 season</p>
      </header>
      <main>
        <ResortList state={state} />
      </main>
    </>
  );
}
