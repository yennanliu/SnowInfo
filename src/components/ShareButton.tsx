import { useState } from 'preact/hooks';
import { t, type Lang } from '../i18n';
import { resortShareUrl } from '../site';

/** The share page next to wherever the site is served (so it also works locally). */
export function shareUrlHere(id: string, href = window.location.href): string {
  return resortShareUrl(id, href.split('#')[0]!);
}

/**
 * Shares the resort's share page, whose link preview names the resort: the system
 * share sheet where there is one, else copies the link.
 */
export function ShareButton({ id, title, lang }: { id: string; title: string; lang: Lang }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = shareUrlHere(id);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(t(lang, 'share.copyThis'), url);
    }
  };
  return (
    <>
      <button type="button" class="button" onClick={() => void share()}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7a3 3 0 0 0 .1.8L8.4 11.2a3 3 0 1 0 0 3.6l6.7 3.4A3 3 0 1 0 18 16z" /></svg>
        {t(lang, 'share.button')}
      </button>
      <span class="share__status" role="status">{copied ? t(lang, 'share.copied') : ''}</span>
    </>
  );
}
