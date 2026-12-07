import { THRESHOLDS } from '../data/status';
import { t, type Lang } from '../i18n';

/** Snow depth against the depth a resort needs to open (THRESHOLDS.openDepthCm). */
export function SnowDepthMeter({ depthCm, lang, compact = false }: { depthCm: number; lang: Lang; compact?: boolean }) {
  const need = THRESHOLDS.openDepthCm;
  // The track runs to twice the threshold, so the "open" mark sits in the middle.
  const scale = Math.max(need * 2, depthCm);
  const enough = depthCm >= need;
  const text = enough
    ? t(lang, 'snow.meterEnough', { n: depthCm, need })
    : t(lang, 'snow.meterShort', { n: depthCm, need, left: need - depthCm });
  const bar = (
    <div class={`meter${enough ? ' meter--enough' : ''}`}>
      <div class="meter__fill" style={{ width: `${(depthCm / scale) * 100}%` }} />
      <div class="meter__mark" style={{ left: `${(need / scale) * 100}%` }} />
    </div>
  );
  if (compact) return <div aria-hidden="true">{bar}</div>;
  return (
    <div
      class="depth-meter"
      role="meter"
      aria-label={t(lang, 'snow.meterLabel')}
      aria-valuemin={0}
      aria-valuemax={Math.max(need, depthCm)}
      aria-valuenow={depthCm}
      aria-valuetext={text}
    >
      {bar}
      <p class="depth-meter__text">{text}</p>
    </div>
  );
}
