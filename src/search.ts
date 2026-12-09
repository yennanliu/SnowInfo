import { prefectureZh, t } from './i18n';
import type { Resort } from './types';

/**
 * Traditional Chinese -> Japanese shinjitai for characters common in place and
 * resort names, so "定山溪" finds "定山渓" and "札幌國際" finds "札幌国際".
 */
const KANJI_FOLD: Record<string, string> = {
  國: '国', 澤: '沢', 瀧: '滝', 櫻: '桜', 溫: '温', 鄉: '郷', 營: '営', 縣: '県', 廣: '広', 龍: '竜',
  壽: '寿', 萬: '万', 豐: '豊', 歲: '歳', 惠: '恵', 鹽: '塩', 邊: '辺', 綠: '緑', 樂: '楽', 峽: '峡',
  黑: '黒', 內: '内', 奧: '奥', 溪: '渓', 拂: '払', 發: '発', 戶: '戸', 增: '増', 濱: '浜', 穗: '穂',
  輕: '軽', 會: '会', 驛: '駅', 灣: '湾', 橫: '横', 關: '関', 鐵: '鉄', 嶽: '岳', 圓: '円', 舊: '旧',
  當: '当', 與: '与', 莊: '荘', 寶: '宝', 實: '実', 學: '学', 區: '区', 條: '条', 傳: '伝',
  // Japanese の in names is usually 之 in Chinese: 萩の山 / 萩之山.
  之: 'の',
  // Simplified Chinese, for readers who type it: 白马 -> 白馬, 滑雪场 -> 滑雪場.
  马: '馬', 场: '場', 际: '際', 泽: '沢', 汤: '湯', 云: '雲', 东: '東', 乐: '楽', 丰: '豊', 龙: '竜',
  岛: '島', 冈: '岡', 关: '関', 长: '長', 门: '門', 鸟: '鳥', 叶: '葉', 华: '華', 园: '園', 远: '遠',
  阳: '陽', 庄: '荘', 宫: '宮', 滨: '浜', 岭: '嶺', 泷: '滝', 樱: '桜', 渊: '淵', 线: '線', 轻: '軽',
  岁: '歳', 盐: '塩', 边: '辺', 绿: '緑', 发: '発', 户: '戸', 滩: '灘', 苇: '葦', 汉: '漢', 兰: '蘭',
  广: '広', 别: '別', 纳: '納', 尔: '爾', 达: '達', 带: '帯', 纹: '紋', 钏: '釧', 枥: '栃', 层: '層',
  狮: '獅', 虾: '蝦', 仓: '倉', 爱: '愛', 鹫: '鷲', 讷: '訥', 见: '見',
};

/**
 * Romanisations of one Japanese sound, folded to one spelling: "Zaou", "Zaō" and
 * "Zao"; "Ohnuma" and "Onuma"; "Nambu" and "Nanbu"; "shi" and "si". Applied to
 * the query and the text alike, so it only has to be consistent, not correct.
 */
const ROMAJI_FOLD: [RegExp, string][] = [
  [/sh(?=[aiueo])/g, 's'], [/ch(?=[aiueo])/g, 't'], [/ts(?=u)/g, 't'], [/j(?=[aiueo])/g, 'z'], [/fu/g, 'hu'],
  [/oh(?![aiueo])/g, 'o'], [/o[ou]/g, 'o'], [/uu/g, 'u'], [/m(?=[bpm])/g, 'n'], [/nn/g, 'n'],
];
const foldRomaji = (latin: string) => ROMAJI_FOLD.reduce((w, [re, to]) => w.replace(re, to), latin);

const toHiragana = (c: string) => String.fromCharCode(c.charCodeAt(0) - 0x60);

/** Folds a string for matching: width, case, Latin accents, kana type, and Chinese/Japanese kanji forms. */
export function searchKey(s: string): string {
  const folded = s
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // ō -> o; kana voicing marks are outside this range
    .normalize('NFC')
    // 旭ヶ丘 / 旭が丘 are 旭丘 in Chinese: drop the linking ヶ before folding katakana.
    .replace(/[ヶヵ]|が(?=丘)/g, '')
    .replace(/[ァ-ヶ]/g, toHiragana);
  return Array.from(folded, (c) => KANJI_FOLD[c] ?? c)
    .join('')
    // Spaces, hyphens and dots inside a name don't matter: "Hakuba 47" = "hakuba47", "Kiroro" = "ki-roro".
    .replace(/[^\S\n]+|[-'’.・･]/g, '')
    .replace(/[a-z]+/g, foldRomaji)
    .trim();
}

/** Everything a reader might search a resort by, in English, Japanese and Traditional Chinese. */
export function resortSearchText(r: Resort): string {
  return searchKey(
    [
      r.name.en, r.name.ja, r.name.zhTW ?? '',
      r.municipality.en, r.municipality.ja,
      r.prefecture, prefectureZh(r.prefecture),
      t('en', `region.${r.region}`), t('zh-TW', `region.${r.region}`),
    ].join('\n'),
  );
}

/**
 * The fewest typing mistakes (a letter missing, extra, wrong, or two letters
 * swapped) that turn the query into some part of the text.
 */
export function typoDistance(query: string, text: string): number {
  const m = query.length;
  // prev2/prev/cur: rows of the edit table; a match may start anywhere in the text, so row 0 is all zeros.
  let prev2: number[] = [];
  let prev = Array.from({ length: text.length + 1 }, () => 0);
  let best = m;
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= text.length; j++) {
      const same = query[i - 1] === text[j - 1] ? 0 : 1;
      let d = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + same);
      if (i > 1 && j > 1 && query[i - 1] === text[j - 2] && query[i - 2] === text[j - 1]) d = Math.min(d, prev2[j - 2]! + 1);
      cur.push(d);
    }
    prev2 = prev;
    prev = cur;
  }
  for (const d of prev) best = Math.min(best, d);
  return best;
}

/** How many mistakes a query of this length may carry and still find a name; none for short or non-Latin queries. */
export function typoAllowance(q: string): number {
  if (!/^[a-z0-9]+$/.test(q) || q.length < 4) return 0;
  return q.length < 8 ? 1 : 2;
}

/** The resort's names, folded like resortSearchText, for ranking name matches first. */
const nameKeys = (r: Resort) => [r.name.en, r.name.ja, r.name.zhTW ?? ''].filter(Boolean).map(searchKey);

/**
 * Resorts to suggest while typing: names that start with the query, then names
 * that contain it, then resorts matched by town, prefecture or region, then
 * names that are a typo or two away ("furno", "nisekko"). Each group keeps the
 * input order. Empty for a blank query.
 */
export function suggestResorts<T extends { resort: Resort }>(items: readonly T[], query: string, limit = 6): T[] {
  const q = searchKey(query);
  if (!q) return [];
  const rank = (r: Resort) => {
    const names = nameKeys(r);
    if (names.some((n) => n.startsWith(q))) return 0;
    if (names.some((n) => n.includes(q))) return 1;
    if (resortSearchText(r).includes(q)) return 2;
    const allow = typoAllowance(q);
    return allow > 0 && names.some((n) => typoDistance(q, n) <= allow) ? 3 : -1;
  };
  return items
    .map((item, i) => ({ item, i, rank: rank(item.resort) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.item);
}
