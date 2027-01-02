/**
 * KUROGANE · Fude Dojo Saved Hints & Personal Memory Anchor Collector (Point 04)
 *
 * Pure TypeScript (zero CSS/DOM imports; Node ESM testable).
 * Draws exclusively from player-saved stores with zero Gemini API regeneration:
 *   1. Mode 1 bookmarked AI.RI hints & notes (`save.savedAiriNotes`)
 *   2. Mode 1 player-saved Gemini Usage & Nuance explanations (`kurogane_gemini_nuance_cache_v1`)
 *   3. Field Archive entries & personal margin notes (`save.fieldArchive.entries`)
 */

import type { SavedAiriNote } from '../types/kanji';
import type { FieldArchiveRecord } from './fieldArchiveEngine';
import {
  listSavedGeminiNuancesForKanji,
  type StorageLike,
} from './nuanceGeminiEngine';

export type FudeSavedHintOrigin = 'mode1_note' | 'gemini_nuance' | 'field_archive';

export interface FudeSavedHintCard {
  id: string;
  origin: FudeSavedHintOrigin;
  originLabel: string;
  title: string;
  subtitle?: string;
  jpLead?: string;
  body: string;
  examples?: Array<{ japanese: string; reading?: string; english: string }>;
  savedAt: number;
}

export function collectFudeSavedHintsForKanji(params: {
  char: string;
  savedAiriNotes?: readonly SavedAiriNote[] | null;
  fieldArchive?: FieldArchiveRecord | null;
  storage?: StorageLike | null;
}): FudeSavedHintCard[] {
  const cleanChar = params.char.trim();
  if (!cleanChar) return [];

  const cards: FudeSavedHintCard[] = [];
  const seenIds = new Set<string>();
  const seenContent = new Set<string>();

  const pushUnique = (card: FudeSavedHintCard) => {
    const idKey = `${card.origin}::${card.id.trim()}`;
    const contentKey = `${card.origin}::${card.title.trim().toLowerCase()}::${(card.subtitle ?? '').trim().toLowerCase()}::${(card.jpLead ?? '').trim()}::${card.body.trim().toLowerCase()}`;
    if (seenIds.has(idKey) || seenContent.has(contentKey)) return;
    seenIds.add(idKey);
    seenContent.add(contentKey);
    cards.push(card);
  };

  // 1. Mode 1 Saved AI.RI Hints & Bookmarks
  for (const note of params.savedAiriNotes ?? []) {
    if (!note || note.char !== cleanChar) continue;
    const body = (note.text ?? '').trim();
    if (!body) continue;
    pushUnique({
      id: `m1_${note.id}`,
      origin: 'mode1_note',
      originLabel: 'Mode 1 Saved Hint',
      title: note.modelLabel || (note.kind === 'ask_reply' ? 'Ask AI.RI Bookmark' : 'Saved Kanji Clue'),
      subtitle: note.meaning || undefined,
      jpLead: note.jpLead || undefined,
      body,
      savedAt: note.savedAt ?? 0,
    });
  }

  // 2. Saved Mode 1 Gemini Nuance Explanations (local cache only, zero regeneration, NO truncation)
  const savedNuances = listSavedGeminiNuancesForKanji(cleanChar, params.storage);
  for (const exp of savedNuances) {
    const sectionSnippets = exp.answerSections
      .map((s) => `${s.label} (${s.commonnessLabel}): ${s.explanation}`)
      .join(' ');
    const bodyParts = [exp.intro, exp.usageInRealLife, sectionSnippets].filter(Boolean);
    const examples = exp.answerSections
      .flatMap((s) => s.examples ?? [])
      .map((ex) => ({
        japanese: ex.japanese,
        reading: ex.reading,
        english: ex.english,
      }));
    pushUnique({
      id: `nuance_${exp.cacheKey}`,
      origin: 'gemini_nuance',
      originLabel: 'Saved Gemini Nuance',
      title: exp.answerSections.map((s) => s.label).join(' / ') || `${cleanChar} Usage & Nuance`,
      subtitle: exp.modelUsed ? `Cached · ${exp.modelUsed}` : 'Cached Usage Guide',
      body: bodyParts.join(' '),
      examples: examples.length > 0 ? examples : undefined,
      savedAt: exp.generatedAt ?? 0,
    });
  }

  // 3. Field Archive Entries & Personal Margin Notes
  for (const entry of params.fieldArchive?.entries ?? []) {
    if (!entry || entry.deletedAt) continue;
    const matchesKanji =
      entry.surface === cleanChar ||
      entry.surface.includes(cleanChar) ||
      (Array.isArray(entry.kanjiChars) && entry.kanjiChars.includes(cleanChar));
    if (!matchesKanji) continue;

    const noteText = (entry.personalNote ?? '').trim();
    const sourceCtx = (entry.sourceSentence ?? '').trim();
    const usageNote = (entry.usageNote ?? '').trim();
    const kanjiInsight = (entry.kanjiInsight ?? '').trim();
    const bodyLines: string[] = [];
    if (noteText) {
      bodyLines.push(`Personal note: ${noteText}`);
    }
    if (entry.meaning) {
      bodyLines.push(`${entry.surface}${entry.reading ? ` (${entry.reading})` : ''} = ${entry.meaning}.`);
    }
    if (kanjiInsight) {
      bodyLines.push(kanjiInsight);
    }
    if (usageNote && usageNote !== kanjiInsight) {
      bodyLines.push(usageNote);
    }
    if (sourceCtx) {
      bodyLines.push(`Encountered in: ${sourceCtx}`);
    }
    const body = bodyLines.join(' ').trim();
    if (!body) continue;

    pushUnique({
      id: `fa_${entry.id}`,
      origin: 'field_archive',
      originLabel: noteText ? 'Field Archive Note' : 'Field Archive Entry',
      title: entry.reading ? `${entry.surface} (${entry.reading})` : entry.surface,
      subtitle: entry.meaning || undefined,
      body,
      examples:
        entry.exampleSentenceJp && entry.exampleSentenceEn
          ? [{ japanese: entry.exampleSentenceJp, english: entry.exampleSentenceEn }]
          : undefined,
      savedAt: entry.updatedAt ?? entry.addedAt ?? 0,
    });
  }

  return cards.sort((a, b) => {
    // Prioritize personal Field Archive notes & Mode 1 saved hints, then newest first
    const weight = (c: FudeSavedHintCard) =>
      c.origin === 'mode1_note' ? 3 : c.origin === 'field_archive' && c.originLabel.includes('Note') ? 3 : c.origin === 'gemini_nuance' ? 2 : 1;
    const dw = weight(b) - weight(a);
    if (dw !== 0) return dw;
    return (b.savedAt ?? 0) - (a.savedAt ?? 0);
  });
}
