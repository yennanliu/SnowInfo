import { t, type Lang } from '../i18n';

export function Attribution({ lang }: { lang: Lang }) {
  const stop = lang === 'en' ? '.' : '。';
  return (
    <footer class="site-footer">
      <p>
        {t(lang, 'footer.weather')} <a href="https://open-meteo.com/">Open-Meteo.com</a> (
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>){stop} {t(lang, 'footer.derived')}
      </p>
      <p>
        {t(lang, 'footer.list')} <a href="https://www.snowjapan.com/">SnowJapan</a>{lang === 'en' ? ', ' : '、'}
        <a href="https://japantravel.navitime.com/">NAVITIME Japan Travel</a>{stop}
      </p>
    </footer>
  );
}
