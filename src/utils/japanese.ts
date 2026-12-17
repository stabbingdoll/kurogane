/**
 * Complete offline Japanese Kana <-> Hepburn Romaji utilities
 * plus kanji/kana classification helpers.
 */

const DIGRAPHS: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja',  じゅ: 'ju',  じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  ふぁ: 'fa',  ふぃ: 'fi',  ふぇ: 'fe',  ふぉ: 'fo',
  てぃ: 'ti',  でぃ: 'di',  ちぇ: 'che', しぇ: 'she', じぇ: 'je',
  うぃ: 'wi',  うぇ: 'we',  うぉ: 'wo',  ヴぁ: 'va', ヴぃ: 'vi', ヴぇ: 've', ヴぉ: 'vo',
};

const MONOGRAPHS: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゔ: 'vu',
};

const MACRON_MAP: Record<string, string> = {
  a: 'ā',
  i: 'ī',
  u: 'ū',
  e: 'ē',
  o: 'ō',
};

/** Converts Katakana characters to Hiragana while preserving other characters. */
export function katakanaToHiragana(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    // Katakana block U+30A1..U+30F6 -> Hiragana U+3041..U+3096
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else {
      out += input[i];
    }
  }
  return out;
}

/** Converts Hiragana or Katakana text into clean Hepburn Romaji. */
export function kanaToRomaji(raw: string): string {
  if (!raw) return '';
  const str = katakanaToHiragana(raw).replace(/\./g, '');
  let result = '';
  let i = 0;

  while (i < str.length) {
    const ch = str[i];

    // Long vowel mark (ー)
    if (ch === 'ー') {
      if (result.length > 0) {
        const last = result[result.length - 1];
        if (MACRON_MAP[last]) {
          result = result.slice(0, -1) + MACRON_MAP[last];
        }
      }
      i++;
      continue;
    }

    // Small tsu (っ) doubles following consonant
    if (ch === 'っ' && i + 1 < str.length) {
      const nextPair = str.slice(i + 1, i + 3);
      const nextRoman = DIGRAPHS[nextPair] ?? MONOGRAPHS[str[i + 1]] ?? '';
      if (nextRoman) {
        result += nextRoman.startsWith('ch') ? 't' : nextRoman[0];
      }
      i++;
      continue;
    }

    // Check 2-char digraphs first
    if (i + 1 < str.length) {
      const pair = str.slice(i, i + 2);
      if (DIGRAPHS[pair]) {
        result += DIGRAPHS[pair];
        i += 2;
        continue;
      }
    }

    // Handle ん before vowel or y -> n'
    if (ch === 'ん') {
      const nextChar = str[i + 1];
      const nextRoman = nextChar ? MONOGRAPHS[nextChar] ?? '' : '';
      if (nextRoman && /^[aiueoy]/.test(nextRoman)) {
        result += "n'";
      } else {
        result += 'n';
      }
      i++;
      continue;
    }

    if (MONOGRAPHS[ch]) {
      result += MONOGRAPHS[ch];
      i++;
      continue;
    }

    // Preserve ASCII, spaces, Japanese punctuation
    if (ch === '・' || ch === '、') {
      result += ', ';
    } else if (ch === '。') {
      result += '.';
    } else if (ch === '「' || ch === '」') {
      result += ' ';
    } else {
      result += ch;
    }
    i++;
  }

  return result.trim();
}

/** True if a string contains at least one CJK Unified Ideograph. */
export function containsKanji(text: string): boolean {
  return /[\u4e00-\u9faf]/.test(text);
}

/** Strips okurigana dots (e.g. "た.べる" -> "たべる") */
export function cleanReading(reading: string): string {
  return reading.replace(/\./g, '').trim();
}

/** Extracts the pure stem reading before okurigana dot if present ("た.べる" -> "た"). */
export function readingStem(reading: string): string {
  const idx = reading.indexOf('.');
  return idx >= 0 ? reading.slice(0, idx) : reading;
}
