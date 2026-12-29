// =============================================================================
// KUROGANE - LIVING JAPANESE 2.0: IMMERSION ACADEMY INDEX (122 ENCOUNTERS)
// Combines all 60 upgraded legacy snippets + 42 reading + 20 listening items.
// Pure TypeScript (zero CSS/DOM imports).
// =============================================================================

import type {
  ImmersionEncounter,
  ImmersionGenre,
  ImmersionLearningBand,
  ImmersionModalityFocus,
  ImmersionQuestion,
  ImmersionSnippet,
  ImmersionSnippetUpgrade,
} from '../../types/livingImmersion';
import { IMMERSION_SNIPPETS } from '../livingImmersionData';
import { IMMERSION_SNIPPET_UPGRADES } from '../livingImmersionQuestionUpgrades';
import { LISTENING_ENCOUNTERS } from './listeningEncounters';
import { READING_ENCOUNTERS } from './readingEncounters';

function defaultBandForSnippet(snippet: ImmersionSnippet): ImmersionLearningBand {
  if (snippet.tier === 'Foundation') return 'Foundation';
  if (snippet.tier === 'Everyday') {
    return snippet.register === 'Polite' ? 'Daily independence' : 'Social fluency';
  }
  return snippet.channel === 'news' || snippet.register === 'Media'
    ? 'Media independence'
    : 'Advanced nuance';
}

function defaultGenreForSnippet(snippet: ImmersionSnippet): ImmersionGenre {
  if (snippet.channel === 'line') return 'chat';
  if (snippet.channel === 'news') return 'article';
  if (snippet.channel === 'anime') return 'game_scene';
  return 'social';
}

function buildFallbackQuestion(snippet: ImmersionSnippet): ImmersionQuestion {
  return {
    id: `${snippet.id}_q_legacy`,
    kind: 'main_idea',
    promptJp: snippet.question.prompt,
    promptEn: snippet.question.prompt,
    format: 'mcq_jp',
    optionsJp: [...snippet.question.options],
    optionsEn: [...snippet.question.options],
    correctIndex: snippet.question.correctIndex,
    explanationJp: snippet.question.explanation,
    explanationEn: snippet.question.explanation,
    evidenceQuoteJp: snippet.lines[0]?.jp,
    assessedWords: snippet.highlights.slice(0, 3),
  };
}

function upgradeLegacySnippet(snippet: ImmersionSnippet): ImmersionEncounter {
  const upgrade: ImmersionSnippetUpgrade | undefined = IMMERSION_SNIPPET_UPGRADES[snippet.id];
  if (upgrade && upgrade.questions.length > 0) {
    return {
      ...snippet,
      band: upgrade.band ?? defaultBandForSnippet(snippet),
      modalityFocus: upgrade.modalityFocus ?? 'reading',
      genre: upgrade.genre ?? defaultGenreForSnippet(snippet),
      titleJp: upgrade.titleJp,
      questions: upgrade.questions,
      listeningMeta: upgrade.listeningMeta,
      conversationTransfer: upgrade.conversationTransfer,
      linkedRouteIds: upgrade.linkedRouteIds,
      linkedSenseIds: upgrade.linkedSenseIds,
      linkedGrammarTags: upgrade.linkedGrammarTags,
      isLongForm: upgrade.isLongForm,
    };
  }
  return {
    ...snippet,
    band: defaultBandForSnippet(snippet),
    modalityFocus: 'reading',
    genre: defaultGenreForSnippet(snippet),
    questions: [buildFallbackQuestion(snippet)],
  };
}

export const UPGRADED_IMMERSION_SNIPPETS: ImmersionEncounter[] = IMMERSION_SNIPPETS.map(
  upgradeLegacySnippet
);

export const IMMERSION_ACADEMY_ENCOUNTERS: ImmersionEncounter[] = [
  ...READING_ENCOUNTERS,
  ...LISTENING_ENCOUNTERS,
];

export const ALL_IMMERSION_ENCOUNTERS: ImmersionEncounter[] = [
  ...UPGRADED_IMMERSION_SNIPPETS,
  ...IMMERSION_ACADEMY_ENCOUNTERS,
];

const ENCOUNTER_BY_ID = new Map<string, ImmersionEncounter>(
  ALL_IMMERSION_ENCOUNTERS.map((item) => [item.id, item])
);

export function getImmersionEncounterById(id: string): ImmersionEncounter | undefined {
  return ENCOUNTER_BY_ID.get(id);
}

export function getImmersionEncountersByBand(
  band: ImmersionLearningBand
): ImmersionEncounter[] {
  return ALL_IMMERSION_ENCOUNTERS.filter((item) => item.band === band);
}

export function getImmersionEncountersByFocus(
  focus: ImmersionModalityFocus
): ImmersionEncounter[] {
  return ALL_IMMERSION_ENCOUNTERS.filter((item) => item.modalityFocus === focus);
}

export { LISTENING_ENCOUNTERS, READING_ENCOUNTERS };
