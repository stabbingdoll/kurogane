import type { SavedRescueSentenceV1 } from '../types/rescueWorkshop';
import { katakanaToHiragana } from '../utils/japanese';
import { findTargetVocabSpanInSentence } from './rescueCollectionEngine';
import { readingForSpan } from './specializedSmartEngine';

interface RescueSpeechPart {
  surface: string;
  target: boolean;
  reading?: string;
}

// Keep compounds together, anchor the selected word, then align supporting
// kanji to the saved kana. Do not guess splits when two alignments are possible.
export function rescueSpeechParts(item: SavedRescueSentenceV1): RescueSpeechPart[] {
  const jp = item.sentenceJp;
  const span = findTargetVocabSpanInSentence(jp, item.vocabSurface, item.targetKanji, item.isKanaOnly);
  if (!span) return [{surface: jp, target: false}];
  const split = (s: string): RescueSpeechPart[] => s.split(/([\p{Script=Han}々]+)/u).filter(Boolean)
    .map(surface => ({ surface, target: false }));
  const parts = [
    ...split(jp.slice(0, span.start)),
    { surface: span.matchedText, target: true, reading: readingForSpan(item, span.matchedText) },
    ...split(jp.slice(span.end)),
  ];
  const kana = (s: string) => katakanaToHiragana(s).replace(/[\p{P}\s]/gu, '');
  const line = kana(item.fullHiragana);
  const cache = new Map<string, string[][]>();
  const align = (i: number, start: number): string[][] => {
    if (i === parts.length) return start === line.length ? [[]] : [];
    const key = i + ':' + start;
    const known = cache.get(key);
    if (known) return known;
    const part = parts[i];
    const variable = !part.target && /[\p{Script=Han}々]/u.test(part.surface);
    const fixed = kana(part.reading || part.surface);
    const answers: string[][] = [];
    if (variable || line.startsWith(fixed, start)) {
      const min = variable ? 1 : fixed.length;
      const max = variable ? Math.min(line.length - start, part.surface.length * 6) : min;
      for (let n = min; n <= max && answers.length < 2; n++) {
        for (const rest of align(i + 1, start + n)) {
          answers.push([line.slice(start, start + n), ...rest]);
          if (answers.length === 2) break;
        }
      }
    }
    cache.set(key, answers);
    return answers;
  };
  const matches = align(0, 0);
  if (matches.length === 1) parts.forEach((part, i) => {
    if (!part.target && /[\p{Script=Han}々]/u.test(part.surface)) part.reading = matches[0][i];
  });
  return parts;
}
