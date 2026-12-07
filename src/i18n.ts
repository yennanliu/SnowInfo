import type { Resort } from './types';

export const LANGS = ['en', 'zh-TW'] as const;
export type Lang = (typeof LANGS)[number];

const en = {
  'site.tagline': 'Japan ski resorts · 2026–27 season',
  'list.count': '{n} resorts',
  'list.countOne': '1 resort',
  'list.loading': 'Loading resorts…',
  'list.empty': 'No resorts match these filters.',
  'filters.search': 'Search by name or town',
  'filters.region': 'Region',
  'filters.prefecture': 'Prefecture',
  'filters.all': 'All',
  'filters.status': 'Status',
  'filters.sort': 'Sort',
  'filters.reset': 'Reset filters',
  'sort.status': 'Status',
  'sort.snow': 'Snow depth',
  'sort.name': 'Name',
  'sort.opening': 'Opening date',
  'status.open': 'Open',
  'status.ready_to_open': 'Ready to open',
  'status.base_building': 'Snowing / base building',
  'status.no_snow': 'No snow yet',
  'status.season_ended': 'Season ended',
  'status.off_season': 'Off-season',
  'source.official': 'Official',
  'source.estimated': 'Estimated',
  'season.notOperating': 'Not operating this season',
  'season.unconfirmed': 'Season dates unconfirmed',
  'snow.depth': 'Snow ~{n} cm',
  'snow.fresh': '+{n} cm in 7 days',
  'weather.updated': 'Weather updated {time}',
  'weather.unavailable': 'Weather data is unavailable right now. Status is based on season dates only.',
  'footer.weather': 'Weather data by',
  'footer.derived': 'Snow status is estimated from that data and planned season dates.',
  'footer.list': 'Resort list:',
  'lang.label': 'Language',
  'region.hokkaido': 'Hokkaido',
  'region.tohoku': 'Tohoku',
  'region.kanto': 'Kanto',
  'region.chubu': 'Chubu',
  'region.kansai': 'Kansai',
  'region.chugoku': 'Chugoku',
  'region.shikoku': 'Shikoku',
  'region.kyushu': 'Kyushu',
};
export type MessageKey = keyof typeof en;

const zhTW: Record<MessageKey, string> = {
  'site.tagline': '日本滑雪場 · 2026–27 雪季',
  'list.count': '共 {n} 個雪場',
  'list.countOne': '共 1 個雪場',
  'list.loading': '載入雪場中…',
  'list.empty': '沒有符合條件的雪場。',
  'filters.search': '搜尋名稱或地點',
  'filters.region': '地區',
  'filters.prefecture': '縣市',
  'filters.all': '全部',
  'filters.status': '狀態',
  'filters.sort': '排序',
  'filters.reset': '清除篩選',
  'sort.status': '狀態',
  'sort.snow': '積雪深度',
  'sort.name': '名稱',
  'sort.opening': '開場日',
  'status.open': '營業中',
  'status.ready_to_open': '準備開場',
  'status.base_building': '降雪中／積雪中',
  'status.no_snow': '尚未降雪',
  'status.season_ended': '雪季結束',
  'status.off_season': '非雪季',
  'source.official': '官方',
  'source.estimated': '估計',
  'season.notOperating': '本季未營業',
  'season.unconfirmed': '雪季日期未定',
  'snow.depth': '積雪約 {n} cm',
  'snow.fresh': '7 日降雪 {n} cm',
  'weather.updated': '天氣更新於 {time}',
  'weather.unavailable': '目前無法取得天氣資料，狀態僅依雪季日期判斷。',
  'footer.weather': '天氣資料來源：',
  'footer.derived': '雪況狀態由該資料與預定雪季日期推算。',
  'footer.list': '雪場清單：',
  'lang.label': '語言',
  'region.hokkaido': '北海道',
  'region.tohoku': '東北',
  'region.kanto': '關東',
  'region.chubu': '中部',
  'region.kansai': '關西',
  'region.chugoku': '中國',
  'region.shikoku': '四國',
  'region.kyushu': '九州',
};

const MESSAGES: Record<Lang, Record<MessageKey, string>> = { en, 'zh-TW': zhTW };

export function t(lang: Lang, key: MessageKey, vars: Record<string, string | number> = {}): string {
  return MESSAGES[lang][key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
}

/** Saved choice first, then the browser's languages; any Chinese locale gets zh-TW. */
export function detectLang(saved: string | null, browserLangs: readonly string[]): Lang {
  if (saved && (LANGS as readonly string[]).includes(saved)) return saved as Lang;
  return browserLangs.some((l) => l.toLowerCase().startsWith('zh')) ? 'zh-TW' : 'en';
}

export function displayName(resort: Pick<Resort, 'name'>, lang: Lang): { primary: string; secondary: string } {
  if (lang === 'zh-TW') return { primary: resort.name.zhTW ?? resort.name.ja, secondary: resort.name.en };
  return { primary: resort.name.en, secondary: resort.name.ja };
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Formats "YYYY-MM-DD" from the string itself, so time zones cannot shift the day. */
export function formatDateFor(lang: Lang, isoDate: string): string {
  const [, m = 1, d = 1] = isoDate.split('-').map(Number);
  return lang === 'zh-TW' ? `${m}月${d}日` : `${MONTHS_EN[m - 1]} ${d}`;
}

const PREFECTURE_ZH: Record<string, string> = { Hokkaido: '北海道' };

export function placeName(resort: Pick<Resort, 'municipality' | 'prefecture'>, lang: Lang): string {
  if (lang === 'zh-TW') return `${PREFECTURE_ZH[resort.prefecture] ?? resort.prefecture}${resort.municipality.ja}`;
  return `${resort.municipality.en}, ${resort.prefecture}`;
}
