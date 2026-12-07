import { t, type Lang } from '../i18n';
import type { LevelConditions } from '../types';

const temp = (c: number) => (Number.isFinite(c) ? `${c} °C` : '—');

/** Weather-model estimates at the lowest and highest lift stations, at their height. */
export function LevelWeather({ base, summit, lang }: { base: LevelConditions; summit: LevelConditions; lang: Lang }) {
  const rows: [string, (l: LevelConditions) => string][] = [
    [t(lang, 'detail.snowDepth'), (l) => `${l.snowDepthCm} cm`],
    [t(lang, 'detail.snowfall7d'), (l) => `${l.snowfall7dCm} cm`],
    [t(lang, 'detail.next3d'), (l) => `${l.forecast3dCm} cm`],
    [t(lang, 'detail.temp'), (l) => temp(l.tempC)],
  ];
  const m = (n: number) => `${n.toLocaleString('en')} m`;
  return (
    <div class="levels">
      <table class="levels__table">
        <caption>{t(lang, 'levels.title')}</caption>
        <thead>
          <tr>
            <td />
            <th scope="col">{`${t(lang, 'levels.base')} ${m(base.elevationM)}`}</th>
            <th scope="col">{`${t(lang, 'levels.summit')} ${m(summit.elevationM)}`}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{value(base)}</td>
              <td>{value(summit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="muted levels__note">{t(lang, 'levels.note')}</p>
    </div>
  );
}
