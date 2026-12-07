import { t, type Lang } from '../i18n';
import type { StatusResult } from '../types';

export function StatusBadge({ result, lang }: { result: StatusResult; lang: Lang }) {
  return (
    <span class={`badge badge--${result.status}`}>
      <span class="badge__dot" aria-hidden="true" />
      <span>{t(lang, `status.${result.status}`)}</span>
      <span class={`badge__source badge__source--${result.source}`}>{t(lang, `source.${result.source}`)}</span>
    </span>
  );
}
