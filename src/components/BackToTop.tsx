import { useEffect, useState } from 'preact/hooks';
import { t, type Lang } from '../i18n';
import { useMediaQuery } from '../useMediaQuery';

/** Wide enough for the button to sit in the margin beside the 1320px page, clear of the content. */
export const GUTTER_QUERY = '(min-width: 1440px)';
const FAR = 1200;
const NEAR_END = 160;

/**
 * Whether to show the button after a scroll. In the margin it never covers
 * anything, so it shows once the reader is far down. Over the content it
 * would hide text and cards, so it shows only while the reader scrolls back
 * up or has reached the end, and hides again as they read on.
 */
export function backToTopShown(o: { y: number; lastY: number; atEnd: boolean; gutter: boolean; was: boolean }): boolean {
  if (o.y <= FAR) return false;
  if (o.gutter || o.atEnd) return true;
  if (o.y < o.lastY - 4) return true;
  if (o.y > o.lastY + 4) return false;
  return o.was;
}

/** Floating button that takes the reader back to the top of a long page. */
export function BackToTop({ lang }: { lang: Lang }) {
  const gutter = useMediaQuery(GUTTER_QUERY);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const atEnd = window.innerHeight + y >= document.documentElement.scrollHeight - NEAR_END;
      setShown((was) => backToTopShown({ y, lastY, atEnd, gutter, was }));
      lastY = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [gutter]);
  if (!shown) return null;
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <button
      type="button"
      class="back-to-top"
      aria-label={t(lang, 'nav.top')}
      title={t(lang, 'nav.top')}
      onClick={() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M12 5l-7 7m7-7l7 7M12 5v14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
  );
}
