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
};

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
  return Array.from(folded, (c) => KANJI_FOLD[c] ?? c).join('').replace(/\s+/g, ' ').trim();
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
