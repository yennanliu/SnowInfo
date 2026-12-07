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
  'filters.town': 'City / town',
  'filters.more': 'Filters',
  'filters.moreCount': 'Filters ({n})',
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
  'weather.loading': 'Loading weather…',
  'snow.meterLabel': 'Depth vs. needed to open',
  'snow.meterShort': '{n} of ~{need} cm needed to open · {left} cm to go',
  'snow.meterEnough': '{n} cm, above the ~{need} cm needed to open',
  'snow.today': 'Today',
  'snow.day': '{day}: {n} cm',
  'snow.dayForecast': '{day}: {n} cm (forecast)',
  'detail.dailySnow': 'Daily snowfall',
  'detail.next3d': 'Next 3 days',
  'detail.forecastNote': 'Model estimates. Lighter bars are forecasts.',
  'weather.updated': 'Weather updated {time}',
  'weather.unavailable': 'Weather data is unavailable right now. Status is based on season dates only.',
  'footer.weather': 'Weather data by',
  'footer.derived': 'Snow status is estimated from that data and planned season dates.',
  'footer.list': 'Resort list:',
  'lang.label': 'Language',
  'nav.top': 'Back to top',
  'theme.label': 'Theme',
  'theme.system': 'Match system',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
  'view.list': 'List',
  'view.map': 'Map',
  'list.showMore': 'Show more ({n} left)',
  'detail.back': '← All resorts',
  'detail.notFound': 'Resort not found.',
  'detail.season': 'Season 2026–27',
  'detail.opensIn': 'Opens in {n} days',
  'detail.opensToday': 'Opens today',
  'detail.opensTomorrow': 'Opens tomorrow',
  'detail.closesIn': 'Closes in {n} days',
  'detail.closesToday': 'Closes today',
  'detail.closesTomorrow': 'Closes tomorrow',
  'detail.sourceText': 'As stated by the source:',
  'detail.snowNow': 'Snow now',
  'detail.snowDepth': 'Snow depth (estimated)',
  'detail.snowfall7d': 'Snowfall, last 7 days',
  'detail.temp': 'Temperature',
  'detail.fetched': 'Weather model data, fetched {time}',
  'detail.trailMap': 'Trail map',
  'detail.trailMapAlt': '{name} trail map',
  'detail.officialMap': 'Official trail map',
  'detail.pdfMap': 'Trail map (PDF)',
  'detail.mapCredit': 'Course map from {site} · open full size',
  'detail.runsMap': 'Runs and lifts on the map',
  'detail.pisteNote': 'Runs and lifts from OpenStreetMap via OpenSnowMap.',
  'detail.pisteNoteOsm': 'Runs and lifts © OpenStreetMap contributors. They may differ from the official course map.',
  'piste.easy': 'Beginner',
  'piste.intermediate': 'Intermediate',
  'piste.advanced': 'Advanced',
  'piste.lift': 'Lift',
  'piste.other': 'Other run',
  'map.standard': 'Map',
  'map.terrain': 'Terrain',
  'map.tapToMove': 'Tap to move the map',
  'detail.about': 'About',
  'detail.base': 'Base',
  'detail.summit': 'Summit',
  'detail.vertical': 'Vertical',
  'detail.factsSource': 'From the official site:',
  'detail.runs': 'Runs',
  'detail.lifts': 'Lifts',
  'detail.longest': 'Longest run',
  'detail.links': 'Links',
  'detail.official': 'Official website',
  'detail.visitOfficial': 'Visit official site',
  'detail.checked': 'Checked {date}',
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
  'filters.prefecture': '都道府縣',
  'filters.town': '市町村',
  'filters.more': '篩選',
  'filters.moreCount': '篩選（{n}）',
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
  'weather.loading': '正在載入天氣…',
  'snow.meterLabel': '積雪與開場所需深度',
  'snow.meterShort': '{n} cm，開場約需 {need} cm，還差 {left} cm',
  'snow.meterEnough': '{n} cm，已達開場所需的約 {need} cm',
  'snow.today': '今天',
  'snow.day': '{day}：{n} cm',
  'snow.dayForecast': '{day}：{n} cm（預報）',
  'detail.dailySnow': '每日降雪',
  'detail.next3d': '未來 3 日',
  'detail.forecastNote': '模型估計值。淺色長條為預報。',
  'weather.updated': '天氣更新於 {time}',
  'weather.unavailable': '目前無法取得天氣資料，狀態僅依雪季日期判斷。',
  'footer.weather': '天氣資料來源：',
  'footer.derived': '雪況狀態由該資料與預定雪季日期推算。',
  'footer.list': '雪場清單：',
  'lang.label': '語言',
  'nav.top': '回到頂端',
  'theme.label': '外觀',
  'theme.system': '跟隨系統',
  'theme.light': '淺色',
  'theme.dark': '深色',
  'view.list': '列表',
  'view.map': '地圖',
  'list.showMore': '顯示更多（還有 {n} 個）',
  'detail.back': '← 所有雪場',
  'detail.notFound': '找不到這個雪場。',
  'detail.season': '2026–27 雪季',
  'detail.opensIn': '距離開場還有 {n} 天',
  'detail.opensToday': '今天開場',
  'detail.opensTomorrow': '明天開場',
  'detail.closesIn': '距離關閉還有 {n} 天',
  'detail.closesToday': '今天關閉',
  'detail.closesTomorrow': '明天關閉',
  'detail.sourceText': '來源原文：',
  'detail.snowNow': '目前雪況',
  'detail.snowDepth': '積雪深度（估計）',
  'detail.snowfall7d': '過去 7 日降雪',
  'detail.temp': '氣溫',
  'detail.fetched': '天氣模型資料，取得於 {time}',
  'detail.trailMap': '雪道地圖',
  'detail.trailMapAlt': '{name}雪道地圖',
  'detail.officialMap': '官方雪道圖',
  'detail.pdfMap': '雪道圖（PDF）',
  'detail.mapCredit': '雪道圖來自 {site}・點擊看大圖',
  'detail.runsMap': '地圖上的雪道與纜車',
  'detail.pisteNote': '雪道與纜車資料來自 OpenStreetMap（經 OpenSnowMap）。',
  'detail.pisteNoteOsm': '雪道與纜車 © OpenStreetMap 貢獻者，可能與官方雪道圖不同。',
  'piste.easy': '初級',
  'piste.intermediate': '中級',
  'piste.advanced': '上級',
  'piste.lift': '纜車',
  'piste.other': '其他雪道',
  'map.standard': '地圖',
  'map.terrain': '地形',
  'map.tapToMove': '點一下即可移動地圖',
  'detail.about': '簡介',
  'detail.base': '山腳標高',
  'detail.summit': '山頂標高',
  'detail.vertical': '垂直落差',
  'detail.factsSource': '資料來源（官方網站）：',
  'detail.runs': '雪道',
  'detail.lifts': '纜車',
  'detail.longest': '最長雪道',
  'detail.links': '連結',
  'detail.official': '官方網站',
  'detail.visitOfficial': '前往官方網站',
  'detail.checked': '資料檢查日 {date}',
  'region.hokkaido': '北海道',
  'region.tohoku': '東北',
  'region.kanto': '關東',
  'region.chubu': '中部',
  'region.kansai': '關西',
  'region.chugoku': '中國地方',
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

/** "2026-12-07" -> "Dec 7, 2026" / "2026年12月7日". */
export function formatFullDate(lang: Lang, isoDate: string): string {
  const y = isoDate.slice(0, 4);
  return lang === 'zh-TW' ? `${y}年${formatDateFor(lang, isoDate)}` : `${formatDateFor(lang, isoDate)}, ${y}`;
}

/** Traditional Chinese names of Japan's 47 prefectures, keyed by romanised name. */
const PREFECTURE_ZH: Record<string, string> = {
  hokkaido: '北海道', aomori: '青森縣', iwate: '岩手縣', miyagi: '宮城縣', akita: '秋田縣',
  yamagata: '山形縣', fukushima: '福島縣', ibaraki: '茨城縣', tochigi: '栃木縣', gunma: '群馬縣',
  saitama: '埼玉縣', chiba: '千葉縣', tokyo: '東京都', kanagawa: '神奈川縣', niigata: '新潟縣',
  toyama: '富山縣', ishikawa: '石川縣', fukui: '福井縣', yamanashi: '山梨縣', nagano: '長野縣',
  gifu: '岐阜縣', shizuoka: '靜岡縣', aichi: '愛知縣', mie: '三重縣', shiga: '滋賀縣',
  kyoto: '京都府', osaka: '大阪府', hyogo: '兵庫縣', nara: '奈良縣', wakayama: '和歌山縣',
  tottori: '鳥取縣', shimane: '島根縣', okayama: '岡山縣', hiroshima: '廣島縣', yamaguchi: '山口縣',
  tokushima: '德島縣', kagawa: '香川縣', ehime: '愛媛縣', kochi: '高知縣', fukuoka: '福岡縣',
  saga: '佐賀縣', nagasaki: '長崎縣', kumamoto: '熊本縣', oita: '大分縣', miyazaki: '宮崎縣',
  kagoshima: '鹿兒島縣', okinawa: '沖繩縣',
};

/** "Hyōgo Prefecture" -> "hyogo". */
const prefectureKey = (name: string) =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s*prefecture$/, '').trim();

/** Traditional Chinese prefecture name, or '' when unknown. "Hokkaido" -> "北海道". */
export function prefectureZh(prefecture: string): string {
  return PREFECTURE_ZH[prefectureKey(prefecture)] ?? '';
}

export function placeName(resort: Pick<Resort, 'municipality' | 'prefecture'>, lang: Lang): string {
  if (lang === 'zh-TW') return `${prefectureZh(resort.prefecture)}${resort.municipality.ja}`;
  return `${resort.municipality.en}, ${resort.prefecture}`;
}
