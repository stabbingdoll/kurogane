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

/** Converts Hiragana characters to Katakana while preserving other characters. */
export function hiraganaToKatakana(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    // Hiragana block U+3041..U+3096 -> Katakana U+30A1..U+30F6
    if (code >= 0x3041 && code <= 0x3096) {
      out += String.fromCharCode(code + 0x60);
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

/** Extracts all unique CJK Unified Ideographs from a Japanese word/string in order. */
export function extractKanjiChars(text: string): string[] {
  const matches = text.match(/[\u4e00-\u9faf]/g);
  if (!matches) return [];
  return Array.from(new Set(matches));
}

/** True if string contains only hiragana/katakana/long-vowel marks (no kanji or latin). */
export function isPureKana(text: string): boolean {
  const cleaned = text.trim();
  return cleaned.length > 0 && /^[\u3041-\u3096\u30a1-\u30f6ー]+$/.test(cleaned);
}

/** True if string contains ASCII latin letters (romaji). */
export function containsLatin(text: string): boolean {
  return /[a-zA-Z]/.test(text);
}

/** Strips macrons and accents from romaji for forgiving comparison ("ō" -> "ou"/"o"). */
export function stripRomajiMacrons(romaji: string, expandLong = false): string {
  const map: Record<string, string> = expandLong
    ? { ā: 'aa', ī: 'ii', ū: 'uu', ē: 'ei', ō: 'ou' }
    : { ā: 'a', ī: 'i', ū: 'u', ē: 'e', ō: 'o' };
  return romaji
    .toLowerCase()
    .replace(/[āīūēō]/g, (m) => map[m] ?? m)
    .replace(/['’\-.\s]/g, '');
}

const ROMAJI_TO_HIRA_TABLE: Array<[string, string]> = [
  ['ltsu', 'っ'], ['xtsu', 'っ'],
  ['sha', 'しゃ'], ['shi', 'し'], ['shu', 'しゅ'], ['sho', 'しょ'], ['she', 'しぇ'],
  ['cha', 'ちゃ'], ['chi', 'ち'], ['chu', 'ちゅ'], ['cho', 'ちょ'], ['che', 'ちぇ'],
  ['tsu', 'つ'], ['dzu', 'づ'],
  ['kya', 'きゃ'], ['kyu', 'きゅ'], ['kyo', 'きょ'],
  ['gya', 'ぎゃ'], ['gyu', 'ぎゅ'], ['gyo', 'ぎょ'],
  ['sya', 'しゃ'], ['syu', 'しゅ'], ['syo', 'しょ'],
  ['zya', 'じゃ'], ['zyu', 'じゅ'], ['zyo', 'じょ'],
  ['jya', 'じゃ'], ['jyu', 'じゅ'], ['jyo', 'じょ'],
  ['tya', 'ちゃ'], ['tyu', 'ちゅ'], ['tyo', 'ちょ'],
  ['cya', 'ちゃ'], ['cyu', 'ちゅ'], ['cyo', 'ちょ'],
  ['dya', 'ぢゃ'], ['dyu', 'ぢゅ'], ['dyo', 'ぢょ'],
  ['nya', 'にゃ'], ['nyu', 'にゅ'], ['nyo', 'にょ'],
  ['hya', 'ひゃ'], ['hyu', 'ひゅ'], ['hyo', 'ひょ'],
  ['bya', 'びゃ'], ['byu', 'びゅ'], ['byo', 'びょ'],
  ['pya', 'ぴゃ'], ['pyu', 'ぴゅ'], ['pyo', 'ぴょ'],
  ['mya', 'みゃ'], ['myu', 'みゅ'], ['myo', 'みょ'],
  ['rya', 'りゃ'], ['ryu', 'りゅ'], ['ryo', 'りょ'],
  ['lya', 'ゃ'], ['lyu', 'ゅ'], ['lyo', 'ょ'],
  ['xya', 'ゃ'], ['xyu', 'ゅ'], ['xyo', 'ょ'],
  ['ja', 'じゃ'], ['ji', 'じ'], ['ju', 'じゅ'], ['je', 'じぇ'], ['jo', 'じょ'],
  ['fa', 'ふぁ'], ['fi', 'ふぃ'], ['fe', 'ふぇ'], ['fo', 'ふぉ'], ['fu', 'ふ'],
  ['va', 'ゔぁ'], ['vi', 'ゔぃ'], ['vu', 'ゔ'], ['ve', 'ゔぇ'], ['vo', 'ゔぉ'],
  ['thi', 'てぃ'], ['dhi', 'でぃ'], ['tsa', 'つぁ'], ['tsi', 'つぃ'], ['tse', 'つぇ'], ['tso', 'つぉ'],
  ['wi', 'うぃ'], ['we', 'うぇ'],
  ['ka', 'か'], ['ki', 'き'], ['ku', 'く'], ['ke', 'け'], ['ko', 'こ'],
  ['ga', 'が'], ['gi', 'ぎ'], ['gu', 'ぐ'], ['ge', 'げ'], ['go', 'ご'],
  ['sa', 'さ'], ['si', 'し'], ['su', 'す'], ['se', 'せ'], ['so', 'そ'],
  ['za', 'ざ'], ['zi', 'じ'], ['zu', 'ず'], ['ze', 'ぜ'], ['zo', 'ぞ'],
  ['ta', 'た'], ['ti', 'ち'], ['tu', 'つ'], ['te', 'て'], ['to', 'と'],
  ['da', 'だ'], ['di', 'ぢ'], ['du', 'づ'], ['de', 'で'], ['do', 'ど'],
  ['na', 'な'], ['ni', 'に'], ['nu', 'ぬ'], ['ne', 'ね'], ['no', 'の'],
  ['ha', 'は'], ['hi', 'ひ'], ['hu', 'ふ'], ['he', 'へ'], ['ho', 'ほ'],
  ['ba', 'ば'], ['bi', 'び'], ['bu', 'ぶ'], ['be', 'べ'], ['bo', 'ぼ'],
  ['pa', 'ぱ'], ['pi', 'ぴ'], ['pu', 'ぷ'], ['pe', 'ぺ'], ['po', 'ぽ'],
  ['ma', 'ま'], ['mi', 'み'], ['mu', 'む'], ['me', 'め'], ['mo', 'も'],
  ['ya', 'や'], ['yu', 'ゆ'], ['yo', 'よ'],
  ['ra', 'ら'], ['ri', 'り'], ['ru', 'る'], ['re', 'れ'], ['ro', 'ろ'],
  ['wa', 'わ'], ['wo', 'を'], ['nn', 'ん'], ["n'", 'ん'],
  ['la', 'ぁ'], ['li', 'ぃ'], ['lu', 'ぅ'], ['le', 'ぇ'], ['lo', 'ぉ'],
  ['xa', 'ぁ'], ['xi', 'ぃ'], ['xu', 'ぅ'], ['xe', 'ぇ'], ['xo', 'ぉ'],
  ['a', 'あ'], ['i', 'い'], ['u', 'う'], ['e', 'え'], ['o', 'お'],
];

/**
 * Converts Hepburn or Kunrei-shiki Romaji into Hiragana cleanly, handling double
 * consonants (kk/tt/ss/pp/tch -> っ), trailing/pre-consonant n -> ん, and macrons.
 */
export function romajiToHiragana(raw: string): string {
  const s = raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ā/g, 'aa')
    .replace(/ī/g, 'ii')
    .replace(/ū/g, 'uu')
    .replace(/ē/g, 'ei')
    .replace(/ō/g, 'ou')
    .replace(/[\s\-_]/g, '');

  let out = '';
  let i = 0;
  while (i < s.length) {
    // Handle tch -> っち
    if (s.slice(i, i + 3) === 'tch') {
      out += 'っ';
      i += 1;
      continue;
    }

    // Handle doubled consonant (e.g. kk, tt, pp, ss, gg, zz, dd, bb, rr, hh)
    if (
      i + 1 < s.length &&
      s[i] === s[i + 1] &&
      /[bcdfghjklmpqrstvwxz]/.test(s[i])
    ) {
      out += 'っ';
      i += 1;
      continue;
    }

    let matched = false;
    for (const [rom, kana] of ROMAJI_TO_HIRA_TABLE) {
      if (s.startsWith(rom, i)) {
        out += kana;
        i += rom.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    // Standalone 'n' or 'm' before b/p/m -> ん
    if (s[i] === 'n' || (s[i] === 'm' && i + 1 < s.length && /[bpm]/.test(s[i + 1]))) {
      out += 'ん';
      i += 1;
      continue;
    }

    out += s[i];
    i += 1;
  }

  return out;
}

/** Converts Romaji or Hiragana into Katakana, preserving long-vowel dashes (`-` -> `ー`). */
export function romajiToKatakana(raw: string): string {
  const prepared = raw.normalize('NFKC').replace(/-/g, 'ー');
  const segments = prepared.split('ー');
  return segments.map((seg) => hiraganaToKatakana(romajiToHiragana(seg))).join('ー');
}

/** Standard Levenshtein edit distance for fuzzy spelling tolerance in Active Recall Forge. */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

/** Dakuten (゛) toggle map for the full on-screen Hiragana keyboard. */
export const HIRAGANA_DAKUTEN_MAP: Record<string, string> = {
  か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご',
  さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ',
  た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど',
  は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ',
  う: 'ゔ',
  が: 'か', ぎ: 'き', ぐ: 'く', げ: 'け', ご: 'こ',
  ざ: 'さ', じ: 'し', ず: 'す', ぜ: 'せ', ぞ: 'そ',
  だ: 'た', ぢ: 'ち', づ: 'つ', で: 'て', ど: 'と',
  ば: 'は', び: 'ひ', ぶ: 'ふ', べ: 'へ', ぼ: 'ほ',
  ぱ: 'ば', ぴ: 'び', ぷ: 'ぶ', ぺ: 'べ', ぽ: 'ぼ',
};

/** Handakuten (゜) toggle map for the full on-screen Hiragana keyboard. */
export const HIRAGANA_HANDAKUTEN_MAP: Record<string, string> = {
  は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ',
  ば: 'ぱ', び: 'ぴ', ぶ: 'ぷ', べ: 'ぺ', ぼ: 'ぽ',
  ぱ: 'は', ぴ: 'ひ', ぷ: 'ふ', ぺ: 'へ', ぽ: 'ほ',
};

/** Small kana (小) toggle map for the full on-screen Hiragana keyboard. */
export const HIRAGANA_SMALL_MAP: Record<string, string> = {
  あ: 'ぁ', い: 'ぃ', う: 'ぅ', え: 'ぇ', お: 'ぉ',
  や: 'ゃ', ゆ: 'ゅ', よ: 'ょ', つ: 'っ', わ: 'ゎ',
  ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お',
  ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', っ: 'つ', ゎ: 'わ',
};

/** Transforms the trailing character of a hiragana input string via dakuten/handakuten/small toggle. */
export function applyHiraganaModifier(
  text: string,
  modifier: 'dakuten' | 'handakuten' | 'small'
): string {
  if (!text) return text;
  const last = text[text.length - 1];
  const map =
    modifier === 'dakuten'
      ? HIRAGANA_DAKUTEN_MAP
      : modifier === 'handakuten'
        ? HIRAGANA_HANDAKUTEN_MAP
        : HIRAGANA_SMALL_MAP;
  const replacement = map[last];
  if (!replacement) return text;
  return text.slice(0, -1) + replacement;
}
