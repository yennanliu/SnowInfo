import type { ComponentType, FunctionComponent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { t, type Lang } from './i18n';

export interface LazyPage<P> extends FunctionComponent<P> {
  /** Starts loading the page's code; resolves when it is ready. */
  preload: () => Promise<ComponentType<P>>;
}

/**
 * A page whose code is a separate chunk, fetched the first time the page is
 * shown or preloaded. Until then it shows a loading line; if the chunk cannot
 * be fetched (offline, or a new deploy removed it), it offers a reload.
 */
export function lazyPage<P extends { lang: Lang }>(load: () => Promise<ComponentType<P>>): LazyPage<P> {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const preload = () =>
    (pending ??= load().then(
      (c) => (loaded = c),
      (e: unknown) => {
        pending = null; // try again next time
        throw e;
      },
    ));

  const Lazy = (props: P) => {
    const [Page, setPage] = useState<ComponentType<P> | null>(() => loaded);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (Page) return;
      let live = true;
      preload().then(
        (c) => live && setPage(() => c),
        () => live && setFailed(true),
      );
      return () => {
        live = false;
      };
    }, [Page]);

    if (Page) return <Page {...props} />;
    if (failed) {
      return (
        <p class="page-load-error" role="alert">
          {t(props.lang, 'page.loadFailed')}{' '}
          <a href={window.location.href} onClick={() => window.location.reload()}>{t(props.lang, 'page.reload')}</a>
        </p>
      );
    }
    return <p class="muted page-loading" role="status">{t(props.lang, 'page.loading')}</p>;
  };
  return Object.assign(Lazy, { preload });
}
