import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { t, type Lang } from '../i18n';

const KEY = 'snowinfo:fold:';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Whether the reader last left this section open; closed until they open it once. */
export function readOpen(id: string, store: Storage | null = storage()): boolean {
  try {
    return store?.getItem(KEY + id) === '1';
  } catch {
    return false;
  }
}

export function saveOpen(id: string, open: boolean, store: Storage | null = storage()): void {
  try {
    if (open) store?.setItem(KEY + id, '1');
    else store?.removeItem(KEY + id);
  } catch {
    // Private mode or a full store: the section just forgets.
  }
}

interface Props {
  /** Remembers open or closed per section, across resorts: "courses", "bus". */
  id: string;
  title: string;
  /** One line of the key facts, shown while the section is closed too. */
  summary?: string;
  lang: Lang;
  children: ComponentChildren;
}

/** A panel that folds away to its heading and a one-line summary. */
export function Fold({ id, title, summary, lang, children }: Props) {
  const [open, setOpen] = useState(() => readOpen(id));
  return (
    <details
      class={`panel fold fold--${id}`}
      open={open}
      onToggle={(e) => {
        const now = (e.currentTarget as HTMLDetailsElement).open;
        setOpen(now);
        saveOpen(id, now);
      }}
    >
      <summary class="fold__summary">
        <h2 class="fold__title">{title}</h2>
        {summary && <span class="fold__facts">{summary}</span>}
        <span class="fold__more" aria-hidden="true">{t(lang, open ? 'fold.hide' : 'fold.show')}</span>
      </summary>
      <div class="fold__body">{children}</div>
    </details>
  );
}
