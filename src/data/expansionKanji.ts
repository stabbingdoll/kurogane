import { BASE_CORE_CHAR_SET, BASE_CORE_KANJI_COUNT, KANJI_BY_CHAR } from './kanjiCatalog';
import {
  EXPANSION_DOMAIN_MAP,
  EXPANSION_KANJI_RAW,
  ExpansionDomain,
  ExpansionKanjiEntry,
} from './expansionKanjiRaw';

export type { ExpansionDomain, ExpansionKanjiEntry };

export const FRONTIER_TARGETS = {
  baseCoreKanji: BASE_CORE_KANJI_COUNT, // 1,000 Base Core (Stages I–IV)
  targetFrontierKanji: 2500,
  targetCharacters: 30,
  starterCharacters: 3,
} as const;

export const EXPANSION_KANJI_LIST: ExpansionKanjiEntry[] = (() => {
  const seen = new Set<string>();
  const out: ExpansionKanjiEntry[] = [];
  for (const rawLine of EXPANSION_KANJI_RAW.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const [char, reading, meaning, code] = line.split('|');
    if (!char || seen.has(char)) continue;
    if (BASE_CORE_CHAR_SET.has(char)) continue;
    seen.add(char);
    out.push({
      char,
      reading: reading || '',
      meaning: meaning || '',
      domain: EXPANSION_DOMAIN_MAP[code] || 'Daily & Dining',
      tier: 'frontier',
    });
  }
  return out;
})();

export const EXPANSION_KANJI_BY_CHAR: Record<string, ExpansionKanjiEntry> = Object.fromEntries(
  EXPANSION_KANJI_LIST.map((entry) => [entry.char, entry])
);

export function isBaseCoreKanji(char: string): boolean {
  return BASE_CORE_CHAR_SET.has(char);
}

export function isExpansionKanji(char: string): boolean {
  return Boolean(EXPANSION_KANJI_BY_CHAR[char]);
}

export function getUnifiedKanjiSummary(char: string): {
  char: string;
  reading: string;
  meaning: string;
  source: 'base-1k' | 'expansion-2.5k';
  domain: string;
} | null {
  const entry = KANJI_BY_CHAR[char];
  if (entry && BASE_CORE_CHAR_SET.has(char)) {
    return {
      char: entry.char,
      reading: [...entry.kun, ...entry.on].slice(0, 2).join('・'),
      meaning: entry.meaning,
      source: 'base-1k',
      domain: entry.category,
    };
  }
  const exp = EXPANSION_KANJI_BY_CHAR[char];
  if (exp) {
    return {
      char: exp.char,
      reading: exp.reading,
      meaning: exp.meaning,
      source: 'expansion-2.5k',
      domain: exp.domain,
    };
  }
  if (entry) {
    return {
      char: entry.char,
      reading: [...entry.kun, ...entry.on].slice(0, 2).join('・'),
      meaning: entry.meaning,
      source: 'expansion-2.5k',
      domain: entry.category,
    };
  }
  return null;
}
