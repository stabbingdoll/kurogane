import type { GrammarSlotRole } from '../data/livingGrammarData';
import { kanaToRomaji } from '../utils/japanese';

/**
 * Centralized 12-class Japanese Grammatical Taxonomy for Kurogane's Magnetic Word Inventory.
 * Explicitly separates grammatical class (`KumiCategory`) from contextual function (`contextualFunction`).
 */
export type KumiCategory =
  | 'noun'
  | 'time'
  | 'pronoun'
  | 'interrogative'
  | 'particle'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'conjunction'
  | 'copula_aux'
  | 'expression'
  | 'counter';

export type KumiReadingMode = 'both' | 'furi' | 'kanji';

export interface KumiClassificationContext {
  prevWord?: string;
  nextWord?: string;
  sentenceTokens?: string[];
  targetSentence?: string;
  routeId?: string;
}

export interface KumiGrammarClassification {
  category: KumiCategory;
  subcategory: string;
  contextualFunction: string;
  contextNote: string;
}

export interface KumiLexiconEntry {
  reading: string;
  meaning: string;
  roleLabel?: string;
}

export interface KumiToken {
  id: string;
  jp: string;
  reading: string;
  gloss: string;
  cat: KumiCategory;
  subcategory?: string;
  contextualFunction?: string;
  contextNote?: string;
  slotRole?: GrammarSlotRole;
  isDecoy?: boolean;
}

export interface KumiCategoryMeta {
  id: KumiCategory;
  title: string;
  shortTitle: string;
  jp: string;
  dotColor: string;
  description: string;
}

export const KUMI_CATEGORY_ORDER: readonly KumiCategory[] = [
  'pronoun',
  'interrogative',
  'time',
  'noun',
  'counter',
  'particle',
  'adjective',
  'adverb',
  'verb',
  'copula_aux',
  'conjunction',
  'expression',
] as const;

export const KUMI_CATEGORY_META: Readonly<Record<KumiCategory, KumiCategoryMeta>> = {
  noun: {
    id: 'noun',
    title: 'Nouns',
    shortTitle: 'Nouns',
    jp: '名詞',
    dotColor: '#34d399',
    description: 'People, places, objects, and abstract concepts',
  },
  time: {
    id: 'time',
    title: 'Time',
    shortTitle: 'Time',
    jp: '時間',
    dotColor: '#2dd4bf',
    description: 'Clock times, days, dates, and temporal anchors',
  },
  pronoun: {
    id: 'pronoun',
    title: 'Pronouns & Dem.',
    shortTitle: 'Pronouns',
    jp: '代名詞',
    dotColor: '#38bdf8',
    description: 'Personal pronouns and ko-so-a demonstratives',
  },
  interrogative: {
    id: 'interrogative',
    title: 'Question Words',
    shortTitle: 'Questions',
    jp: '疑問詞',
    dotColor: '#818cf8',
    description: 'Interrogative words asking what, where, when, or how much',
  },
  particle: {
    id: 'particle',
    title: 'Particles',
    shortTitle: 'Particles',
    jp: '助詞',
    dotColor: '#fbbf24',
    description: 'Grammatical markers linking words and roles',
  },
  verb: {
    id: 'verb',
    title: 'Verbs',
    shortTitle: 'Verbs',
    jp: '動詞',
    dotColor: '#fb7185',
    description: 'Actions, states, requests, and conjugated verbs',
  },
  adjective: {
    id: 'adjective',
    title: 'Adjectives',
    shortTitle: 'Adjectives',
    jp: '形容詞',
    dotColor: '#a78bfa',
    description: 'い-adjectives, な-adjectives, and prenominal modifiers',
  },
  adverb: {
    id: 'adverb',
    title: 'Adverbs',
    shortTitle: 'Adverbs',
    jp: '副詞',
    dotColor: '#60a5fa',
    description: 'Degree, manner, aspect, and hedging adverbs',
  },
  conjunction: {
    id: 'conjunction',
    title: 'Conjunctions',
    shortTitle: 'Connectors',
    jp: '接続',
    dotColor: '#a3e635',
    description: 'Clause connectors, reasons, contrasts, and transitions',
  },
  copula_aux: {
    id: 'copula_aux',
    title: 'Copulas & Aux',
    shortTitle: 'Copulas',
    jp: '助動詞',
    dotColor: '#e879f9',
    description: 'Copulas (です/だ) and auxiliary endings',
  },
  expression: {
    id: 'expression',
    title: 'Expressions',
    shortTitle: 'Expressions',
    jp: '定型表現',
    dotColor: '#fb923c',
    description: 'Greetings, polite cushions, and fixed idioms',
  },
  counter: {
    id: 'counter',
    title: 'Counters',
    shortTitle: 'Counters',
    jp: '助数詞',
    dotColor: '#facc15',
    description: 'Numbers, quantifiers, and Japanese counters',
  },
};

const PARTICLE_ROMAJI_OVERRIDES: Readonly<Record<string, string>> = {
  は: 'wa',
  へ: 'e',
  を: 'o',
  には: 'niwa',
  では: 'dewa',
  への: 'eno',
};

/**
 * Converts a Kumi token into crisp Hepburn romaji (honoring grammatical particle
 * pronunciations: は -> wa, へ -> e, を -> o) for the Kumi tile bottom line.
 */
export function formatKumiRomaji(
  jp: string,
  reading: string,
  cat?: KumiCategory
): string {
  const cleanJp = jp.trim();
  const cleanRead = reading.trim();
  if (
    (cat === 'particle' || cleanJp.length <= 2) &&
    PARTICLE_ROMAJI_OVERRIDES[cleanJp]
  ) {
    return PARTICLE_ROMAJI_OVERRIDES[cleanJp];
  }
  const source = cleanRead || cleanJp;
  return kanaToRomaji(source).toLowerCase();
}

/**
 * Computes a normalized Kumi block minimum width (at 1x zoom) driven STRICTLY by the
 * original Japanese word length, never stretched by bottom romaji or English glosses.
 */
export function computeKumiTileWidthPx(jp: string): number {
  const len = Array.from(jp.trim()).length;
  if (len <= 1) return 48;
  if (len === 2) return 74;
  if (len === 3) return 88;
  if (len === 4) return 104;
  if (len === 5) return 122;
  if (len === 6) return 140;
  return 28 + len * 17;
}

/**
 * Compact glosses for particles & endings (used when displaying compact tooltips/badges).
 */
export const COMPACT_PARTICLE_GLOSSES: Readonly<Record<string, string>> = {
  は: 'topic',
  が: 'subject',
  を: 'object',
  に: 'at / to',
  で: 'at (action)',
  へ: 'toward',
  と: 'with / and',
  や: 'and (etc.)',
  も: 'also / too',
  の: 'of / ’s',
  から: 'from / since',
  まで: 'until / to',
  までに: 'by (time)',
  より: 'than',
  か: 'question ?',
  ね: 'right?',
  よ: 'you know',
  けど: 'but / though',
  ので: 'because',
  のに: 'even though',
  なら: 'if',
  だけ: 'only',
  しか: 'only (+neg)',
  です: 'is (polite)',
  ですか: 'is it...?',
  でした: 'was (polite)',
  ます: 'do (polite)',
  ません: 'don’t',
  ました: 'did (polite)',
  ください: 'please',
  お願いします: 'please',
};

export function formatCompactTileGloss(jp: string, rawGloss: string): string {
  const cleaned = rawGloss.replace(/\s*\(trap\)\s*/gi, '').trim();
  const compactOverride = COMPACT_PARTICLE_GLOSSES[jp.trim()];
  if (compactOverride && (!cleaned || cleaned.length > 16)) {
    return compactOverride;
  }
  if (!cleaned) return compactOverride ?? '';
  const noParen = cleaned.length > 22 ? cleaned.replace(/\s*\([^)]*\)\s*/g, '').trim() : cleaned;
  if (noParen.length <= 24) return noParen;
  const firstClause = noParen.split(/[;,]/)[0].trim();
  if (firstClause.length > 0 && firstClause.length <= 24) return firstClause;
  return `${noParen.slice(0, 22).trimEnd()}…`;
}

// =============================================================================
// AUTHORITATIVE LEXICAL TABLES (Audited across 100% of all 60 Living routes)
// =============================================================================

const PRONOUN_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  これ: { sub: 'Demonstrative pronoun', fn: 'Points to an item near the speaker (“this one”)' },
  それ: { sub: 'Demonstrative pronoun', fn: 'Points to an item near the listener (“that one”)' },
  あれ: { sub: 'Demonstrative pronoun', fn: 'Points to an item away from both (“that one over there”)' },
  こちら: { sub: 'Polite demonstrative', fn: 'Polite demonstrative for “this way / this one / my side”' },
  そちら: { sub: 'Polite demonstrative', fn: 'Polite demonstrative for “that way / that one / your side”' },
  あちら: { sub: 'Polite demonstrative', fn: 'Polite demonstrative for “over there / that one”' },
  ここ: { sub: 'Locative demonstrative', fn: 'Indicates the speaker’s location (“here”)' },
  そこ: { sub: 'Locative demonstrative', fn: 'Indicates the listener’s location (“there”)' },
  あそこ: { sub: 'Locative demonstrative', fn: 'Indicates a distant location (“over there”)' },
  この: { sub: 'Prenominal demonstrative', fn: 'Modifies the following noun (“this [noun]”)' },
  その: { sub: 'Prenominal demonstrative', fn: 'Modifies the following noun (“that [noun]”)' },
  あの: { sub: 'Prenominal demonstrative', fn: 'Modifies the following noun (“that [noun] over there”)' },
  私: { sub: 'Personal pronoun', fn: 'First-person pronoun (“I / me”)' },
  わたし: { sub: 'Personal pronoun', fn: 'First-person pronoun (“I / me”)' },
  僕: { sub: 'Personal pronoun', fn: 'Casual masculine first-person pronoun (“I”)' },
  あなた: { sub: 'Personal pronoun', fn: 'Second-person pronoun (“you”)' },
  これまで: { sub: 'Temporal demonstrative', fn: 'Refers to events up to now (“so far / up to this point”)' },
  そちらへ: { sub: 'Polite demonstrative + direction', fn: 'Polite destination phrase (“toward your side”)' },
  そこで: { sub: 'Locative demonstrative + particle', fn: 'Marks action happening at that spot (“there”)' },
};

const INTERROGATIVE_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  いくら: { sub: 'Price interrogative', fn: 'Asks the price or cost (“how much?”)' },
  どこ: { sub: 'Place interrogative', fn: 'Asks for a location (“where?”)' },
  どちら: { sub: 'Polite choice / place interrogative', fn: 'Polite “which / where?”' },
  どれ: { sub: 'Choice interrogative', fn: 'Asks “which one?” among three or more items' },
  何: { sub: 'General interrogative', fn: 'Asks “what?”' },
  なに: { sub: 'General interrogative', fn: 'Asks “what?”' },
  なん: { sub: 'General interrogative', fn: 'Asks “what?” before counters or copula' },
  いつ: { sub: 'Time interrogative', fn: 'Asks “when?”' },
  何時: { sub: 'Time interrogative', fn: 'Asks “what o’clock / what time?”' },
  何名様: { sub: 'Polite counter interrogative', fn: 'Hospitality question asking “how many guests?”' },
  どう: { sub: 'Manner interrogative', fn: 'Asks “how / in what way?”' },
  なぜ: { sub: 'Reason interrogative', fn: 'Asks “why?”' },
  誰: { sub: 'Person interrogative', fn: 'Asks “who?”' },
  だれ: { sub: 'Person interrogative', fn: 'Asks “who?”' },
  どの: { sub: 'Prenominal interrogative', fn: 'Modifies a noun to ask “which [noun]?”' },
};

const PARTICLE_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  は: { sub: 'Topic particle', fn: 'Marks the sentence topic (“as for…”)' },
  が: { sub: 'Subject particle', fn: 'Identifies the grammatical subject or new focus' },
  を: { sub: 'Object particle', fn: 'Marks the direct object of a transitive verb' },
  に: { sub: 'Target / time / existence particle', fn: 'Pins an exact time, destination, or location of existence' },
  で: { sub: 'Location-of-action / means particle', fn: 'Marks where an action happens or the means used' },
  へ: { sub: 'Direction particle', fn: 'Marks movement direction (“toward…”)' },
  と: { sub: 'Comitative / quotation particle', fn: 'Links partners (“with”), nouns (“and”), or quotes (“that…”)' },
  や: { sub: 'Non-exhaustive listing particle', fn: 'Lists example items (“and things like…”)' },
  も: { sub: 'Inclusive particle', fn: 'Adds inclusion (“also / too”)' },
  の: { sub: 'Possessive / linking particle', fn: 'Links nouns (“of / ’s”) or nominalizes a phrase' },
  から: { sub: 'Starting-point particle', fn: 'Marks starting point in time or space (“from…”)' },
  まで: { sub: 'Endpoint particle', fn: 'Marks a continuous endpoint (“until / up to…”)' },
  までに: { sub: 'Deadline particle', fn: 'Marks a one-shot completion deadline (“by…”)' },
  より: { sub: 'Comparison particle', fn: 'Marks the baseline of comparison (“than…”)' },
  ほど: { sub: 'Extent particle', fn: 'Marks degree or extent (“as much as / to the extent of”)' },
  だけ: { sub: 'Limiting particle', fn: 'Restricts scope (“only / just”)' },
  しか: { sub: 'Negative limiting particle', fn: 'Restricts scope with a negative verb (“nothing but / only”)' },
  か: { sub: 'Question particle', fn: 'Turns a statement into a polite question (“?”)' },
  ね: { sub: 'Sentence-final particle', fn: 'Seeks shared agreement or softens tone (“right?”)' },
  よ: { sub: 'Sentence-final particle', fn: 'Shares new info or gentle emphasis (“you know”)' },
  な: { sub: 'Adnominal / final particle', fn: 'Links a な-adjective to a noun or adds reflective tone' },
  には: { sub: 'Compound particle', fn: 'Combines target/location に with topic/contrast は' },
  では: { sub: 'Compound particle', fn: 'Combines location/context で with topic/contrast は' },
  にも: { sub: 'Compound particle', fn: 'Combines target/location に with inclusive も' },
  でも: { sub: 'Compound particle', fn: 'Marks “even / or something” (or sentence-initial “but”)' },
  への: { sub: 'Compound particle', fn: 'Links direction へ to a following noun (“toward…”)' },
  とも: { sub: 'Emphatic / inclusive particle', fn: 'Adds inclusive emphasis (“along with / indeed”)' },
  って: { sub: 'Casual quotation particle', fn: 'Colloquial quotation or topic marker' },
};

const EXPRESSION_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  はじめまして: { sub: 'Opening greeting', fn: 'First-time greeting (“nice to meet you”)' },
  おはようございます: { sub: 'Polite morning greeting', fn: 'Polite “good morning”' },
  こんにちは: { sub: 'Daytime greeting', fn: 'Standard “hello / good afternoon”' },
  こんばんは: { sub: 'Evening greeting', fn: 'Standard “good evening”' },
  いらっしゃいませ: { sub: 'Hospitality greeting', fn: 'Staff welcome at a shop or restaurant (“welcome”)' },
  お探しですか: { sub: 'Polite shop inquiry', fn: 'Staff question asking “are you looking for something?”' },
  よろしく: { sub: 'Polite closing stem', fn: 'Goodwill greeting stem paired with お願いします' },
  お願いします: { sub: 'Polite request expression', fn: 'Polite formula for requests or closing greetings' },
  お願いいたします: { sub: 'Humble request expression', fn: 'Extra-humble business formula paired with よろしく' },
  よろしくお願いします: { sub: 'Complete polite greeting', fn: 'Complete standard closing / self-introduction phrase' },
  よろしくお願いいたします: { sub: 'Complete formal closing', fn: 'Complete formal business email/meeting closing phrase' },
  ありがとう: { sub: 'Gratitude expression', fn: 'Casual thanks (pairs with ございます for polite thanks)' },
  ありがとうございます: { sub: 'Polite gratitude expression', fn: 'Complete polite expression of thanks' },
  すみません: { sub: 'Polite excuse / apology', fn: 'Polite “excuse me / sorry / thank you”' },
  ごめん: { sub: 'Casual apology', fn: 'Friendly casual “sorry”' },
  ごめんね: { sub: 'Casual apology', fn: 'Warm casual “sorry”' },
  ごめんなさい: { sub: 'Polite apology', fn: 'Standard spoken apology (“I’m sorry”)' },
  失礼します: { sub: 'Formal etiquette phrase', fn: 'Polite phrase when entering, leaving, or interrupting' },
  はい: { sub: 'Affirmative response', fn: 'Polite “yes / understood”' },
  いいえ: { sub: 'Negative response', fn: 'Polite “no”' },
  承知しました: { sub: 'Formal acknowledgment', fn: 'Business acknowledgment (“understood / certainly”)' },
  お手数ですが: { sub: 'Humble cushion expression', fn: 'Polite opener before a request (“sorry for the trouble, but…”)' },
  恐縮ですが: { sub: 'Formal humble cushion', fn: 'Formal business softener before asking or declining' },
  いかがでしょうか: { sub: 'Polite proposal formula', fn: 'Respectful way to ask “how would this suit you?”' },
  いくらですか: { sub: 'Complete polite question expression', fn: 'Complete shop formula asking “how much is it?”' },
  どこですか: { sub: 'Complete polite question expression', fn: 'Complete navigation formula asking “where is it?”' },
  一長一短: { sub: 'Four-character idiom (四字熟語)', fn: 'Idiomatic noun-expression meaning “pros and cons”' },
  一長一短あるので: { sub: 'Idiomatic causal clause', fn: '“Since there are both pros and cons…”' },
  一理ありますが: { sub: 'Diplomatic concession phrase', fn: 'Acknowledges merit before raising a counterpoint' },
  ご多忙: { sub: 'Formal epistolary courtesy', fn: 'Honorific reference to someone’s busy schedule' },
  お疲れ様: { sub: 'Workplace appreciation', fn: 'Standard appreciation greeting (“good work”)' },
};

const COPULA_AUX_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  です: { sub: 'Polite copula', fn: 'Polite copula ending a noun or な-adjective predicate' },
  でした: { sub: 'Past polite copula', fn: 'Past-tense polite copula (“was”)' },
  ですか: { sub: 'Polite copula + question', fn: 'Polite question ending (“is it…?”)' },
  ですよ: { sub: 'Polite copula + emphasis', fn: 'Polite statement sharing helpful or new info' },
  ですね: { sub: 'Polite copula + agreement', fn: 'Polite statement inviting shared agreement (“isn’t it?”)' },
  でしょうか: { sub: 'Polite presumptive copula', fn: 'Soft, respectful polite question ending (“might it be…?”)' },
  でしょう: { sub: 'Polite presumptive copula', fn: 'Polite supposition (“probably / right?”)' },
  だ: { sub: 'Plain copula', fn: 'Plain-form copula (“is”)' },
  だよ: { sub: 'Plain copula + particle', fn: 'Casual assertive copula ending' },
  だね: { sub: 'Plain copula + particle', fn: 'Casual collaborative copula ending' },
  んです: { sub: 'Explanatory polite copula (のです)', fn: 'Adds warm explanatory context in polite speech' },
  んだ: { sub: 'Explanatory copula (のだ)', fn: 'Adds explanatory nuance in casual speech' },
  ます: { sub: 'Polite verb auxiliary', fn: 'Attaches to verb stems for polite non-past speech' },
  ますか: { sub: 'Polite verb auxiliary + question', fn: 'Polite non-past verb question ending' },
  ますよ: { sub: 'Polite verb auxiliary + emphasis', fn: 'Polite verb ending with warm reassurance' },
  ません: { sub: 'Negative polite auxiliary', fn: 'Polite negative verb ending' },
  ました: { sub: 'Past polite auxiliary', fn: 'Polite past verb ending' },
  ましょう: { sub: 'Volitional polite auxiliary', fn: 'Polite “let’s…” / “shall we…” ending' },
  ございます: { sub: 'Polite humble auxiliary', fn: 'Elevates expressions like ありがとう to full politeness' },
  いたします: { sub: 'Humble auxiliary verb', fn: 'Humble equivalent of します in formal business Japanese' },
  します: { sub: 'Polite auxiliary verb (する)', fn: 'Standard polite auxiliary attaching to verbal nouns' },
  らしい: { sub: 'Hearsay / inference auxiliary', fn: 'Marks hearsay or impression (“I heard / seems like”)' },
  らしいよ: { sub: 'Hearsay auxiliary + particle', fn: 'Casual hearsay (“I heard that…”)' },
  そうだ: { sub: 'Evidential auxiliary', fn: 'Marks visual appearance (“looks about to…”)' },
  そうです: { sub: 'Polite evidential auxiliary', fn: 'Polite appearance or hearsay ending' },
  ておく: { sub: 'Preparatory auxiliary', fn: 'Attaches to て-form for doing something in advance' },
  おく: { sub: 'Preparatory auxiliary', fn: 'Auxiliary after て-form meaning “do in advance”' },
  てみる: { sub: 'Trial auxiliary', fn: 'Attaches to て-form meaning “try doing…”' },
  みる: { sub: 'Trial auxiliary', fn: 'Auxiliary after て-form meaning “try doing and see”' },
  してみよう: { sub: 'Volitional trial auxiliary', fn: '“Let’s try doing…”' },
  てしまった: { sub: 'Regret / completion auxiliary', fn: 'Marks unintended action or full completion' },
  しまった: { sub: 'Regret / completion auxiliary', fn: 'Auxiliary after て-form expressing regret or completion' },
  いただけます: { sub: 'Humble receiving auxiliary', fn: 'Very polite “could you kindly do…” after て-form' },
  いただけますか: { sub: 'Humble request auxiliary', fn: 'Very polite question “could you kindly…?”' },
  もらえます: { sub: 'Benefactive potential auxiliary', fn: 'Polite “could you do… for me” after て-form' },
  てもらえます: { sub: 'Benefactive potential auxiliary', fn: 'Polite receiving-favor auxiliary (“could you…”)' },
  してもらえます: { sub: 'Benefactive potential auxiliary', fn: 'Polite “could you do [noun] for me”' },
  くれて: { sub: 'Benefactive giving auxiliary', fn: 'Marks someone kindly doing something for you' },
  あげて: { sub: 'Benefactive outward auxiliary', fn: 'Marks doing something for someone else (opposite direction from くれて)' },
  てもいい: { sub: 'Permission auxiliary', fn: 'Asks or grants permission (“may I / it’s fine to”)' },
  してもいい: { sub: 'Permission auxiliary', fn: '“May I do [noun]?”' },
  でもいい: { sub: 'Concessive acceptability auxiliary', fn: '“Would [noun] also be okay?”' },
  でもいいですか: { sub: 'Polite acceptability auxiliary', fn: 'Polite “would [noun] also work?”' },
  にする: { sub: 'Decision construction', fn: 'Expresses choosing an option (“I’ll go with…”)' },
  にしよう: { sub: 'Volitional decision construction', fn: 'Suggests deciding on an option (“let’s go with…”)' },
  にした: { sub: 'Past decision construction', fn: 'Expresses a deliberate past choice (“decided on…”)' },
  にしている: { sub: 'Habitual decision auxiliary', fn: 'Marks an intentional personal habit or rule (“make it a rule to…”)' },
  をする: { sub: 'Action construction', fn: 'Performs an activity (contrasts with にする for choices)' },
  になっている: { sub: 'Resultant state auxiliary', fn: 'Describes a rule, schedule, or current status' },
  になった: { sub: 'Past change-of-state auxiliary', fn: 'Expresses an external change of state (“became / turned into”)' },
  になりました: { sub: 'Change-of-state ending', fn: 'Polite “has changed / become…”' },
  になりそう: { sub: 'Approaching-state auxiliary', fn: '“Looks likely to become…”' },
  になりそうだよ: { sub: 'Approaching-state auxiliary', fn: 'Casual “looks like it’ll become…”' },
  いただき: { sub: 'Humble receiving auxiliary', fn: 'Humble stem linking to ありがとうございます' },
  されて: { sub: 'Passive auxiliary (て-form)', fn: 'Passive voice link (“is [verb]-ed and…”)' },
  せず: { sub: 'Formal negative auxiliary', fn: 'Written/formal “without doing…”' },
  ままにせず: { sub: 'Formal negative state auxiliary', fn: '“Without leaving it as-is”' },
  という: { sub: 'Appositive quotation phrase', fn: 'Links a quote or definition to a noun (“called / that”)' },
  たい: { sub: 'Desiderative auxiliary', fn: 'Expresses desire (“want to…”)' },
};

const CONJUNCTION_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  ので: { sub: 'Causal connector', fn: 'Soft, objective “because / so” linking clauses' },
  のに: { sub: 'Contrastive connector', fn: 'Expresses unexpected contrast (“even though / despite”)' },
  けど: { sub: 'Contrastive / softening connector', fn: 'Links clauses with “but” or softens a lead-in' },
  けれど: { sub: 'Polite contrastive connector', fn: 'Polite “but / although”' },
  のですが: { sub: 'Polite lead-in connector', fn: 'Softly introduces a delicate request or situation' },
  一方で: { sub: 'Contrastive discourse connector', fn: 'Balances two sides (“on the other hand / while”)' },
  でも: { sub: 'Contrastive conjunction', fn: '“But / however” at clause start' },
  しかし: { sub: 'Formal contrastive conjunction', fn: 'Formal “however / nevertheless”' },
  じゃあ: { sub: 'Conversational transition', fn: 'Casual “well then / in that case”' },
  言い換えると: { sub: 'Paraphrase connector', fn: 'Introduces a clearer restatement (“in other words”)' },
  要するに: { sub: 'Summary connector', fn: 'Distills the core takeaway (“in short / basically”)' },
  のため: { sub: 'Formal causal connector', fn: 'Formal “due to / because of”' },
  ため: { sub: 'Causal noun-connector', fn: 'Marks formal cause or purpose (“due to / for”)' },
  により: { sub: 'Formal causal connector', fn: 'Written/official “due to / by means of”' },
  ながら: { sub: 'Simultaneous action connector', fn: 'Marks doing two actions at once (“while…”)' },
  ても: { sub: 'Concessive connector', fn: 'Marks “even if / even though”' },
  からこそ: { sub: 'Emphatic causal connector', fn: '“Precisely because…”' },
};

const ADVERB_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  もう: { sub: 'Temporal aspect adverb', fn: '“Already” (with affirmative) or “no longer” (with negative)' },
  まだ: { sub: 'Temporal aspect adverb', fn: '“Still / not yet”' },
  すぐ: { sub: 'Temporal immediacy adverb', fn: '“Right away / immediately”' },
  少し: { sub: 'Quantity / hedge adverb', fn: '“A little / a moment” (also softens requests)' },
  ちょっと: { sub: 'Casual hedge / degree adverb', fn: '“A bit / a moment” (softens tone)' },
  もっと: { sub: 'Comparative degree adverb', fn: '“More / even more”' },
  とても: { sub: 'Intensifying adverb', fn: '“Very”' },
  すごく: { sub: 'Casual intensifying adverb', fn: '“Really / super”' },
  大変: { sub: 'Formal intensifying adverb', fn: 'Formal “very / greatly”' },
  ゆっくり: { sub: 'Manner adverb', fn: '“Slowly / at ease”' },
  一緒に: { sub: 'Manner adverb', fn: '“Together”' },
  別々: { sub: 'Manner adverb', fn: '“Separately”' },
  事前に: { sub: 'Temporal manner adverb', fn: '“In advance / beforehand”' },
  丁寧に: { sub: 'Manner adverb', fn: '“Carefully / politely / thoroughly”' },
  簡潔に: { sub: 'Manner adverb', fn: '“Concisely / briefly”' },
  冷静に: { sub: 'Manner adverb', fn: '“Calmly / cool-headedly”' },
  うっかり: { sub: 'Manner adverb', fn: '“Carelessly / inadvertently”' },
  引き続き: { sub: 'Formal continuity adverb', fn: 'Business “continuing onward / going forward”' },
  今後とも: { sub: 'Formal temporal adverb', fn: 'Formal business “from now on / going forward as well”' },
  念のため: { sub: 'Hedging adverbial phrase', fn: '“Just in case / to be certain”' },
  一番: { sub: 'Superlative adverb', fn: '“Most / number one”' },
  全部: { sub: 'Quantifying adverb', fn: '“All / everything”' },
  ぜひ: { sub: 'Emphatic adverb', fn: '“By all means / definitely”' },
  一応: { sub: 'Hedging adverb', fn: '“Just in case / tentatively”' },
  思ったほど: { sub: 'Degree adverbial phrase', fn: '“As much as I thought” (usually with negative)' },
  思ったより: { sub: 'Comparative adverbial phrase', fn: '“More than I thought” (used with affirmative predicates)' },
  そのまま: { sub: 'Manner adverb', fn: '“Just as it is”' },
};

const TIME_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  今: { sub: 'Relative time', fn: 'Anchors the sentence in the present (“now”)' },
  今日: { sub: 'Relative time', fn: 'Temporal anchor (“today”)' },
  明日: { sub: 'Relative time', fn: 'Temporal anchor (“tomorrow”)' },
  昨日: { sub: 'Relative time', fn: 'Temporal anchor (“yesterday”)' },
  今後: { sub: 'Relative time', fn: 'Formal temporal anchor (“from now on / hereafter”)' },
  週末: { sub: 'Relative time', fn: 'Temporal period (“weekend”)' },
  来週: { sub: 'Relative time', fn: 'Temporal period (“next week”)' },
  今夜: { sub: 'Relative time', fn: 'Temporal anchor (“tonight”)' },
  毎朝: { sub: 'Recurring time', fn: 'Recurring temporal anchor (“every morning”)' },
  月曜日: { sub: 'Day of week', fn: 'Calendar day (“Monday”)' },
  火曜日: { sub: 'Day of week', fn: 'Calendar day (“Tuesday”)' },
  水曜日: { sub: 'Day of week', fn: 'Calendar day (“Wednesday”)' },
  木曜日: { sub: 'Day of week', fn: 'Calendar day (“Thursday”)' },
  金曜日: { sub: 'Day of week', fn: 'Calendar day (“Friday”)' },
  土曜日: { sub: 'Day of week', fn: 'Calendar day (“Saturday”)' },
  日曜日: { sub: 'Day of week', fn: 'Calendar day (“Sunday”)' },
  午前: { sub: 'Time-of-day noun', fn: 'Morning / a.m. time frame' },
  午後: { sub: 'Time-of-day noun', fn: 'Afternoon / p.m. time frame' },
  時間: { sub: 'Time noun', fn: 'General time or duration' },
  お時間: { sub: 'Honorific time noun', fn: 'Polite reference to someone’s time' },
  営業時間: { sub: 'Time noun', fn: 'Opening / business hours' },
  期限: { sub: 'Time noun', fn: 'Deadline or time limit' },
  返却期限: { sub: 'Time noun', fn: 'Return due date / deadline' },
  日程: { sub: 'Schedule noun', fn: 'Date / schedule' },
  一週間: { sub: 'Duration noun', fn: 'Duration of one week' },
  午後二時: { sub: 'Clock time (〜時)', fn: 'Exact clock time (2:00 p.m.)' },
  午後三時: { sub: 'Clock time (〜時)', fn: 'Exact clock time (3:00 p.m.)' },
  午後九時: { sub: 'Clock time (〜時)', fn: 'Exact clock time (9:00 p.m.)' },
  四時半: { sub: 'Clock time (〜時)', fn: 'Exact clock time (4:30)' },
  五時半: { sub: 'Clock time (〜時)', fn: 'Exact clock time (5:30)' },
};

const COUNTER_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  一つ: { sub: 'General counter (〜つ)', fn: 'Counts one general item' },
  二つ: { sub: 'General counter (〜つ)', fn: 'Counts two general items' },
  三つ: { sub: 'General counter (〜つ)', fn: 'Counts three general items' },
  一口: { sub: 'Portion counter (〜口)', fn: 'Counts one bite or sip' },
  一人: { sub: 'People counter (〜人)', fn: 'Counts one person' },
  二人: { sub: 'People counter (〜人)', fn: 'Counts two people' },
  三人: { sub: 'People counter (〜人)', fn: 'Counts three people' },
  二名: { sub: 'Formal people counter (〜名)', fn: 'Polite hospitality counter for two guests' },
  一枚: { sub: 'Flat-object counter (〜枚)', fn: 'Counts one flat item (ticket, sheet)' },
  二枚: { sub: 'Flat-object counter (〜枚)', fn: 'Counts two flat items' },
  三枚: { sub: 'Flat-object counter (〜枚)', fn: 'Counts three flat items' },
  五分: { sub: 'Duration counter (〜分)', fn: 'Measures five minutes' },
  十分: { sub: 'Duration counter (〜分)', fn: 'Measures ten minutes' },
  三十分: { sub: 'Duration counter (〜分)', fn: 'Measures thirty minutes' },
  三行: { sub: 'Line counter (〜行)', fn: 'Counts three lines of text' },
  一度: { sub: 'Frequency counter (〜度)', fn: 'Counts once / one time' },
  第一: { sub: 'Ordinal prefix', fn: 'Marks ordinal “first”' },
  第一話: { sub: 'Episode counter (〜話)', fn: 'Marks Episode 1' },
  半分: { sub: 'Quantifier / fraction', fn: 'Marks half an amount' },
  三百円: { sub: 'Currency counter (〜円)', fn: '300 yen' },
  五百円: { sub: 'Currency counter (〜円)', fn: '500 yen' },
  千円: { sub: 'Currency counter (〜円)', fn: '1,000 yen' },
  円: { sub: 'Currency counter suffix (〜円)', fn: 'Japanese yen currency counter' },
  枚: { sub: 'Flat-object counter suffix (〜枚)', fn: 'Counts thin flat items (tickets, sheets)' },
  人: { sub: 'People counter suffix (〜人)', fn: 'Counts people' },
  名: { sub: 'Polite people counter suffix (〜名)', fn: 'Formal hospitality counter for guests' },
  個: { sub: 'Small-item counter suffix (〜個)', fn: 'Counts small compact objects' },
  本: { sub: 'Cylindrical counter suffix (〜本)', fn: 'Counts long slender items (pens, bottles)' },
  分: { sub: 'Minute counter suffix (〜分)', fn: 'Counts minutes of duration' },
};

const ADJECTIVE_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  冷たい: { sub: 'い-adjective', fn: 'Describes something cold to the touch' },
  温かい: { sub: 'い-adjective', fn: 'Describes something warm/hot (drink, food)' },
  熱い: { sub: 'い-adjective', fn: 'Describes something hot to the touch' },
  辛い: { sub: 'い-adjective', fn: 'Describes spicy flavor' },
  甘い: { sub: 'い-adjective', fn: 'Describes sweet flavor' },
  赤い: { sub: 'い-adjective', fn: 'Color adjective (“red”)' },
  黒い: { sub: 'い-adjective', fn: 'Color adjective (“black”)' },
  青い: { sub: 'い-adjective', fn: 'Color adjective (“blue”)' },
  白い: { sub: 'い-adjective', fn: 'Color adjective (“white”)' },
  茶色い: { sub: 'い-adjective', fn: 'Color adjective (“brown”)' },
  大きい: { sub: 'い-adjective', fn: 'Size adjective (“big / larger”)' },
  小さい: { sub: 'い-adjective', fn: 'Size adjective (“small / smaller”)' },
  長い: { sub: 'い-adjective', fn: 'Length adjective (“long”)' },
  短い: { sub: 'い-adjective', fn: 'Length adjective (“short”)' },
  痛い: { sub: 'い-adjective', fn: 'Physical sensation (“painful / hurts”)' },
  欲しい: { sub: 'い-adjective', fn: 'Desire adjective (“want [object]”)' },
  難しい: { sub: 'い-adjective', fn: 'Evaluative adjective (“difficult”)' },
  難しくない: { sub: 'Negative い-adjective', fn: 'Negative form (“not difficult”)' },
  難しくなく: { sub: 'Adverbial negative い-adjective', fn: 'Connective negative (“not difficult, and…”)' },
  美味しい: { sub: 'い-adjective', fn: 'Taste adjective (“delicious”)' },
  新しい: { sub: 'い-adjective', fn: 'Descriptive adjective (“new”)' },
  お忙しい: { sub: 'Respectful い-adjective', fn: 'Polite honorific “busy”' },
  時間通り: { sub: 'Temporal quality modifier', fn: '“Right on time / punctual”' },
  忙しい: { sub: 'い-adjective', fn: 'State adjective (“busy”)' },
  楽しい: { sub: 'い-adjective', fn: 'Emotion adjective (“fun / enjoyable”)' },
  楽しかった: { sub: 'Past い-adjective', fn: 'Past tense (“was fun”)' },
  楽しかったです: { sub: 'Polite past い-adjective', fn: 'Polite past (“it was fun”)' },
  高い: { sub: 'い-adjective', fn: 'Degree/cost adjective (“high / expensive”)' },
  高かった: { sub: 'Past い-adjective', fn: 'Past tense (“was high”)' },
  すごかった: { sub: 'Past い-adjective', fn: 'Casual past (“was amazing”)' },
  素晴らしくて: { sub: 'Te-form い-adjective', fn: 'Connective “wonderful, and…”' },
  分かりやすい: { sub: 'Compound い-adjective', fn: '“Easy to understand”' },
  よろしい: { sub: 'Polite い-adjective', fn: 'Honorific equivalent of いい (“acceptable / fine”)' },
  いい: { sub: 'い-adjective', fn: '“Good / fine”' },
  居心地がいい: { sub: 'Adjectival predicate', fn: '“Cozy / comfortable to be in”' },
  静か: { sub: 'な-adjective', fn: '“Quiet / peaceful”' },
  苦手: { sub: 'な-adjective', fn: '“Not good with / not fond of”' },
  大丈夫: { sub: 'な-adjective', fn: '“Fine / okay / no need”' },
  必要: { sub: 'な-adjective', fn: '“Necessary / needed”' },
  丁寧: { sub: 'な-adjective', fn: '“Polite / careful”' },
  確実: { sub: 'な-adjective', fn: '“Reliable / certain”' },
  簡潔: { sub: 'な-adjective', fn: '“Concise / brief”' },
  明確: { sub: 'な-adjective', fn: '“Clear / unambiguous”' },
  曖昧: { sub: 'な-adjective', fn: '“Vague / ambiguous”' },
  冷静: { sub: 'な-adjective', fn: '“Calm / composed”' },
  確か: { sub: 'な-adjective', fn: '“Certain / solid”' },
  確かな: { sub: 'Prenominal な-adjective', fn: 'Modifies a noun (“solid / unmistakable”)' },
  現実的: { sub: 'な-adjective', fn: '“Realistic / practical”' },
  現実的な: { sub: 'Prenominal な-adjective', fn: 'Modifies a noun (“realistic / practical”)' },
  長期的: { sub: 'な-adjective', fn: '“Long-term”' },
  長期的な: { sub: 'Prenominal な-adjective', fn: 'Modifies a noun (“long-term”)' },
  見事: { sub: 'な-adjective', fn: '“Splendid / masterful”' },
  手頃: { sub: 'な-adjective', fn: '“Reasonable / approachable”' },
  自然: { sub: 'な-adjective', fn: '“Natural”' },
  急な: { sub: 'Prenominal な-adjective', fn: 'Modifies a noun (“sudden / urgent”)' },
  別の: { sub: 'Prenominal modifier', fn: 'Modifies a noun (“another / different”)' },
  小さな: { sub: 'Prenominal modifier (連体詞)', fn: 'Modifies a noun (“small / subtle”)' },
  大きな: { sub: 'Prenominal modifier (連体詞)', fn: 'Modifies a noun (“large / major”)' },
};

const VERB_LEXICON: Readonly<Record<string, { sub: string; fn: string }>> = {
  いる: { sub: 'Existence verb (animate)', fn: 'Expresses animate existence at a place (“be at…”)' },
  いるよ: { sub: 'Existence verb + particle', fn: 'Friendly statement of location (“I’m at…”)' },
  ある: { sub: 'Existence verb (inanimate)', fn: 'Expresses existence or possession (“there is / have”)' },
  あります: { sub: 'Polite existence verb', fn: 'Polite inanimate existence (“there is / have”)' },
  います: { sub: 'Polite existence verb (animate)', fn: 'Polite animate existence' },
  待つ: { sub: 'Dictionary verb', fn: 'Plain verb “wait”' },
  待ってる: { sub: 'Progressive verb (casual)', fn: 'Casual ongoing state (“waiting”)' },
  着く: { sub: 'Dictionary verb', fn: 'Plain verb “arrive”' },
  着いたら: { sub: 'Conditional verb (〜たら)', fn: 'Temporal condition (“when / once you arrive”)' },
  会う: { sub: 'Dictionary verb', fn: 'Plain verb “meet”' },
  会おう: { sub: 'Volitional verb', fn: 'Casual invitation (“let’s meet”)' },
  会わない: { sub: 'Negative invitation verb', fn: 'Casual “want to meet?”' },
  会いません: { sub: 'Polite negative verb', fn: 'Pairs with か for polite “shall we meet?”' },
  会いませんか: { sub: 'Polite invitation verb', fn: 'Polite “shall we meet?”' },
  連絡して: { sub: 'Te-form request verb', fn: 'Casual request (“message / contact me”)' },
  連絡する: { sub: 'Dictionary する-verb', fn: 'Promise/statement (“I’ll contact you”)' },
  ご連絡します: { sub: 'Humble polite verb', fn: 'Polite promise (“I will contact you”)' },
  遅れる: { sub: 'Dictionary verb', fn: 'Plain verb “be late”' },
  遅れた: { sub: 'Past verb', fn: 'Plain past (“was late”)' },
  遅れて: { sub: 'Te-form verb', fn: 'Te-form “being late” (links to しまった / いる)' },
  遅れてる: { sub: 'Progressive verb (casual)', fn: 'Casual ongoing state (“is running late”)' },
  遅れている: { sub: 'Progressive verb', fn: 'Ongoing state (“is delayed / running late”)' },
  決めた: { sub: 'Past verb', fn: 'Casual “I’ve decided”' },
  注文する: { sub: 'Dictionary する-verb', fn: '“Place an order”' },
  入れて: { sub: 'Te-form verb', fn: '“Put in / add” (links to ください or casual request)' },
  分けよう: { sub: 'Volitional verb', fn: '“Let’s split / share”' },
  買おう: { sub: 'Volitional verb', fn: '“Let’s buy”' },
  買った: { sub: 'Past verb', fn: 'Plain past (“bought”)' },
  食べよう: { sub: 'Volitional verb', fn: '“Let’s eat”' },
  食べた: { sub: 'Past verb', fn: 'Plain past (“ate”)' },
  食べたい: { sub: 'Desiderative verb', fn: '“Want to eat”' },
  買って: { sub: 'Te-form verb', fn: '“Buy (for me / and…)”' },
  撮る: { sub: 'Dictionary verb', fn: '“Take a photo / film”' },
  撮って: { sub: 'Te-form verb', fn: '“Take a photo (and / please)”' },
  撮ってもいい: { sub: 'Permission verb phrase', fn: '“May I take a photo?”' },
  送る: { sub: 'Dictionary verb', fn: '“Send”' },
  送って: { sub: 'Te-form verb', fn: '“Send (for me / and…)”' },
  載せてもいい: { sub: 'Permission verb phrase', fn: '“May I post it?”' },
  載せないで: { sub: 'Negative request verb', fn: '“Please don’t post it”' },
  映さないで: { sub: 'Negative request verb', fn: '“Please keep out of frame”' },
  借りる: { sub: 'Dictionary verb', fn: 'Plain verb “borrow”' },
  借りてもいい: { sub: 'Permission verb phrase', fn: '“May I borrow it?”' },
  返す: { sub: 'Dictionary verb', fn: '“Return / give back”' },
  返した: { sub: 'Past verb', fn: 'Plain past (“returned”)' },
  持ってる: { sub: 'Resultant state verb', fn: '“Have it with me”' },
  貸して: { sub: 'Te-form verb', fn: '“Lend it to me”' },
  止む: { sub: 'Dictionary verb', fn: '“Rain stops”' },
  濡れた: { sub: 'Past verb', fn: '“Got wet”' },
  走る: { sub: 'Dictionary verb', fn: '“Run”' },
  しよう: { sub: 'Volitional verb (する)', fn: '“Let’s do…”' },
  する: { sub: 'Dictionary verb', fn: '“Do”' },
  して: { sub: 'Te-form verb (する)', fn: 'Te-form of する connecting to next verb/auxiliary' },
  している: { sub: 'Progressive verb (する)', fn: 'Ongoing or resultant state (“is doing / have done”)' },
  した: { sub: 'Past verb (する)', fn: 'Past tense of する' },
  しました: { sub: 'Polite past verb', fn: 'Polite past of する (“did”)' },
  しています: { sub: 'Polite progressive verb', fn: 'Polite ongoing/resultant state' },
  しましょう: { sub: 'Polite volitional verb', fn: 'Polite “let’s do”' },
  なった: { sub: 'Past verb (なる)', fn: 'Plain past (“became / turned into”)' },
  お探し: { sub: 'Respectful verb stem (お〜)', fn: 'Polite verb stem for “looking for”' },
  切れそう: { sub: 'Compound verb phrase', fn: '“About to run out”' },
  終わったら: { sub: 'Conditional verb (〜たら)', fn: '“Once it finishes”' },
  使ってもいい: { sub: 'Permission verb phrase', fn: '“May I use it?”' },
  探してる: { sub: 'Progressive verb (casual)', fn: '“Looking for…”' },
  空いてる: { sub: 'Resultant state verb', fn: '“Is open / unoccupied”' },
  空いたら: { sub: 'Conditional verb (〜たら)', fn: '“When it frees up”' },
  教える: { sub: 'Dictionary verb', fn: 'Plain verb “tell / teach”' },
  教えて: { sub: 'Te-form verb', fn: '“Tell / let me know”' },
  教えてくれて: { sub: 'Te-form benefactive verb', fn: '“For kindly telling me”' },
  乾いた: { sub: 'Past verb', fn: '“Has dried”' },
  乗り換えます: { sub: 'Polite compound verb', fn: '“Transfer / change trains”' },
  乗ります: { sub: 'Polite verb', fn: '“Board / ride”' },
  降ります: { sub: 'Polite verb', fn: '“Get off a vehicle”' },
  忘れました: { sub: 'Polite past verb', fn: '“Left behind / forgot”' },
  置きました: { sub: 'Polite past verb', fn: '“Placed / put down”' },
  伺います: { sub: 'Humble polite verb (謙譲語)', fn: 'Humble “I will visit / come by”' },
  いらっしゃいます: { sub: 'Respectful polite verb (尊敬語)', fn: 'Respectful “someone honored comes / is here”' },
  持って行きます: { sub: 'Polite compound verb', fn: '“Will bring it over”' },
  持参します: { sub: 'Formal polite する-verb', fn: 'Formal “will bring along with me”' },
  受け取ります: { sub: 'Polite compound verb', fn: '“Will pick up / collect”' },
  いりません: { sub: 'Polite negative verb', fn: '“Don’t need it”' },
  いります: { sub: 'Polite verb', fn: '“Need it”' },
  開いています: { sub: 'Polite state verb', fn: '“Is open”' },
  空いています: { sub: 'Polite state verb', fn: '“Is available / free”' },
  払えます: { sub: 'Polite potential verb', fn: '“Can pay”' },
  払います: { sub: 'Polite verb', fn: '“Will pay”' },
  使えます: { sub: 'Polite potential verb', fn: '“Can use”' },
  使います: { sub: 'Polite verb', fn: '“Will use”' },
  できます: { sub: 'Polite potential verb', fn: '“Can do / is possible”' },
  見ました: { sub: 'Polite past verb', fn: '“Watched / saw”' },
  見て: { sub: 'Te-form verb', fn: '“Look / check”' },
  預けられます: { sub: 'Polite potential verb', fn: '“Can leave/store (with someone)”' },
  預かれます: { sub: 'Polite potential verb', fn: '“Can hold (for someone)”' },
  預かって: { sub: 'Te-form verb', fn: '“Hold / look after”' },
  預かる: { sub: 'Dictionary verb', fn: '“Hold / keep for someone”' },
  予約したい: { sub: 'Desiderative verb', fn: '“Want to reserve”' },
  お願いしたい: { sub: 'Desiderative verb', fn: '“Would like to request”' },
  温めて: { sub: 'Te-form verb', fn: '“Warm up”' },
  確認します: { sub: 'Polite する-verb', fn: '“Will confirm / check”' },
  確認しました: { sub: 'Polite past する-verb', fn: '“Have confirmed”' },
  確認して: { sub: 'Te-form する-verb', fn: '“Confirm / check”' },
  進めます: { sub: 'Polite verb', fn: '“Will move forward / proceed”' },
  共有します: { sub: 'Polite する-verb', fn: '“Will share”' },
  共有しました: { sub: 'Polite past する-verb', fn: '“Have shared”' },
  共有いたします: { sub: 'Humble する-verb (謙譲語)', fn: 'Humble “I will share”' },
  助かります: { sub: 'Polite intransitive verb', fn: '“That really helps (me)”' },
  助けます: { sub: 'Polite transitive verb', fn: '“I will help / rescue (someone else)”' },
  思います: { sub: 'Polite verb', fn: '“I think / feel”' },
  思いました: { sub: 'Polite past verb', fn: '“I thought / felt”' },
  思う: { sub: 'Dictionary verb', fn: 'Plain “think / feel”' },
  降りそうだ: { sub: 'Evidential verb phrase', fn: '“Looks about to fall (rain)”' },
  調べておく: { sub: 'Preparatory verb phrase', fn: '“Look up ahead of time”' },
  使って: { sub: 'Te-form verb', fn: '“Use”' },
  使ってみる: { sub: 'Trial verb phrase', fn: '“Try using”' },
  覚えた: { sub: 'Past verb', fn: '“Learned / memorized”' },
  間違えて: { sub: 'Te-form verb', fn: '“Mistake / get wrong” (connects to しまった)' },
  忘れて: { sub: 'Te-form verb', fn: '“Forget” (connects to しまった)' },
  忘れてしまった: { sub: 'Regret verb phrase', fn: '“Accidentally forgot”' },
  忘れちゃった: { sub: 'Casual regret verb', fn: 'Casual “accidentally forgot”' },
  間違えてしまった: { sub: 'Regret verb phrase', fn: '“Accidentally got wrong”' },
  影響している: { sub: 'Progressive する-verb', fn: '“Is having an impact”' },
  残る: { sub: 'Dictionary verb', fn: '“Remains”' },
  残ります: { sub: 'Polite verb', fn: '“Remains”' },
  残す: { sub: 'Dictionary verb', fn: '“Leaves behind”' },
  残った: { sub: 'Past verb', fn: '“Remained”' },
  利用して: { sub: 'Te-form する-verb', fn: '“Using / utilizing”' },
  向かいます: { sub: 'Polite verb', fn: '“Head toward”' },
  迂回します: { sub: 'Polite する-verb', fn: '“Detour around”' },
  あって: { sub: 'Te-form existence verb', fn: '“There is …, and …”' },
  要約する: { sub: 'Dictionary する-verb', fn: '“Summarize”' },
  要約します: { sub: 'Polite する-verb', fn: '“Will summarize”' },
  始められる: { sub: 'Potential verb', fn: '“Can start / begin”' },
  延期します: { sub: 'Polite する-verb', fn: '“Will postpone”' },
  中止します: { sub: 'Polite する-verb', fn: '“Will cancel”' },
  ご提案します: { sub: 'Humble polite する-verb', fn: 'Humble “will propose”' },
  見直しましょう: { sub: 'Polite volitional verb', fn: '“Let’s review / double-check”' },
  防ぐ: { sub: 'Dictionary verb', fn: '“Prevent”' },
  修正しました: { sub: 'Polite past する-verb', fn: '“Revised / corrected”' },
  拝見しました: { sub: 'Humble past verb', fn: 'Humble “I viewed / read”' },
  お送りいただいた: { sub: 'Honorific past verb', fn: 'Respectful “that you kindly sent”' },
  見極めよう: { sub: 'Volitional verb', fn: '“Let’s discern / get to the bottom of”' },
  言語化しよう: { sub: 'Volitional する-verb', fn: '“Let’s put into words”' },
  判断する: { sub: 'Dictionary する-verb', fn: '“Judge / decide”' },
  判断しよう: { sub: 'Volitional する-verb', fn: '“Let’s judge / decide”' },
  妥協せず: { sub: 'Formal negative verb', fn: '“Without compromising”' },
  立てよう: { sub: 'Volitional verb', fn: '“Let’s make / formulate (a plan)”' },
  立てます: { sub: 'Polite verb', fn: '“Formulate / make (a plan)”' },
  振り返って: { sub: 'Te-form verb', fn: '“Looking back”' },
  続けて: { sub: 'Te-form verb', fn: '“Continuing”' },
  乗り越えて: { sub: 'Te-form verb', fn: '“Overcoming”' },
  感じている: { sub: 'Progressive verb', fn: '“Am feeling”' },
  実感している: { sub: 'Progressive する-verb', fn: '“Genuinely feel / realize”' },
  実感しています: { sub: 'Polite progressive する-verb', fn: '“Genuinely feel / realize”' },
  配慮して: { sub: 'Te-form する-verb', fn: '“Being considerate of”' },
  保ちながら: { sub: 'Simultaneous verb phrase', fn: '“While maintaining”' },
  説明します: { sub: 'Polite する-verb', fn: '“Will explain”' },
  したい: { sub: 'Desiderative verb', fn: '“Want to do”' },
};

const PLACE_NOUNS = new Set([
  '駅', '公園', 'カフェ', '図書館', '西口', '東口', '南口', '北口', '入口', '改札',
  '駅前', '学校', '喫茶店', '席', '窓側', '座席', '窓口', '受付', '店', '新店',
  '東京', '京都', '大阪', '横浜', '新宿', '渋谷', '駅裏', '穴場', '屋外', '乗り場',
  '終点', '指定席', '自由席', '文房具屋',
]);

const VERBAL_NOUNS = new Set([
  '確認', '予約', '変更', '延長', '延期', '中止', '調整', '再調整', '相談', '説明',
  '共有', '判断', '妥協', '継続', '配慮', '撮影', '投稿', '公開', '充電', '接続',
  '洗濯', '両替', '試着', '回収', '焙煎', '言語化', '輸送', '振替輸送', '運転見合わせ',
  '雨宿り', '乗り換え', '受け取り', '本人確認', '返信', 'ご返信', '利用', '影響', '注文',
  '返却', '要約',
]);

const PROPER_NOUNS = new Set(['アイリ', '愛理', '東京', '京都', '大阪', '横浜', '新宿', '渋谷', 'Wi-Fi']);

/**
 * Authoritative reading + meaning lookup shared across kumiClassifier and lexiconInspector
 * for all 60 Living Japanese routes (inflected forms, compounds, counters, adverbs, particles,
 * keigo stems, and Forge decoys) so zero tokens ever fall back to blank/generic glosses.
 */
export const KUMI_CURATED_LEXICON: Readonly<Record<string, KumiLexiconEntry>> = {
  // Demonstratives & Pronouns
  これ: { reading: 'これ', meaning: 'this one (near the speaker)' },
  それ: { reading: 'それ', meaning: 'that one (near the listener)' },
  あれ: { reading: 'あれ', meaning: 'that one over there (away from both)' },
  こちら: { reading: 'こちら', meaning: 'this way / this one (polite demonstrative)' },
  そちら: { reading: 'そちら', meaning: 'that way / that one by you (polite demonstrative)' },
  あちら: { reading: 'あちら', meaning: 'that way / that one over there (polite demonstrative)' },
  ここ: { reading: 'ここ', meaning: 'here (speaker’s location)' },
  そこ: { reading: 'そこ', meaning: 'there (listener’s location)' },
  あそこ: { reading: 'あそこ', meaning: 'over there (distant location)' },
  この: { reading: 'この', meaning: 'this [noun] (prenominal demonstrative)' },
  その: { reading: 'その', meaning: 'that [noun] (prenominal demonstrative)' },
  あの: { reading: 'あの', meaning: 'that [noun] over there (prenominal demonstrative)' },
  これまで: { reading: 'これまで', meaning: 'up to now / so far' },
  // Interrogatives
  いくら: { reading: 'いくら', meaning: 'how much (price)' },
  どこ: { reading: 'どこ', meaning: 'where' },
  どちら: { reading: 'どちら', meaning: 'which one / where (polite)' },
  どれ: { reading: 'どれ', meaning: 'which one (of three or more)' },
  何: { reading: 'なに', meaning: 'what' },
  何時: { reading: 'なんじ', meaning: 'what time / what o’clock' },
  いつ: { reading: 'いつ', meaning: 'when' },
  どう: { reading: 'どう', meaning: 'how / in what way' },
  誰: { reading: 'だれ', meaning: 'who' },
  どの: { reading: 'どの', meaning: 'which [noun]' },
  // Particles & Connectors
  は: { reading: 'は', meaning: 'topic marker ("as for..."; pronounced wa)' },
  が: { reading: 'が', meaning: 'subject marker (spotlights exact subject or new focus)' },
  を: { reading: 'を', meaning: 'direct object marker (pronounced o)' },
  に: { reading: 'に', meaning: 'at / to (exact time, destination, target, or existence)' },
  で: { reading: 'で', meaning: 'at (action stage) / by (method, means, or cause)' },
  へ: { reading: 'へ', meaning: 'toward (direction of movement; pronounced e)' },
  と: { reading: 'と', meaning: 'with / and / quotation marker ("that...")' },
  や: { reading: 'や', meaning: 'and (non-exhaustive listing: "such things as...")' },
  も: { reading: 'も', meaning: 'also / too (inclusive marker)' },
  の: { reading: 'の', meaning: 'of / ’s (noun link) or nominalizer ("one")' },
  から: { reading: 'から', meaning: 'from (starting point) / because (after predicate)' },
  まで: { reading: 'まで', meaning: 'until / up to (continuous endpoint)' },
  までに: { reading: 'までに', meaning: 'by (strict completion deadline)' },
  より: { reading: 'より', meaning: 'than (baseline of comparison)' },
  だけ: { reading: 'だけ', meaning: 'only / just' },
  しか: { reading: 'しか', meaning: 'only / nothing but (always pairs with negative)' },
  か: { reading: 'か', meaning: 'question marker (?) or alternative ("or")' },
  ね: { reading: 'ね', meaning: 'softening / agreement particle ("right?")' },
  よ: { reading: 'よ', meaning: 'gentle emphasis sharing helpful new info' },
  な: { reading: 'な', meaning: 'links a な-adjective to a noun (or reflective ending)' },
  とも: { reading: 'とも', meaning: 'inclusive emphatic particle ("along with / indeed")' },
  ので: { reading: 'ので', meaning: 'because / since (soft objective reason)' },
  のに: { reading: 'のに', meaning: 'even though / despite (unexpected contrast)' },
  けど: { reading: 'けど', meaning: 'but / although (conversational softener)' },
  のですが: { reading: 'のですが', meaning: 'softening lead-in before a delicate request or refusal' },
  ても: { reading: 'ても', meaning: 'even if / even though' },
  のため: { reading: 'のため', meaning: 'due to / because of (formal cause)' },
  により: { reading: 'により', meaning: 'due to / by means of (formal notice cause)' },
  ため: { reading: 'ため', meaning: 'in order to / for the sake of / due to' },
  一方で: { reading: 'いっぽうで', meaning: 'on the other hand / while' },
  言い換えると: { reading: 'いいかえると', meaning: 'in other words / paraphrasing' },
  要するに: { reading: 'ようするに', meaning: 'in short / basically / the core point is' },
  // Copulas & Auxiliaries
  です: { reading: 'です', meaning: 'polite copula ("is / am / are")' },
  でした: { reading: 'でした', meaning: 'past polite copula ("was / were")' },
  ですか: { reading: 'ですか', meaning: 'polite question copula ("is it...?")' },
  ですよ: { reading: 'ですよ', meaning: 'polite copula with warm informative emphasis' },
  ですね: { reading: 'ですね', meaning: 'polite copula inviting shared agreement' },
  でしょうか: { reading: 'でしょうか', meaning: 'soft respectful polite question ending ("might it be...?")' },
  だ: { reading: 'だ', meaning: 'plain copula ("is")' },
  だよ: { reading: 'だよ', meaning: 'casual assertive copula ending' },
  だね: { reading: 'だね', meaning: 'casual collaborative copula ending' },
  んです: { reading: 'んです', meaning: 'explanatory polite ending (explaining context or reason)' },
  んだ: { reading: 'んだ', meaning: 'explanatory casual ending (の + だ)' },
  ます: { reading: 'ます', meaning: 'polite non-past verb auxiliary' },
  ません: { reading: 'ません', meaning: 'polite negative verb auxiliary' },
  ました: { reading: 'ました', meaning: 'polite past verb auxiliary' },
  ましょう: { reading: 'ましょう', meaning: 'polite volitional auxiliary ("let’s...")' },
  ございます: { reading: 'ございます', meaning: 'humble polite auxiliary (elevates ありがとう, etc.)' },
  いたします: { reading: 'いたします', meaning: 'humble business auxiliary ("will humbly do")' },
  します: { reading: 'します', meaning: 'standard polite auxiliary ("do / will do")' },
  らしい: { reading: 'らしい', meaning: 'I heard / apparently / seems like (hearsay)' },
  そうだ: { reading: 'そうだ', meaning: 'looks like / appears about to (visual impression)' },
  しまった: { reading: 'しまった', meaning: 'accidentally did / regrettably finished (after て-form)' },
  てしまった: { reading: 'てしまった', meaning: 'accidentally did / ended up doing (regret)' },
  いただけます: { reading: 'いただけます', meaning: 'could you kindly do (very polite humble request)' },
  もらえます: { reading: 'もらえます', meaning: 'could you do for me (polite favor request)' },
  くれて: { reading: 'くれて', meaning: 'kindly doing for me (inward favor auxiliary)' },
  あげて: { reading: 'あげて', meaning: 'doing for someone else (outward favor auxiliary)' },
  してもいい: { reading: 'してもいい', meaning: 'may I do [action] / is it okay to do' },
  でもいい: { reading: 'でもいい', meaning: 'would [option] also be okay' },
  にする: { reading: 'にする', meaning: 'decide on / choose [option]' },
  にしよう: { reading: 'にしよう', meaning: 'let’s decide on / go with [option]' },
  にした: { reading: 'にした', meaning: 'deliberately chose / decided on [option]' },
  にしている: { reading: 'にしている', meaning: 'make it an intentional habit or rule to' },
  をする: { reading: 'をする', meaning: 'perform an activity (contrasts with にする)' },
  になっている: { reading: 'になっている', meaning: 'is currently set to / is in a resultant state of' },
  になった: { reading: 'になった', meaning: 'became / changed into (external event)' },
  になりました: { reading: 'になりました', meaning: 'has changed to / has become (polite)' },
  になりそう: { reading: 'になりそう', meaning: 'looks likely to become' },
  いただき: { reading: 'いただき', meaning: 'humbly receiving (links to ありがとうございます)' },
  されて: { reading: 'されて', meaning: 'is [verb]-ed and... (passive て-form)' },
  してみよう: { reading: 'してみよう', meaning: 'let’s try doing (volitional 〜てみる)' },
  ままにせず: { reading: 'ままにせず', meaning: 'without leaving it as-is (formal negative)' },
  という: { reading: 'という', meaning: 'called / that (appositive link before a noun)' },
  // Expressions
  はじめまして: { reading: 'はじめまして', meaning: 'nice to meet you (first meeting)' },
  よろしく: { reading: 'よろしく', meaning: 'best regards (goodwill stem before お願いします)' },
  お願いします: { reading: 'おねがいします', meaning: 'please (polite request or closing)' },
  お願いいたします: { reading: 'おねがいいたします', meaning: 'please (extra-humble formal business closing)' },
  ありがとう: { reading: 'ありがとう', meaning: 'thank you (pairs with ございます for polite speech)' },
  承知しました: { reading: 'しょうちしました', meaning: 'understood / certainly (composed workplace reply)' },
  お手数ですが: { reading: 'おてすうですが', meaning: 'sorry for the trouble, but (polite request cushion)' },
  恐縮ですが: { reading: 'きょうしゅくですが', meaning: 'I am sorry to trouble you, but (formal humble cushion)' },
  いかがでしょうか: { reading: 'いかがでしょうか', meaning: 'how would this suit you? (respectful proposal)' },
  ご多忙: { reading: 'ごたぼう', meaning: 'being very busy (formal honorific courtesy)' },
  一理ありますが: { reading: 'いちりありますが', meaning: 'there is a valid point, however (diplomatic opener)' },
  一長一短: { reading: 'いっちょういったん', meaning: 'pros and cons; merits and demerits' },
  // Time & Counters
  四時半: { reading: 'よじはん', meaning: '4:30 (half past four)' },
  午後二時: { reading: 'ごごにじ', meaning: '2:00 p.m.' },
  午後三時: { reading: 'ごごさんじ', meaning: '3:00 p.m.' },
  午後九時: { reading: 'ごごくじ', meaning: '9:00 p.m.' },
  今後: { reading: 'こんご', meaning: 'from now on / hereafter' },
  第一話: { reading: 'だいいちわ', meaning: 'Episode 1' },
  二名: { reading: 'にめい', meaning: 'two guests (formal hospitality counter)' },
  三行: { reading: 'さんぎょう', meaning: 'three lines (of text)' },
  一度: { reading: 'いちど', meaning: 'once / one time' },
  // Adverbs
  とても: { reading: 'とても', meaning: 'very / really' },
  もっと: { reading: 'もっと', meaning: 'more / even more' },
  すぐ: { reading: 'すぐ', meaning: 'right away / immediately' },
  丁寧に: { reading: 'ていねいに', meaning: 'carefully / politely / thoroughly' },
  簡潔に: { reading: 'かんけつに', meaning: 'concisely / briefly' },
  冷静に: { reading: 'れいせいに', meaning: 'calmly / with a clear head' },
  大変: { reading: 'たいへん', meaning: 'very / greatly (formal intensifier)' },
  引き続き: { reading: 'ひきつづき', meaning: 'continuing onward / going forward' },
  今後とも: { reading: 'こんごとも', meaning: 'from now on / going forward as well (formal)' },
  思ったほど: { reading: 'おもったほど', meaning: 'as much as I thought (pairs with negative)' },
  思ったより: { reading: 'おもったより', meaning: 'more than I thought (pairs with affirmative)' },
  // Adjectives
  よろしい: { reading: 'よろしい', meaning: 'acceptable / fine (polite form of いい)' },
  分かりやすい: { reading: 'わかりやすい', meaning: 'easy to understand / clear' },
  高かった: { reading: 'たかかった', meaning: 'was high / was expensive' },
  すごかった: { reading: 'すごかった', meaning: 'was amazing / impressive' },
  素晴らしくて: { reading: 'すばらしくて', meaning: 'wonderful, and... (て-form)' },
  確かな: { reading: 'たしかな', meaning: 'solid / unmistakable / reliable' },
  難しくない: { reading: 'むずかしくない', meaning: 'not difficult' },
  難しくなく: { reading: 'むずかしくなく', meaning: 'not difficult, and... (connective)' },
  時間通り: { reading: 'じかんどおり', meaning: 'right on time / punctual' },
  急な: { reading: 'きゅうな', meaning: 'sudden / unexpected / urgent' },
  小さな: { reading: 'ちいさな', meaning: 'small / subtle' },
  お忙しい: { reading: 'おいそがしい', meaning: 'busy (respectful honorific)' },
  長期的な: { reading: 'ちょうきてきな', meaning: 'long-term' },
  現実的な: { reading: 'げんじつてきな', meaning: 'realistic / practical' },
  // Nouns
  コーヒー: { reading: 'こーひー', meaning: 'coffee' },
  ケーブル: { reading: 'けーぶる', meaning: 'cable / charging cord' },
  ナッツ抜き: { reading: 'なっつぬき', meaning: 'without nuts / no nuts' },
  こと: { reading: 'こと', meaning: 'thing / matter (abstract noun)' },
  ところ: { reading: 'ところ', meaning: 'moment / while (formal bound noun)' },
  新店: { reading: 'しんてん', meaning: 'new shop / newly opened store' },
  助詞: { reading: 'じょし', meaning: 'grammatical particle' },
  他社線: { reading: 'たしゃせん', meaning: 'other railway company’s lines' },
  駅裏: { reading: 'えきうら', meaning: 'behind the station (backstreet area)' },
  豆: { reading: 'まめ', meaning: 'beans / coffee beans' },
  要点: { reading: 'ようてん', meaning: 'main points / key takeaways' },
  データ: { reading: 'でーた', meaning: 'data / figures' },
  バス: { reading: 'ばす', meaning: 'bus' },
  悪天候: { reading: 'あくてんこう', meaning: 'bad / severe weather' },
  屋外: { reading: 'おくがい', meaning: 'outdoors / open air' },
  イベント: { reading: 'いべんと', meaning: 'event' },
  再調整: { reading: 'さいちょうせい', meaning: 'rescheduling / readjustment' },
  企画書: { reading: 'きかくしょ', meaning: 'project proposal / planning document' },
  ご返信: { reading: 'ごへんしん', meaning: 'your reply (honorific business noun)' },
  利点: { reading: 'りてん', meaning: 'advantage / merit / strong point' },
  直訳: { reading: 'ちょくやく', meaning: 'literal word-for-word translation' },
  細部: { reading: 'さいぶ', meaning: 'fine details / specifics' },
  迷い: { reading: 'まよい', meaning: 'hesitation / doubt / second-guessing' },
  // Verbs (conjugated, keigo, compound, and decoy pairs)
  会いません: { reading: 'あいません', meaning: 'won’t meet / shall we meet? (with か)' },
  しよう: { reading: 'しよう', meaning: 'let’s do (casual volitional of する)' },
  あります: { reading: 'あります', meaning: 'there is / have (inanimate polite)' },
  います: { reading: 'います', meaning: 'there is / am at (animate polite)' },
  ある: { reading: 'ある', meaning: 'there is / exist / have (inanimate)' },
  払えます: { reading: 'はらえます', meaning: 'can pay (polite potential)' },
  払います: { reading: 'はらいます', meaning: 'will pay (polite)' },
  使えます: { reading: 'つかえます', meaning: 'can use (polite potential)' },
  使います: { reading: 'つかいます', meaning: 'will use (polite)' },
  空いています: { reading: 'あいています', meaning: 'is available / unoccupied / free' },
  開いています: { reading: 'あいています', meaning: 'is open (for business)' },
  しました: { reading: 'しました', meaning: 'did (polite past of する)' },
  しています: { reading: 'しています', meaning: 'am doing / have done (polite progressive)' },
  している: { reading: 'している', meaning: 'is doing / have done (plain progressive)' },
  して: { reading: 'して', meaning: 'doing (て-form of する)' },
  しましょう: { reading: 'しましょう', meaning: 'let’s do (polite volitional)' },
  したい: { reading: 'したい', meaning: 'want to do (desiderative of する)' },
  預けられます: { reading: 'あずけられます', meaning: 'can leave / store (luggage with someone)' },
  預かれます: { reading: 'あずかれます', meaning: 'can hold / keep (for someone else)' },
  預かって: { reading: 'あずかって', meaning: 'hold / look after (て-form)' },
  予約したい: { reading: 'よやくしたい', meaning: 'want to reserve / book' },
  お願いしたい: { reading: 'おねがいしたい', meaning: 'would like to request' },
  できます: { reading: 'できます', meaning: 'can do / is possible' },
  確認して: { reading: 'かくにんして', meaning: 'confirm / check (て-form)' },
  確認します: { reading: 'かくにんします', meaning: 'will confirm / check (polite)' },
  共有しました: { reading: 'きょうゆうしました', meaning: 'have shared (polite past)' },
  使ってみる: { reading: 'つかってみる', meaning: 'try using (and see how it feels)' },
  覚えた: { reading: 'おぼえた', meaning: 'learned / memorized (past)' },
  忘れて: { reading: 'わすれて', meaning: 'forgetting (て-form before しまった)' },
  間違えて: { reading: 'まちがえて', meaning: 'making a mistake (て-form before しまった)' },
  遅れて: { reading: 'おくれて', meaning: 'being late (て-form before しまった)' },
  遅れた: { reading: 'おくれた', meaning: 'was late (plain past)' },
  忘れちゃった: { reading: 'わすれちゃった', meaning: 'accidentally forgot (casual regret)' },
  見て: { reading: 'みて', meaning: 'look / check (て-form)' },
  残ります: { reading: 'のこります', meaning: 'remains / stays behind (polite)' },
  残った: { reading: 'のこった', meaning: 'remained / lingered (past)' },
  利用して: { reading: 'りようして', meaning: 'using / utilizing (て-form)' },
  向かいます: { reading: 'むかいます', meaning: 'will head toward (polite)' },
  迂回します: { reading: 'うかいします', meaning: 'will detour around (polite)' },
  あって: { reading: 'あって', meaning: 'there is, and... (て-form of ある)' },
  要約する: { reading: 'ようやくする', meaning: 'summarize / distill key points' },
  要約します: { reading: 'ようやくします', meaning: 'will summarize (polite)' },
  始められる: { reading: 'はじめられる', meaning: 'can begin / can get started (potential)' },
  延期します: { reading: 'えんきします', meaning: 'will postpone (polite)' },
  中止します: { reading: 'ちゅうしします', meaning: 'will cancel (polite)' },
  ご提案します: { reading: 'ごていあんします', meaning: 'will humbly propose (business keigo)' },
  修正しました: { reading: 'しゅうせいしました', meaning: 'revised / corrected (polite past)' },
  お送りいただいた: { reading: 'おおくりいただいた', meaning: 'that you kindly sent (humble-respectful keigo)' },
  見極めよう: { reading: 'みきわめよう', meaning: 'let’s discern / pinpoint (volitional)' },
  言語化しよう: { reading: 'げんごかしよう', meaning: 'let’s put into words (volitional)' },
  妥協せず: { reading: 'だきょうせず', meaning: 'without compromising (formal negative)' },
  立てよう: { reading: 'たてよう', meaning: 'let’s formulate / make a plan (volitional)' },
  立てます: { reading: 'たてます', meaning: 'will formulate / make a plan (polite)' },
  判断しよう: { reading: 'はんだんしよう', meaning: 'let’s judge / decide (volitional)' },
  乗り越えて: { reading: 'のりこえて', meaning: 'overcoming / getting past (て-form)' },
  続けて: { reading: 'つづけて', meaning: 'continuing / keeping up (て-form)' },
  実感している: { reading: 'じっかんしている', meaning: 'genuinely feel / realize firsthand' },
  実感しています: { reading: 'じっかんしています', meaning: 'genuinely feel / realize firsthand (polite)' },
  感じている: { reading: 'かんじている', meaning: 'am feeling / sensing' },
  配慮して: { reading: 'はいりょして', meaning: 'being considerate of (て-form)' },
  保ちながら: { reading: 'たもちながら', meaning: 'while maintaining / keeping' },
  説明します: { reading: 'せつめいします', meaning: 'will explain (polite)' },
  共有いたします: { reading: 'きょうゆういたします', meaning: 'will humbly share (business keigo)' },
  買った: { reading: 'かった', meaning: 'bought (plain past)' },
  食べた: { reading: 'たべた', meaning: 'ate (plain past)' },
  借りる: { reading: 'かりる', meaning: 'borrow (dictionary form)' },
  教える: { reading: 'おしえる', meaning: 'tell / teach (dictionary form)' },
  いらっしゃいます: { reading: 'いらっしゃいます', meaning: 'come / be present (respectful 尊敬語)' },
  助けます: { reading: 'たすけます', meaning: 'will help / assist someone else (transitive)' },
  思いました: { reading: 'おもいました', meaning: 'thought / felt (polite past)' },
};

export function lookupKumiLexiconEntry(word: string): KumiLexiconEntry | undefined {
  return KUMI_CURATED_LEXICON[word.trim()];
}

function makeClassification(
  category: KumiCategory,
  subcategory: string,
  contextualFunction: string
): KumiGrammarClassification {
  return {
    category,
    subcategory,
    contextualFunction,
    contextNote: `${KUMI_CATEGORY_META[category].title} (${subcategory}): ${contextualFunction}`,
  };
}

function isTeFormVerb(word: string | undefined): boolean {
  if (!word) return false;
  const w = word.trim();
  if (!w || w === 'って') return false;
  if (/(て|で)$/.test(w) && w.length >= 2 && !PARTICLE_LEXICON[w] && !PRONOUN_LEXICON[w]) {
    const info = VERB_LEXICON[w];
    if (info) return true;
    return !/[時分円枚人名曜日口駅店館園]$/.test(w);
  }
  return false;
}

function isPredicateWord(w: string | undefined): boolean {
  if (!w) return false;
  const clean = w.trim();
  if (!clean) return false;
  if (VERB_LEXICON[clean] || ADJECTIVE_LEXICON[clean] || COPULA_AUX_LEXICON[clean]) {
    return true;
  }
  if (TIME_LEXICON[clean] || PLACE_NOUNS.has(clean) || COUNTER_LEXICON[clean] || INTERROGATIVE_LEXICON[clean] || PRONOUN_LEXICON[clean]) {
    return false;
  }
  return /(いる|ある|です|ます|ない|たい|高い|いい|だ|た|る)$/.test(clean) && !/[時分円枚人名曜日口駅店館園]$/.test(clean);
}

/**
 * Context-aware Japanese grammatical classifier distinguishing grammatical class
 * (`category` + `subcategory`) from live contextual function (`contextualFunction` / `contextNote`).
 */
export function classifyKumiToken(
  word: string,
  meaning = '',
  slotRole?: GrammarSlotRole,
  context?: KumiClassificationContext
): KumiGrammarClassification {
  const w = word.trim();
  const m = meaning.replace(/\s*\(trap\)\s*/gi, '').toLowerCase();

  // 1. CONTEXT-SENSITIVE SPECIAL CASES (Grammatical Class vs Contextual Function!)
  // (a) ください: Auxiliary polite request after 〜て vs Standalone request verb after を / noun!
  if (w === 'ください') {
    const prevIsTe = isTeFormVerb(context?.prevWord);
    const tokensHaveTe = Boolean(
      context?.sentenceTokens?.some((t) => t !== 'ください' && isTeFormVerb(t))
    );
    const tokensHaveDirectO = Boolean(
      context?.sentenceTokens?.includes('を') && !tokensHaveTe
    );
    const targetHasTeKudasai = Boolean(
      context?.targetSentence && /[てで]ください/.test(context.targetSentence)
    );
    if (prevIsTe || targetHasTeKudasai || (tokensHaveTe && !tokensHaveDirectO)) {
      return makeClassification(
        'copula_aux',
        'Auxiliary polite request (〜てください)',
        'Attaches to a て-form verb to make a polite request (“please do…”)'
      );
    }
    return makeClassification(
      'verb',
      'Standalone request verb',
      'Standalone polite request for an item (“please give me [noun]”)'
    );
  }

  // (b) から: Starting-point particle after time/place/noun vs Causal clause conjunction after predicate!
  if (w === 'から') {
    const prev = context?.prevWord?.trim();
    if (prev) {
      if (isPredicateWord(prev)) {
        return makeClassification(
          'conjunction',
          'Causal clause connector',
          'Connects a reason clause to a conclusion (“because / since…”)'
        );
      }
      return makeClassification(
        'particle',
        'Starting-point particle',
        'Marks the starting point in time or space (“from…”)'
      );
    }
    const target = context?.targetSentence?.replace(/[。、？！?!「」\s]/g, '');
    if (target && target.includes('から')) {
      const idx = target.indexOf('から');
      const before = target.slice(0, idx);
      if (/(時|分|曜日|昨日|今日|明日|午後|午前|今|口|駅|ここ|そこ)$/.test(before)) {
        return makeClassification(
          'particle',
          'Starting-point particle',
          'Marks the starting point in time or space (“from…”)'
        );
      }
      if (/(ある|いる|です|ます|ない|たい|高い|いい|だ|た|る)$/.test(before)) {
        return makeClassification(
          'conjunction',
          'Causal clause connector',
          'Connects a reason clause to a conclusion (“because / since…”)'
        );
      }
    }
    if (/\bbecause\b|\bsince\b/.test(m) && !/\bfrom\b/.test(m)) {
      return makeClassification(
        'conjunction',
        'Causal clause connector',
        'Connects a reason clause to a conclusion (“because / since…”)'
      );
    }
    return makeClassification(
      'particle',
      'Starting-point particle',
      'Marks the starting point in time or space (“from…”)'
    );
  }

  // (c) に: Context-aware Time vs Destination/Location vs Target particle!
  if (w === 'に') {
    const prev = context?.prevWord?.trim();
    if (
      prev &&
      prev !== '半分' &&
      (TIME_LEXICON[prev] || /[時曜日半]$/.test(prev) || /^[一二三四五六七八九十0-9]+分$/.test(prev))
    ) {
      return makeClassification(
        'particle',
        'Time-pinning particle',
        'Pins an exact clock time, calendar day, or deadline'
      );
    }
    if (prev && (PLACE_NOUNS.has(prev) || /[駅口館園校店席]$/.test(prev) || prev === '電車' || prev === '急行')) {
      return makeClassification(
        'particle',
        'Destination / location particle',
        'Marks a destination, boarding target, or spot where someone/something exists'
      );
    }
    return makeClassification(
      'particle',
      'Target / destination / existence particle',
      'Marks a destination, target, or location where something exists'
    );
  }

  // (d) で: Copula te-form after な-adj vs Cause vs Means/Scope vs Action-location particle!
  if (w === 'で') {
    const prev = context?.prevWord?.trim();
    if (prev && (prev === '見事' || prev === '時間通り' || prev === '静か' || prev === '丁寧')) {
      return makeClassification(
        'copula_aux',
        'Copula te-form (〜で)',
        'Connects a な-adjective or noun state smoothly to the next clause (“is…, and…”)'
      );
    }
    if (prev && /^(強風|雨|悪天候|台風|雪)$/.test(prev)) {
      return makeClassification(
        'particle',
        'Cause particle',
        'Marks a direct natural cause or trigger (“due to / because of”)'
      );
    }
    if (
      prev &&
      /^(カード|現金|電車|バス|日本語|優先度|別々|一緒|往復|氷抜き|ナッツ抜き|三行|二人|三人|三時|七時)$/.test(
        prev
      )
    ) {
      return makeClassification(
        'particle',
        'Means / method particle',
        'Marks the payment method, vehicle, criterion, or scope (“by / with / in”)'
      );
    }
    if (prev && (PLACE_NOUNS.has(prev) || prev === 'そこ' || prev === 'ここ' || prev === '会話')) {
      return makeClassification(
        'particle',
        'Action-location particle',
        'Marks the physical or social stage where an action happens'
      );
    }
    return makeClassification(
      'particle',
      'Action-location / means particle',
      'Marks the stage where an action happens (or the means used)'
    );
  }

  // (e) か: Alternative particle ("or") between options vs Sentence-final Question particle (?)
  if (w === 'か') {
    const hasNext = Boolean(context?.nextWord && context.nextWord.trim().length > 0);
    const targetHasMidKa = Boolean(
      context?.targetSentence &&
        /か[\u3040-\u30ff\u4e00-\u9faf]/.test(context.targetSentence) &&
        !/か[。？！?!]*$/.test(context.targetSentence.trim())
    );
    if (hasNext || targetHasMidKa) {
      return makeClassification(
        'particle',
        'Alternative particle (“or”)',
        'Offers a choice between two options (“A or B”)'
      );
    }
    return makeClassification(
      'particle',
      'Question particle',
      'Turns a statement into a polite question (“?”)'
    );
  }

  // (f) の: Nominalizer after い-adj vs Relative-clause subject vs Possessive/linking particle!
  if (w === 'の') {
    const prev = context?.prevWord?.trim();
    const next = context?.nextWord?.trim();
    if (prev && ADJECTIVE_LEXICON[prev]?.sub.includes('い-adjective')) {
      return makeClassification(
        'particle',
        'Nominalizing particle',
        'Turns the preceding adjective or clause into a noun (“the [adj] one”)'
      );
    }
    if (next === 'ある' || next === 'ない') {
      return makeClassification(
        'particle',
        'Relative-clause subject particle',
        'Marks the subject inside a noun-modifying clause (equivalent to が)'
      );
    }
    return makeClassification(
      'particle',
      'Possessive / linking particle',
      'Links nouns (“of / ’s”) or modifies a following noun'
    );
  }

  // (g) と: Quotation particle before 思う/言う vs Noun-listing particle ("and")!
  if (w === 'と') {
    const next = context?.nextWord?.trim();
    if (next === '思う' || next === '思います' || next === '思いました' || next === '言う' || next === '言います') {
      return makeClassification(
        'particle',
        'Quotation particle',
        'Frames a thought, opinion, or quote (“that…”) before 思う / 言う'
      );
    }
    if (context?.prevWord && next && !VERB_LEXICON[next] && !COPULA_AUX_LEXICON[next]) {
      return makeClassification(
        'particle',
        'Noun-listing particle',
        'Exhaustively links two nouns (“and”)'
      );
    }
    return makeClassification(
      'particle',
      'Comitative / quotation particle',
      'Links partners (“with”), nouns (“and”), or quotes (“that…”)'
    );
  }

  // (h) でも: Particle ("even / or something") vs Conjunction ("but")
  if (w === 'でも') {
    const atStart =
      !context?.prevWord &&
      (!context?.targetSentence || context.targetSentence.trim().startsWith('でも'));
    if (atStart) {
      return makeClassification(
        'conjunction',
        'Contrastive conjunction',
        'Opens a contrasting thought (“but / however”)'
      );
    }
    return makeClassification(
      'particle',
      'Concessive particle',
      'Marks “even” or suggests an example option'
    );
  }

  // 2. AUTHORITATIVE LEXICON LOOKUPS (Exact linguistic accuracy)
  if (PRONOUN_LEXICON[w]) {
    const e = PRONOUN_LEXICON[w];
    return makeClassification('pronoun', e.sub, e.fn);
  }
  if (INTERROGATIVE_LEXICON[w]) {
    const e = INTERROGATIVE_LEXICON[w];
    return makeClassification('interrogative', e.sub, e.fn);
  }
  if (EXPRESSION_LEXICON[w]) {
    const e = EXPRESSION_LEXICON[w];
    return makeClassification('expression', e.sub, e.fn);
  }
  if (PARTICLE_LEXICON[w]) {
    const e = PARTICLE_LEXICON[w];
    return makeClassification('particle', e.sub, e.fn);
  }
  if (CONJUNCTION_LEXICON[w]) {
    const e = CONJUNCTION_LEXICON[w];
    return makeClassification('conjunction', e.sub, e.fn);
  }
  if (COPULA_AUX_LEXICON[w]) {
    const e = COPULA_AUX_LEXICON[w];
    return makeClassification('copula_aux', e.sub, e.fn);
  }
  if (COUNTER_LEXICON[w]) {
    const e = COUNTER_LEXICON[w];
    return makeClassification('counter', e.sub, e.fn);
  }
  if (TIME_LEXICON[w]) {
    const e = TIME_LEXICON[w];
    return makeClassification('time', e.sub, e.fn);
  }
  if (ADVERB_LEXICON[w]) {
    const e = ADVERB_LEXICON[w];
    return makeClassification('adverb', e.sub, e.fn);
  }
  if (ADJECTIVE_LEXICON[w]) {
    const e = ADJECTIVE_LEXICON[w];
    return makeClassification('adjective', e.sub, e.fn);
  }
  if (VERB_LEXICON[w]) {
    const e = VERB_LEXICON[w];
    return makeClassification('verb', e.sub, e.fn);
  }

  // 3. PRODUCTIVE MORPHOLOGICAL PATTERN FALLBACKS (for novel/unseen compounds)
  // Clock times & days of week
  if (/^[一二三四五六七八九十0-9]+時(半)?$/.test(w) || /^[月火水木金土日]曜日$/.test(w)) {
    return makeClassification(
      'time',
      w.endsWith('曜日') ? 'Day of week' : 'Clock time (〜時)',
      'Anchors when the event takes place'
    );
  }
  // Counters (digits/kanji numbers + standard counters)
  if (/^[一二三四五六七八九十百千万0-9]+(つ|人|名|枚|本|個|杯|回|度|分|秒|時間|週間|ヶ月|円|行|話|階|番線)$/.test(w)) {
    return makeClassification(
      'counter',
      'Number + counter',
      'Specifies quantity, duration, or amount'
    );
  }
  // Complete question formulas ending in ですか / でしょうか
  if (/^(いくら|どこ|どれ|いつ|何|どちら).*(ですか|でしょうか)$/.test(w)) {
    return makeClassification(
      'expression',
      'Complete polite question expression',
      'Complete interrogative formula'
    );
  }
  // Polite copula / auxiliary suffixes
  if (/^(です|でした|でしょうか|でしょう|ます|ません|ました|ましょう|らしい|そうだ)$/.test(w)) {
    return makeClassification(
      'copula_aux',
      'Copula / auxiliary ending',
      'Sets politeness, tense, or modality at the end of a clause'
    );
  }
  // Verb inflections
  if (
    /(ます|ません|ました|ましょう|ている|てる|ておく|てみる|てしまった|ちゃう|ちゃった|られる|れる|したい|おう|よう|ないで)$/.test(
      w
    ) &&
    !/^(これ|それ|あれ|どれ)$/.test(w)
  ) {
    return makeClassification(
      'verb',
      'Conjugated verb',
      'Carries the action or state predicate'
    );
  }
  // い-adjectives ending in い (excluding known nouns/verbs)
  if (
    w.endsWith('い') &&
    w.length >= 2 &&
    !PLACE_NOUNS.has(w) &&
    !/^(はい|お願い|払い|迷い|受け取り|乗り換え)$/.test(w) &&
    (/[\u4e00-\u9faf].*い$/.test(w) || /^(おいし|あつ|さむ|たか|やす|うれし|かなし|やさし|むずかし|たのし|いそがし|よろし|すご)/.test(w))
  ) {
    return makeClassification(
      'adjective',
      'い-adjective',
      'Describes a quality or modifies a following noun'
    );
  }
  // Proper / Place / Verbal / Common Nouns
  if (PROPER_NOUNS.has(w)) {
    return makeClassification(
      'noun',
      'Proper noun',
      'Names a specific person, place, or brand'
    );
  }
  if (PLACE_NOUNS.has(w) || /[駅口館園校店席]$/.test(w)) {
    return makeClassification(
      'noun',
      'Place noun',
      'Names a physical place or location'
    );
  }
  if (VERBAL_NOUNS.has(w)) {
    return makeClassification(
      'noun',
      'Verbal noun (する-noun)',
      'Action noun that can stand alone or combine with する'
    );
  }
  // Safe slotRole hints ONLY when morphological rules did not match
  if (slotRole === 'greeting') {
    return makeClassification(
      'expression',
      'Greeting / set phrase',
      'Frames the social tone of the utterance'
    );
  }
  if (slotRole === 'question') {
    return makeClassification(
      'interrogative',
      'Question word',
      'Requests missing information'
    );
  }
  if (slotRole === 'time') {
    return makeClassification(
      'time',
      'Time expression',
      'Anchors when the event happens'
    );
  }
  if (slotRole === 'adj') {
    return makeClassification(
      'adjective',
      'Adjective',
      'Describes or modifies a noun'
    );
  }
  if (slotRole === 'verb') {
    return makeClassification(
      'verb',
      'Verb',
      'Expresses the core action or state'
    );
  }
  return makeClassification(
    'noun',
    'Common noun',
    'Names a thing, concept, or participant in the scene'
  );
}

/**
 * Convenience wrapper returning the primary grammatical `KumiCategory`.
 */
export function classifyKumiCategory(
  word: string,
  meaning = '',
  slotRole?: GrammarSlotRole,
  context?: KumiClassificationContext
): KumiCategory {
  return classifyKumiToken(word, meaning, slotRole, context).category;
}
