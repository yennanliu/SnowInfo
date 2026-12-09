import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { displayName, placeName, t, type Lang } from '../i18n';
import { resortHref } from '../router';
import { suggestResorts } from '../search';
import type { ResortView } from '../filters';

interface Props {
  views: ResortView[];
  /** Search the list for the typed text (Enter or the search button). */
  onSearch: (q: string) => void;
  lang: Lang;
  /** Example searches shown under the box. */
  examples?: string[];
}

const isTyping = (el: Element | null) =>
  el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || (el as HTMLElement | null)?.isContentEditable;

/** Moves through -1 (the typed text) and 0..count-1 (the suggestions), wrapping around. */
export function cycle(index: number, step: 1 | -1, count: number): number {
  return ((index + 1 + step + count + 1) % (count + 1)) - 1;
}

/**
 * The landing search: a combobox that suggests resorts while you type. Arrow
 * keys pick a suggestion and Enter opens it; Enter on the text searches the
 * list. "/" anywhere on the page focuses it.
 */
export function SearchBox({ views, onSearch, lang, examples = [] }: Props) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const listId = `${id}-list`;
  const suggestions = useMemo(() => suggestResorts(views, q), [views, q]);
  const showList = open && suggestions.length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || isTyping(document.activeElement)) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const go = (view: ResortView) => {
    window.location.hash = resortHref(view.resort.id);
  };
  const submit = (e: Event) => {
    e.preventDefault();
    const picked = showList ? suggestions[active] : undefined;
    if (picked) go(picked);
    else onSearch(q.trim());
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!suggestions.length) return;
      e.preventDefault();
      setOpen(true);
      setActive((i) => cycle(i, e.key === 'ArrowDown' ? 1 : -1, suggestions.length));
    } else if (e.key === 'Escape') {
      if (showList) setOpen(false);
      else setQ('');
      setActive(-1);
    }
  };

  return (
    <div class="search">
      <form role="search" class="search__box" onSubmit={submit}>
        <svg class="search__icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.2" />
          <path d="m20 20-4.2-4.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        </svg>
        <input
          ref={input}
          type="search"
          role="combobox"
          // The suggestions are our own listbox, not a <datalist>.
          list={undefined}
          aria-label={t(lang, 'landing.searchLabel')}
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
          autocomplete="off"
          enterkeyhint="search"
          placeholder={t(lang, 'search.placeholder')}
          value={q}
          onInput={(e) => {
            setQ((e.target as HTMLInputElement).value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          // Later than a suggestion's click, so the click still lands.
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
        />
        {q ? (
          <button
            type="button"
            class="search__clear"
            aria-label={t(lang, 'search.clear')}
            onClick={() => {
              setQ('');
              setActive(-1);
              input.current?.focus();
            }}
          >
            ×
          </button>
        ) : (
          <kbd class="search__key" title={t(lang, 'search.shortcut')}>/</kbd>
        )}
        <button type="submit" class="search__submit">{t(lang, 'landing.searchButton')}</button>
        {showList && (
          <ul id={listId} role="listbox" class="search__list" aria-label={t(lang, 'search.suggestions')}>
            {suggestions.map((v, i) => {
              const name = displayName(v.resort, lang);
              return (
                <li
                  key={v.resort.id}
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  class="search__option"
                  // mousedown, not click: it runs before the input's blur closes the list.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    go(v);
                  }}
                  onMouseEnter={() => setActive(i)}
                >
                  <span class={`search__dot st--${v.status.status}`} aria-hidden="true" />
                  <span class="search__name">{name.primary}</span>
                  <span class="search__place">{placeName(v.resort, lang)}</span>
                  <span class="search__status">{t(lang, `status.${v.status.status}`)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </form>
      {examples.length > 0 && (
        <p class="search__examples">
          <span>{t(lang, 'search.try')}</span>
          {examples.map((ex) => (
            <button key={ex} type="button" class="search__example" onClick={() => onSearch(ex)}>
              {ex}
            </button>
          ))}
        </p>
      )}
    </div>
  );
}
