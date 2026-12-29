import { JOYO_STAGE_PLACEMENT } from '../data/joyoStagePlacement';
import { RESCUE_WORKSHOP_DIFFICULTY_SPECS } from '../types/rescueWorkshop';
import type { RescueSentenceRecipe, RescueWorkshopDifficulty } from '../types/rescueWorkshop';

const BASIC_PREDICATE_LIMIT = 26;
const SECONDARY_KANJI_RANK_LIMIT = 1000;
const KANJI = /[\p{Script=Han}々〆]/gu;
const COMPLEX_CONSTRUCTION = /に(?:も)?かかわらず|にもまして|にほかならない|を余儀なく|を踏まえ|を(?:めぐって|めぐる)|よりほか(?:ない|にない)|ざるを(?:え|得)|こと(?:この上ない|とて)|かね(?:ない|る)|ところ(?:だった|でさえ)|のみならず|いかんに|に至(?:る|って)|にすぎない|に足(?:る|りない)|(?:と|ば)はいえ|といわざる|わけにはいか|と相まって|までもなく|にあたって|なりとも|べくして/gu;
const CLAUSE_LINK = /(?:[うくぐすつぬぶむる]まで|ないまで|てから|だあと(?:で|に)|たあと(?:で|に)|るまえに|る前に|(?<!は)たら(?![かきくけこ])|なら(?:ば|[、,])|とき(?:に|は|の|[、,])|(?:[うくぐすつぬぶむるただない]|です|ます)(?:ので|のに|から|が[、,]|し[、,])|ものの|けれど(?:も)?|けど|ながら(?!く)|つつ[、,]|たまま|(?:る|た|い|す|く|ぐ|う|む|ぶ|ぬ|つ)の[をがに]|こと(?:に(?:し|な|きめ)|が(?:でき|あり)|を)|よう(?:に(?:し|な|み|みえ)|な)|(?:って|と)(?:思[うっいわ]|おも[うっいわ]|言[うっいわ]|い[うっいわ]))/gu;
const PREDICATE_BEFORE_PAUSE = /(?:します|です|でした|ました|ません|ない|って|して|んで)(?:よ|ね)?[、,]/u;
const VOICE_OR_MODAL = /(?:され|られ|[かがさたなばまら]れ)(?:る|ない|た|ます|て|そう)|(?:させ|らせ)(?:る|ない|た|ます|て)|なければ|なくちゃ|なくては|てもいい|てはいけ|てしま[うっい]|(?:て|で)(?:い(?:る|た|ます|ない)|る(?=[よねか。！？!?、,]|$)|おく|みる)|(?:ちゃ|じゃ)[うっ]|(?:って|と)い(?:う|った)|ん(?:だ|です)|かもしれ|でしょう|らしい|みたい/gu;
const CONVERSATIONAL = /(?:て|で)(?:る|た)|(?:ちゃ|じゃ)[うっ]|ん(?:だ|です)|よね|かな[。！？?!]?$|(?:じゃ|では)ない|って(?:ば|さ|[、,])|とく|なくていい|かも(?:ね|[。！？?!])|けど|みたい/u;

export function getRescueDifficultyGuidance(level: RescueWorkshopDifficulty): string {
  const rules = {
    1: `Outside the target, use hiragana or ordinary katakana only. Keep one basic predicate and no relative clauses, linking clauses, passive, causative or advanced auxiliaries. Aim for at most ${BASIC_PREDICATE_LIMIT} supporting characters. For 販売, 「ここで販売します。」 and 「これを販売します。」 fit, but 「その新商品は来月から販売される。」 does not.`,
    2: 'Use everyday supporting vocabulary and only elementary-school kanji or very common secondary kanji. Keep straightforward inflections, simple aspect and at most light clause linking. Write a supporting word in kana if its everyday spelling is too difficult.',
    3: 'Make it sound like real everyday speech with natural phrasing, aspect, light clause linking, or conversational particles where the requested register permits. Contractions are optional. Keep the syntax easier than native prose.',
    4: 'Use at least two related predicates, such as a subordinate modifier, reason, conditional, or purpose and a main predicate. Make the connection meaningful across work, news, threads, conversations or other organic situations.',
    5: 'Use layered or nuanced native syntax and more demanding supporting vocabulary where natural. Include a meaningful advanced construction, or combine several forms of subordination and richer vocabulary. Avoid difficulty by kanji count alone.',
  }[level];
  return [
    RESCUE_WORKSHOP_DIFFICULTY_SPECS[level].grammarDirective,
    rules,
    'The exact target word and its sense are fixed. Exempt only the target vocabulary span from orthographic difficulty; its surrounding grammar and other text must fit this level.',
  ].join(' ');
}

export function getRescueRecipeGuidance(
  recipe: Pick<RescueSentenceRecipe, 'difficulty' | 'length' | 'register' | 'optionalContext'>
): string[] {
  const { difficulty, length, register, optionalContext } = recipe;
  const lengthLimit = difficulty === 1
    ? 'Vary the amount of detail within one short clause.'
    : difficulty >= 4
      ? 'Keep the required syntax even for a short sentence.'
      : 'Vary the amount of detail without adding harder clauses.';
  return [
    getRescueDifficultyGuidance(difficulty),
    'The level governs length, register and context. Keep the locked settings. Realize each preference only as far as compatible with the level.',
    `Length preference: ${length}. ${lengthLimit}`,
    register === 'unrestricted'
      ? 'Register: choose what naturally fits the word and situation.'
      : `Register: ${register}. Use the simplest natural expression of that register which fits the level.`,
    optionalContext
      ? `Requested context: ${optionalContext}. Use an accessible part of this context at the requested level.`
      : 'Context: unrestricted. Choose any natural situation in which the exact sense would be used.',
  ];
}

/** Checks clear boundary violations. This is a conservative screen for learner load, not a Japanese parser. */
export function checkRescueSentenceDifficulty(
  sentenceJp: string,
  target: { start: number; end: number; matchedText: string },
  recipe: Pick<RescueSentenceRecipe, 'vocabSurface' | 'difficulty'>
): string | null {
  const { difficulty, vocabSurface } = recipe;
  // For an inflected match, exempt the unchanged word stem. Leave its ending in
  // the sentence so a passive/causative suffix cannot hide inside the exemption.
  let exemptLength = 0;
  while (exemptLength < vocabSurface.length && vocabSurface[exemptLength] === target.matchedText[exemptLength]) {
    exemptLength++;
  }
  const supporting = sentenceJp.slice(0, target.start) + '◌' + sentenceJp.slice(target.start + exemptLength);
  // Preserve a dictionary-form predicate ending for clause recognition, while
  // keeping its characters out of the supporting script and length checks.
  const lexicalEnding = target.matchedText === vocabSurface ? vocabSurface.match(/[うくぐすつぬぶむるい]$/u)?.[0] : undefined;
  const syntax = lexicalEnding ? supporting.replace('◌', lexicalEnding) : supporting;
  const letters = supporting.replace(/[\p{P}\p{Z}\s◌]/gu, '');
  const kanji = supporting.match(KANJI) ?? [];
  const demandingKanji = kanji.filter((char) => {
    const placement = JOYO_STAGE_PLACEMENT[char];
    const grade = placement?.[3];
    return grade == null || (grade > 6 && placement[2] > SECONDARY_KANJI_RANK_LIMIT);
  });
  const advanced = Array.from(syntax.matchAll(COMPLEX_CONSTRUCTION)).length;
  // In a time expression から marks a starting point, not a second clause.
  const links = Array.from(syntax.replace(/(?:あした|あさって|きょう|きのう|らいしゅう|らいげつ|らいねん|まいあさ|あさ|よる)から/gu, '◌').matchAll(CLAUSE_LINK)).length;
  const modals = Array.from(syntax.matchAll(VOICE_OR_MODAL)).length;
  const unquoted = supporting.replace(/「[^」]*」|『[^』]*』/gu, '◌');
  const sentences = unquoted.replace(/[。！？?!]+[）)]*$/u, '').match(/[。！？?!]/gu)?.length ?? 0;
  const fail = (message: string) => `Lv.${difficulty} requires ${message}.`;
  if (sentences > 0) return fail('one complete sentence');

  if (difficulty === 1) {
    if (!letters || /[^\p{Script=Hiragana}\p{Script=Katakana}ーゝゞヽヾ]/u.test(letters) || kanji.length > 0) {
      return fail('hiragana or ordinary katakana outside the target word');
    }
    if (advanced || links || modals || PREDICATE_BEFORE_PAUSE.test(syntax) || letters.length > BASIC_PREDICATE_LIMIT) {
      return fail('one short clause with a basic predicate outside the target word');
    }
  }
  if (difficulty === 2) {
    if (demandingKanji.length) return fail(`only common supporting kanji (found ${[...new Set(demandingKanji)].join('、')})`);
    if (advanced || links > 1 || modals > 2) return fail('straightforward everyday grammar and at most one light clause link');
  }
  if (difficulty === 3) {
    if (advanced || links > 2 || demandingKanji.length >= 5) return fail('everyday spoken phrasing with light clause linking');
    if (!links && !modals && !CONVERSATIONAL.test(supporting)) {
      return fail('some natural conversational phrasing, aspect, or light clause linking');
    }
  }
  if (difficulty === 4 && !advanced && !links) {
    return fail('a main predicate and a meaningful additional clause');
  }
  if (difficulty === 5 && !advanced && (links < 2 || (links < 3 && demandingKanji.length < 2))) {
    return fail('layered native syntax or a nuanced advanced construction');
  }
  return null;
}

export interface RescueCalibrationReview<T> {
  value: T;
  complete: boolean;
  feedback: string;
}

/** One content correction per successful provider request, with no client-side API retries. */
export async function requestCalibratedRescueContent<T>(
  request: (correction?: string) => Promise<string>,
  review: (text: string) => RescueCalibrationReview<T>,
  signal: AbortSignal
): Promise<RescueCalibrationReview<T>> {
  const first = review(await request());
  if (first.complete || signal.aborted) return first;
  try {
    return review(await request(first.feedback));
  } catch (error) {
    if (signal.aborted) throw error;
    return first;
  }
}
