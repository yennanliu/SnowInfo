import { useState } from 'preact/hooks';
import { t, type Lang } from '../i18n';

/** Copies `text`, says so for a moment, and falls back to a prompt where the clipboard is blocked. */
export function CopyButton({ text, lang, label }: { text: string; lang: Lang; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t(lang, 'share.copyThis'), text);
    }
  };
  return (
    <button type="button" class="copy-button" onClick={() => void copy()}>
      {copied ? t(lang, 'ai.copied') : label ?? t(lang, 'ai.copy')}
    </button>
  );
}

/** A code or text block with a copy button. */
export function CopyBlock({ text, lang, label }: { text: string; lang: Lang; label?: string }) {
  return (
    <div class="copy-block">
      <pre><code>{text}</code></pre>
      <CopyButton text={text} lang={lang} {...(label ? { label } : {})} />
    </div>
  );
}
