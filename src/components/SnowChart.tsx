import { formatDateFor, t, type Lang } from '../i18n';
import type { DailySnow } from '../types';

/** Daily snowfall bars; today and forecast days are marked. */
export function SnowChart({ days, lang }: { days: DailySnow[]; lang: Lang }) {
  // At least 10 cm of headroom, so a dusting doesn't look like a storm.
  const top = Math.max(10, ...days.map((d) => d.cm));
  return (
    <ol class="snowchart">
      {days.map((d) => {
        const day = d.kind === 'today' ? t(lang, 'snow.today') : formatDateFor(lang, d.date);
        const label = t(lang, d.kind === 'forecast' ? 'snow.dayForecast' : 'snow.day', { day, n: d.cm });
        return (
          <li key={d.date} class={`snowchart__day snowchart__day--${d.kind}`} aria-label={label}>
            <span class="snowchart__value" aria-hidden="true">{d.cm > 0 ? Math.round(d.cm) : ''}</span>
            <span class="snowchart__bar" aria-hidden="true" style={{ height: `${(d.cm / top) * 100}%` }} />
            <span class="snowchart__label" aria-hidden="true">
              {d.kind === 'today' ? t(lang, 'snow.today') : Number(d.date.slice(8))}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
