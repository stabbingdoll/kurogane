import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { IMMERSION_SNIPPETS } from '../data/livingImmersionData';
import { ALL_IMMERSION_ENCOUNTERS } from '../data/livingImmersionAcademy';
import { indexChars, routeKanji, wordBank, wordMatches } from './livingIndex';
import { allRoutes as routes, senses, contentRevision, reviewStatus, type Route } from '../data/livingPlans';
import type { KanjiProgress, PlayerSaveData } from '../types/kanji';
import { katakanaToHiragana } from '../utils/japanese';
import { updateAiriMemoryFromLiving } from './airi/airiMemoryProfile';
import { computeNextDailyStreak } from './masteryXp';
import { getRankXpMultiplier } from './masteryRanks';
import { boundedStability, recordClock, skillClock } from './retrieval';
import { decodeKanjiViterbi, type CognitiveObservation } from './viterbiCognitiveEngine';
import { attachLedgerDrafts } from './learningLedger';
import { computeEngagedActiveMs } from './hlcClock';
import { grammarUri, immersionUri, kanjiUri, routeUri, wordSenseUri, wordUri } from './skillUriRegistry';
import type { EpistemicTier, LedgerReadingDiagnostics, ResponseModality } from '../types/lifelongProfile';
import type { ImmersionQuestionKind } from '../types/livingImmersion';
import {
  ensureBootstrappedAura3,
  normalizeAura3Evidence,
  recordAura3ListeningEvidence,
  recordAura3LivingEvidence,
  syncAura3PeakTiers,
} from './aura3Evidence';
import { evaluateLiveKanjiAura3 } from './aura2Engine';
import { LIVING_SENSE_LEXICON } from '../data/livingSenseLexicon';

export const steps = ['build','listen','change','reply','transfer','return'] as const;
export type Step = typeof steps[number];
export const labels: Record<Step,string> = {
  build: 'Build', listen: 'Listen', change: 'Adapt', reply: 'Reply', transfer: 'New scene', return: 'Recall',
};
export const interval = 18 * 3_600_000;
const outcomes = ['independent','assisted','recovered','studied','failed','uncertain'] as const;
type Outcome = typeof outcomes[number];
const aidTypes = ['coach','transcript','example','translation'] as const;
type Aid = typeof aidTypes[number];
const validTime = (n:number) => Number.isSafeInteger(n) && n > 0 && n < 8e15;
const validCount = (n:number) => Number.isSafeInteger(n) && n >= 0;
const knownAids = (list:Aid[]) => [...new Set(list.filter(a => aidTypes.includes(a)))];
export interface EvidenceEvent {
  id: number;
  itemId: string;
  activity: Step|'vocab'|'immersion';
  timestamp: number;
  outcome: Outcome;
  aids: Aid[];
  attemptCount: number;
  elapsedMs: number;
  contentRevision: string;
  rubricRevision: 1;
  reviewStatus: 'practice';
  xp: number;
}
interface Skill {
  choice?: 0|1;
  attempts: number;
  lastSeen: number;
  lastIndependent: number;
  independentReturns?: number;
  outcome: Outcome;
  complete: boolean;
  xp: number;
}
export interface GrammarWeaknessEntry {
  tag: string;
  label: string;
  misses: number;
  recoveries: number;
  lastSeen: number;
  lastRouteId: string;
  tip: string;
}

export interface GrammarTrapMeta {
  tag: string;
  label: string;
  tip: string;
  pattern: RegExp;
}

export const GRAMMAR_TRAP_CATALOG: readonly GrammarTrapMeta[] = [
  {
    tag: 'ni_vs_de',
    label: 'に vs. で',
    tip: 'Use 「に」 for a pin/destination (いる・行く・置く) and 「で」 for the stage where an action happens (待つ・食べる・撮る).',
    pattern: /use に with いる|save で for|station takes で|new service takes に|mark the meeting place with で|mark its setting with で|payment method takes で|destination of 着く/i,
  },
  {
    tag: 'made_vs_madeni',
    label: 'まで vs. までに',
    tip: '「まで」 marks a continuous stretch ("until"), while 「までに」 marks a deadline ("by").',
    pattern: /までに|use まで \(not までに\)|add に after まで/i,
  },
  {
    tag: 'azukeru_vs_azukaru',
    label: '預ける vs. 預かる',
    tip: '「預ける」 means you hand an item over to be kept; 「預かる」 means you receive and hold someone else’s item.',
    pattern: /預け|預か|あずけ|あずか/i,
  },
  {
    tag: 'kasu_vs_kariru',
    label: '貸す vs. 借りる',
    tip: '「貸す」 sends the item out (lend); 「借りる」 brings it toward you (borrow).',
    pattern: /借りてもいい|貸して|who borrows the umbrella/i,
  },
  {
    tag: 'te_form_request',
    label: '〜て vs. 〜する',
    tip: 'Use 「〜て」 to ask the other person to act; finish with 「〜する」 to make your own promise.',
    pattern: /use the て form|sender has changed|promises a message|asks the other person to send/i,
  },
  {
    tag: 'volitional_invite',
    label: '〜おう vs. 〜ない？',
    tip: 'Use volitional 「〜おう」 for a direct "let’s..." proposal and 「〜ない？」 for a softer question.',
    pattern: /volitional|会おう|あおう|negative of 会う/i,
  },
  {
    tag: 'kara_vs_made',
    label: 'から vs. まで',
    tip: '「から」 marks the starting point or original spot; read after 「から」 to see what changed.',
    pattern: /comes before から|変更になった|にしよう/i,
  },
  {
    tag: 'particle_wa_ga',
    label: 'は vs. が',
    tip: '「は」 sets the topic/contrast; 「が」 spotlights new information or what is directly in focus.',
    pattern: /mark the item with は|mark the body part with が|use が before 欲しい|use は or が before いりません|without putting が before it/i,
  },
  {
    tag: 'desu_register',
    label: 'Polite vs. Casual',
    tip: 'Match the ending to your partner: 「です・ます」 for staff or new contacts, plain form for close friends.',
    pattern: /add ですか|よろしいでしょうか|never stack です|ご利用|ご連絡します|keep ですか polite/i,
  },
  {
    tag: 'adj_conjugation',
    label: 'Adjective Forms',
    tip: 'Drop い before adding かった (past) or の (noun): 楽しい → 楽しかったです, 辛いの.',
    pattern: /い-adjective|楽しかった|drop する to し|stem 切れ/i,
  },
  {
    tag: 'counters',
    label: 'Counters (枚 vs. 人)',
    tip: 'Count flat objects like tickets with 枚 (いちまい・にまい) and people with 人 (ひとり・ふたり).',
    pattern: /count the tickets with 枚|two people is 二人/i,
  },
  {
    tag: 'te_auxiliaries',
    label: '〜ておく / てみる / てしまう',
    tip: 'Convert to て-form before attaching おく (prep ahead), みる (try), or しまった (regret/finished).',
    pattern: /ておく|てみる|てしまった|before attaching おく|before しまった/i,
  },
  {
    tag: 'giving_receiving',
    label: 'あげる vs. くれる / もらう',
    tip: 'Use くれる when someone acts for YOU (教えてくれてありがとう); never use あげる toward yourself.',
    pattern: /くれて|もらえますか|never あげる/i,
  },
  {
    tag: 'comparison_yori',
    label: 'より vs. ほど',
    tip: 'Put より behind the comparison baseline (バスより電車の方が…) and pair ほど with a negative verb.',
    pattern: /より|ほど/i,
  },
  {
    tag: 'evidentials',
    label: 'そう vs. らしい',
    tip: 'Verb stem + そう = direct visual prediction (降りそう); plain form + らしい = heard from others.',
    pattern: /降りそう|美味しいらしい|visual prediction/i,
  },
  {
    tag: 'keigo_register',
    label: 'Humble vs. Respectful Keigo',
    tip: 'Use 拝見する / 伺う for your own humble actions; reserve ご覧になる / いらっしゃる for the other person.',
    pattern: /拝見|伺う|恐縮|により|のため/i,
  },
  {
    tag: 'nuance_contrast',
    label: 'Nuanced Framing & Collocations',
    tip: 'Match adult collocation particles cleanly: 家計に影響する, 事情に配慮する, 優先度で判断する, 違和感を言語化する.',
    pattern: /一理|違和感|優先度|葛藤|配慮|言い換え|要するに|影響する|余韻/i,
  },
];

// Explicit per-route grammar trap map grounded in each route's actual contrast rule.
// Prevents broad substring matching from misclassifying unrelated routes as `ni_vs_de`.
const ROUTE_GRAMMAR_TRAP: Record<string, string> = {
  locate: 'ni_vs_de',
  ask: 'desu_register',
  wait: 'ni_vs_de',
  time: 'ni_vs_de',
  invite: 'volitional_invite',
  arrive: 'te_form_request',
  delay: 'ni_vs_de',
  notice: 'kara_vs_made',
  courtesy: 'desu_register',
  negotiate: 'adj_conjugation',
  drinks: 'ni_vs_de',
  share: 'volitional_invite',
  photos: 'te_form_request',
  rain: 'kasu_vs_kariru',
  books: 'made_vs_madeni',
  pens: 'particle_wa_ga',
  charge: 'adj_conjugation',
  laundry: 'te_form_request',
  tickets: 'counters',
  transferTrain: 'ni_vs_de',
  lost: 'ni_vs_de',
  pickup: 'desu_register',
  greet_name: 'desu_register',
  price_ask: 'particle_wa_ga',
  menu_point: 'desu_register',
  konbini_bag: 'particle_wa_ga',
  time_now: 'made_vs_madeni',
  restaurant_seat: 'counters',
  allergy_food: 'adj_conjugation',
  pay_method: 'ni_vs_de',
  shop_size: 'desu_register',
  clinic_symptom: 'particle_wa_ga',
  wifi_seat: 'desu_register',
  small_talk: 'adj_conjugation',
  hotel_checkin: 'azukeru_vs_azukaru',
  phone_reserve: 'adj_conjugation',
  work_confirm: 'desu_register',
  soft_request: 'desu_register',
  share_opinion: 'desu_register',
  hearsay_impression: 'evidentials',
  try_and_prep: 'te_auxiliaries',
  regret_slip: 'te_auxiliaries',
  favor_gratitude: 'giving_receiving',
  news_headline: 'nuance_contrast',
  anime_review: 'nuance_contrast',
  transit_alert: 'keigo_register',
  sns_reply: 'particle_wa_ga',
  article_summary: 'nuance_contrast',
  compare_reviews: 'comparison_yori',
  formal_cause: 'keigo_register',
  reschedule_polite: 'keigo_register',
  gentle_doublecheck: 'keigo_register',
  keigo_workplace: 'keigo_register',
  formal_closing: 'keigo_register',
  diplomatic_disagree: 'nuance_contrast',
  subtle_unease: 'nuance_contrast',
  weigh_tradeoffs: 'nuance_contrast',
  inner_growth: 'nuance_contrast',
  explain_context: 'nuance_contrast',
  reframe_paraphrase: 'nuance_contrast',
};

export type LivingItemAttemptOutcome = 'clean' | 'recovered' | 'assisted' | 'failed' | 'practice';

export interface LivingConjugationItemState {
  attempts: number;
  cleanPasses: number;
  independentReviews?: number;
  recoveredPasses?: number;
  practiceRepeats?: number;
  hasFailed?: boolean;
  lastFailedAt?: number;
  lastSeen: number;
  lastCleanAt?: number;
  lastOutcome?: LivingItemAttemptOutcome;
}

export interface LivingConjugationProgress {
  formAttempts: number;
  formCleanPasses: number;
  sentenceSolvedIds: string[];
  surgerySolvedIds: string[];
  practicedClasses: string[];
  practicedForms: string[];
  completedModules: string[];
  lastPracticedAt?: number;
  /** Item keys (`${kind}:${itemId}`) that passed cleanly on first attempt of a fresh/later review */
  cleanItemIds?: string[];
  /** Item keys missed first and solved on a later retry within the same exercise (recovered practice) */
  recoveredItemIds?: string[];
  /** Historical record of item keys that ever had a wrong attempt (preserved even after later mastery) */
  failedItemIds?: string[];
  /** Extra practice submissions on already-answered items within the same exercise window */
  practiceRepeats?: number;
  /** Per-item lifecycle timestamps and outcomes for same-exercise vs genuine later-review distinction */
  itemStates?: Record<string, LivingConjugationItemState>;
}

export interface LivingGrammarProgress {
  /** Completed particle/pattern quiz keys -> timestamp first passed cleanly */
  quizzes: Record<string, number>;
  /** Completed sandbox puzzle IDs -> timestamp first solved */
  puzzles: Record<string, number>;
  /** Last remediation timestamp per grammar trap tag (18h cooldown prevents spam-clearing misses!) */
  lastTrapRemediation?: Record<string, number>;
  /** Persistent Practical Conjugation & Sentence Forge mastery */
  conjugation?: LivingConjugationProgress;
  /** Recent processed attempt IDs for strict submission idempotency across arenas */
  recentAttemptIds?: string[];
}

export interface LivingImmersionQuestionProgress {
  attempts: number;
  cleanPasses: number;
  independentReviews?: number;
  recoveredPasses?: number;
  practiceRepeats?: number;
  hasFailed?: boolean;
  lastFailedAt?: number;
  lastSeen: number;
  lastCleanAt?: number;
  lastOutcome?: LivingItemAttemptOutcome;
  jpOnly?: boolean;
  audioFirst?: boolean;
}

export interface LivingImmersionTransferProgress {
  attempts: number;
  cleanPasses: number;
  independentReviews?: number;
  recoveredPasses?: number;
  practiceRepeats?: number;
  hasFailed?: boolean;
  lastFailedAt?: number;
  lastSeen: number;
  lastCleanAt?: number;
  lastOutcome?: LivingItemAttemptOutcome;
}

export interface LivingSenseProgressEntry {
  attempts: number;
  cleanPasses: number;
  lastSeen: number;
  lastCleanAt?: number;
  recoveredPasses?: number;
  practiceRepeats?: number;
  hasFailed?: boolean;
  lastFailedAt?: number;
  lastOutcome?: LivingItemAttemptOutcome;
  lastAttemptId?: string;
}

export interface LivingRecord {
  version: 1;
  serial: number;
  items: Record<string, Skill>;
  focus?: string[];
  current?: string;
  history: EvidenceEvent[];
  pending?: Record<string, { at: number; aids: Aid[] }>;
  grammarWeaknesses?: Record<string, GrammarWeaknessEntry>;
  /** Exact Japanese tiles/words/particles the learner has already studied & locked in Living drills */
  learnedWords?: Record<string, number>;
  /** Sense-level contextual vocabulary mastery (E0 exposure vs E2 clean checks) */
  learnedSenses?: Record<string, LivingSenseProgressEntry>;
  /** Multi-question Japanese-first immersion comprehension progress */
  immersionQuestions?: Record<string, LivingImmersionQuestionProgress>;
  /** Contextual conversation transfer progress */
  immersionTransfers?: Record<string, LivingImmersionTransferProgress>;
  /** Persistent Grammar Lab quiz, sandbox & conjugation mastery */
  grammar?: LivingGrammarProgress;
}
const blank = (): LivingRecord => ({ version: 1, serial: 0, items: {}, history: [] });
const itemKey = (route: Route, step: Step) => route.id + '/' + step;
export function skill(save: PlayerSaveData, route: Route, step: Step) {
  return save.living?.items[itemKey(route, step)];
}

export function restoreLiving(raw?: LivingRecord): LivingRecord | undefined {
  if (!raw || raw.version !== 1 || !Number.isSafeInteger(raw.serial) || raw.serial < 0) return;
  const restored = blank();
  restored.serial = raw.serial;
  if (Array.isArray(raw.focus)) restored.focus=cleanFocus(raw.focus);
  if (routes.some(r=>r.id===raw.current)) restored.current=raw.current;
  const immersionIds = new Set(ALL_IMMERSION_ENCOUNTERS.map((s) => `${s.id}/immersion`));
  const keys = routes.flatMap(route=>steps.map(step=>itemKey(route,step)));
  for(const id of new Set([...Object.keys(raw.items??{}),...Object.keys(raw.pending??{})])) {
    if(wordBank.has(id) || immersionIds.has(id)) keys.push(id);
  }
  for (const key of keys) {
    const aid = raw.pending?.[key];
    if (aid && validTime(aid.at) && Array.isArray(aid.aids)) {
      const aids = knownAids(aid.aids);
      if (aids.length) (restored.pending ??= {})[key] = { at:aid.at, aids };
    }
    const s = raw.items?.[key];
    if (!s || !outcomes.includes(s.outcome) || typeof s.complete !== 'boolean' ||
        !validTime(s.lastSeen) || ![s.lastIndependent,s.attempts,s.xp].every(validCount) ||
        !s.attempts || s.lastIndependent > s.lastSeen) continue;
    const { attempts,lastSeen,lastIndependent,outcome,complete,xp } = s;
    restored.items[key] = {
      attempts,
      lastSeen,
      lastIndependent,
      ...(validCount(s.independentReturns as number) && (s.independentReturns ?? 0) > 0
        ? { independentReturns: s.independentReturns }
        : {}),
      outcome,
      complete,
      xp,
    };
    if (key.endsWith('/change') && (s.choice===0 || s.choice===1)) restored.items[key].choice=s.choice;
  }
  // Keep the compact per-item record authoritative when the bounded journal rolls over.
  let lastId = 0;
  if (Array.isArray(raw.history)) for (const e of raw.history.slice(-120)) {
    if (!e || (e.activity!=='vocab' && e.activity!=='immersion' && !steps.includes(e.activity)) || typeof e.itemId !== 'string' ||
        !Object.hasOwn(restored.items,e.itemId) || !e.itemId.endsWith('/'+e.activity) ||
        !validCount(e.id) || e.id <= lastId || e.id > raw.serial || !outcomes.includes(e.outcome) ||
        !validTime(e.timestamp) || !validCount(e.elapsedMs) || !validCount(e.xp) ||
        !validCount(e.attemptCount) || !e.attemptCount || !Array.isArray(e.aids) ||
        e.rubricRevision !== 1 || e.reviewStatus !== 'practice' || typeof e.contentRevision !== 'string') continue;
    const { id,itemId,activity,timestamp,outcome,attemptCount,elapsedMs,contentRevision,xp } = e;
    restored.history.push({ id,itemId,activity,timestamp,outcome,aids:knownAids(e.aids),
      attemptCount,elapsedMs,contentRevision,rubricRevision:1,reviewStatus,xp });
    lastId = id;
  }
  if (raw.grammarWeaknesses && typeof raw.grammarWeaknesses === 'object') {
    const cleanMap: Record<string, GrammarWeaknessEntry> = {};
    for (const [tag, entry] of Object.entries(raw.grammarWeaknesses)) {
      if (
        !entry ||
        typeof entry !== 'object' ||
        typeof entry.label !== 'string' ||
        !validCount(entry.misses) ||
        !validCount(entry.recoveries) ||
        !validTime(entry.lastSeen) ||
        typeof entry.lastRouteId !== 'string'
      ) continue;
      cleanMap[tag] = {
        tag,
        label: entry.label,
        misses: entry.misses,
        recoveries: entry.recoveries,
        lastSeen: entry.lastSeen,
        lastRouteId: entry.lastRouteId,
        tip: typeof entry.tip === 'string' ? entry.tip : '',
      };
    }
    if (Object.keys(cleanMap).length) restored.grammarWeaknesses = cleanMap;
  }
  if (raw.learnedWords && typeof raw.learnedWords === 'object') {
    const cleanWords: Record<string, number> = {};
    for (const [w, ts] of Object.entries(raw.learnedWords)) {
      const cleanW = w.trim();
      if (cleanW && cleanW.length <= 24 && validTime(ts)) {
        cleanWords[cleanW] = ts;
      }
    }
    if (Object.keys(cleanWords).length) restored.learnedWords = cleanWords;
  }
  if (raw.learnedSenses && typeof raw.learnedSenses === 'object') {
    const cleanSenses: Record<string, LivingSenseProgressEntry> = {};
    for (const [id, entry] of Object.entries(raw.learnedSenses)) {
      const cleanId = id.trim();
      if (
        !cleanId ||
        cleanId.length > 80 ||
        !entry ||
        typeof entry !== 'object' ||
        !validCount(entry.attempts) ||
        !validCount(entry.cleanPasses) ||
        !validTime(entry.lastSeen)
      ) continue;
      const validSenseOutcome =
        entry.lastOutcome === 'clean' ||
        entry.lastOutcome === 'recovered' ||
        entry.lastOutcome === 'assisted' ||
        entry.lastOutcome === 'failed' ||
        entry.lastOutcome === 'practice'
          ? entry.lastOutcome
          : undefined;
      cleanSenses[cleanId] = {
        attempts: entry.attempts,
        cleanPasses: Math.min(entry.attempts, entry.cleanPasses),
        lastSeen: entry.lastSeen,
        ...(validTime(entry.lastCleanAt as number) ? { lastCleanAt: entry.lastCleanAt } : {}),
        ...(validCount(entry.recoveredPasses as number) && (entry.recoveredPasses as number) > 0
          ? { recoveredPasses: entry.recoveredPasses }
          : {}),
        ...(validCount(entry.practiceRepeats as number) && (entry.practiceRepeats as number) > 0
          ? { practiceRepeats: entry.practiceRepeats }
          : {}),
        ...(entry.hasFailed ? { hasFailed: true } : {}),
        ...(validTime(entry.lastFailedAt as number) ? { lastFailedAt: entry.lastFailedAt } : {}),
        ...(validSenseOutcome ? { lastOutcome: validSenseOutcome } : {}),
        ...(typeof entry.lastAttemptId === 'string' && entry.lastAttemptId.trim().length > 0
          ? { lastAttemptId: entry.lastAttemptId.trim().slice(0, 120) }
          : {}),
      };
    }
    if (Object.keys(cleanSenses).length) restored.learnedSenses = cleanSenses;
  }
  if (raw.immersionQuestions && typeof raw.immersionQuestions === 'object') {
    const cleanQ: Record<string, LivingImmersionQuestionProgress> = {};
    for (const [id, entry] of Object.entries(raw.immersionQuestions)) {
      const cleanId = id.trim();
      if (
        !cleanId ||
        cleanId.length > 140 ||
        !entry ||
        typeof entry !== 'object' ||
        !validCount(entry.attempts) ||
        !validCount(entry.cleanPasses) ||
        !validTime(entry.lastSeen)
      ) continue;
      const validItemOutcome = (v: unknown): LivingItemAttemptOutcome | undefined =>
        v === 'clean' || v === 'recovered' || v === 'assisted' || v === 'failed' || v === 'practice'
          ? v
          : undefined;
      const lastOutcomeQ = validItemOutcome(entry.lastOutcome);
      cleanQ[cleanId] = {
        attempts: entry.attempts,
        cleanPasses: Math.min(entry.attempts, entry.cleanPasses),
        lastSeen: entry.lastSeen,
        ...(validCount(entry.independentReviews as number) && (entry.independentReviews as number) > 0
          ? { independentReviews: Math.min(entry.attempts, entry.independentReviews as number) }
          : {}),
        ...(validCount(entry.recoveredPasses as number) && (entry.recoveredPasses as number) > 0
          ? { recoveredPasses: entry.recoveredPasses }
          : {}),
        ...(validCount(entry.practiceRepeats as number) && (entry.practiceRepeats as number) > 0
          ? { practiceRepeats: entry.practiceRepeats }
          : {}),
        ...(entry.hasFailed ? { hasFailed: true } : {}),
        ...(validTime(entry.lastFailedAt as number) ? { lastFailedAt: entry.lastFailedAt } : {}),
        ...(validTime(entry.lastCleanAt as number) ? { lastCleanAt: entry.lastCleanAt } : {}),
        ...(lastOutcomeQ ? { lastOutcome: lastOutcomeQ } : {}),
        ...(entry.jpOnly ? { jpOnly: true } : {}),
        ...(entry.audioFirst ? { audioFirst: true } : {}),
      };
    }
    if (Object.keys(cleanQ).length) restored.immersionQuestions = cleanQ;
  }
  if (raw.immersionTransfers && typeof raw.immersionTransfers === 'object') {
    const cleanT: Record<string, LivingImmersionTransferProgress> = {};
    for (const [id, entry] of Object.entries(raw.immersionTransfers)) {
      const cleanId = id.trim();
      if (
        !cleanId ||
        cleanId.length > 140 ||
        !entry ||
        typeof entry !== 'object' ||
        !validCount(entry.attempts) ||
        !validCount(entry.cleanPasses) ||
        !validTime(entry.lastSeen)
      ) continue;
      const lastOutcomeT =
        entry.lastOutcome === 'clean' ||
        entry.lastOutcome === 'recovered' ||
        entry.lastOutcome === 'assisted' ||
        entry.lastOutcome === 'failed' ||
        entry.lastOutcome === 'practice'
          ? entry.lastOutcome
          : undefined;
      cleanT[cleanId] = {
        attempts: entry.attempts,
        cleanPasses: Math.min(entry.attempts, entry.cleanPasses),
        lastSeen: entry.lastSeen,
        ...(validCount(entry.independentReviews as number) && (entry.independentReviews as number) > 0
          ? { independentReviews: Math.min(entry.attempts, entry.independentReviews as number) }
          : {}),
        ...(validCount(entry.recoveredPasses as number) && (entry.recoveredPasses as number) > 0
          ? { recoveredPasses: entry.recoveredPasses }
          : {}),
        ...(validCount(entry.practiceRepeats as number) && (entry.practiceRepeats as number) > 0
          ? { practiceRepeats: entry.practiceRepeats }
          : {}),
        ...(entry.hasFailed ? { hasFailed: true } : {}),
        ...(validTime(entry.lastFailedAt as number) ? { lastFailedAt: entry.lastFailedAt } : {}),
        ...(validTime(entry.lastCleanAt as number) ? { lastCleanAt: entry.lastCleanAt } : {}),
        ...(lastOutcomeT ? { lastOutcome: lastOutcomeT } : {}),
      };
    }
    if (Object.keys(cleanT).length) restored.immersionTransfers = cleanT;
  }
  if (raw.grammar && typeof raw.grammar === 'object') {
    const quizzes: Record<string, number> = {};
    const puzzles: Record<string, number> = {};
    const lastTrapRemediation: Record<string, number> = {};
    if (raw.grammar.quizzes && typeof raw.grammar.quizzes === 'object') {
      for (const [k, ts] of Object.entries(raw.grammar.quizzes)) {
        if (k.trim() && k.length <= 40 && validTime(ts)) quizzes[k.trim()] = ts;
      }
    }
    if (raw.grammar.puzzles && typeof raw.grammar.puzzles === 'object') {
      for (const [k, ts] of Object.entries(raw.grammar.puzzles)) {
        if (k.trim() && k.length <= 40 && validTime(ts)) puzzles[k.trim()] = ts;
      }
    }
    if (raw.grammar.lastTrapRemediation && typeof raw.grammar.lastTrapRemediation === 'object') {
      for (const [k, ts] of Object.entries(raw.grammar.lastTrapRemediation)) {
        if (k.trim() && k.length <= 40 && validTime(ts)) lastTrapRemediation[k.trim()] = ts;
      }
    }
    let conjugation: LivingConjugationProgress | undefined;
    const rawConj = raw.grammar.conjugation;
    if (rawConj && typeof rawConj === 'object') {
      const cleanStrList = (arr: unknown): string[] =>
        Array.isArray(arr)
          ? [...new Set(arr.filter((v): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= 80).map((v) => v.trim()))]
          : [];
      const formAttempts = validCount(rawConj.formAttempts) ? rawConj.formAttempts : 0;
      const formCleanPasses = validCount(rawConj.formCleanPasses)
        ? Math.min(formAttempts, rawConj.formCleanPasses)
        : 0;
      const sentenceSolvedIds = cleanStrList(rawConj.sentenceSolvedIds);
      const surgerySolvedIds = cleanStrList(rawConj.surgerySolvedIds);
      const practicedClasses = cleanStrList(rawConj.practicedClasses);
      const practicedForms = cleanStrList(rawConj.practicedForms);
      const completedModules = cleanStrList(rawConj.completedModules);
      const cleanItemIds = cleanStrList(rawConj.cleanItemIds);
      const recoveredItemIds = cleanStrList(rawConj.recoveredItemIds);
      const failedItemIds = cleanStrList(rawConj.failedItemIds);
      const practiceRepeats = validCount(rawConj.practiceRepeats as number) ? (rawConj.practiceRepeats as number) : 0;
      const cleanItemStates: Record<string, LivingConjugationItemState> = {};
      if (rawConj.itemStates && typeof rawConj.itemStates === 'object') {
        for (const [k, st] of Object.entries(rawConj.itemStates)) {
          const cleanKey = k.trim();
          if (
            !cleanKey ||
            cleanKey.length > 100 ||
            !st ||
            typeof st !== 'object' ||
            !validCount(st.attempts) ||
            !validCount(st.cleanPasses) ||
            !validTime(st.lastSeen)
          ) continue;
          const lastOutcomeC =
            st.lastOutcome === 'clean' ||
            st.lastOutcome === 'recovered' ||
            st.lastOutcome === 'assisted' ||
            st.lastOutcome === 'failed' ||
            st.lastOutcome === 'practice'
              ? st.lastOutcome
              : undefined;
          cleanItemStates[cleanKey] = {
            attempts: st.attempts,
            cleanPasses: Math.min(st.attempts, st.cleanPasses),
            lastSeen: st.lastSeen,
            ...(validCount(st.independentReviews as number) && (st.independentReviews as number) > 0
              ? { independentReviews: Math.min(st.attempts, st.independentReviews as number) }
              : {}),
            ...(validCount(st.recoveredPasses as number) && (st.recoveredPasses as number) > 0
              ? { recoveredPasses: st.recoveredPasses }
              : {}),
            ...(validCount(st.practiceRepeats as number) && (st.practiceRepeats as number) > 0
              ? { practiceRepeats: st.practiceRepeats }
              : {}),
            ...(st.hasFailed ? { hasFailed: true } : {}),
            ...(validTime(st.lastFailedAt as number) ? { lastFailedAt: st.lastFailedAt } : {}),
            ...(validTime(st.lastCleanAt as number) ? { lastCleanAt: st.lastCleanAt } : {}),
            ...(lastOutcomeC ? { lastOutcome: lastOutcomeC } : {}),
          };
        }
      }
      if (
        formAttempts > 0 ||
        sentenceSolvedIds.length > 0 ||
        surgerySolvedIds.length > 0 ||
        completedModules.length > 0 ||
        recoveredItemIds.length > 0 ||
        failedItemIds.length > 0 ||
        Object.keys(cleanItemStates).length > 0
      ) {
        conjugation = {
          formAttempts,
          formCleanPasses,
          sentenceSolvedIds,
          surgerySolvedIds,
          practicedClasses,
          practicedForms,
          completedModules,
          ...(cleanItemIds.length ? { cleanItemIds } : {}),
          ...(recoveredItemIds.length ? { recoveredItemIds } : {}),
          ...(failedItemIds.length ? { failedItemIds } : {}),
          ...(practiceRepeats > 0 ? { practiceRepeats } : {}),
          ...(Object.keys(cleanItemStates).length ? { itemStates: cleanItemStates } : {}),
          ...(validTime(rawConj.lastPracticedAt as number) ? { lastPracticedAt: rawConj.lastPracticedAt } : {}),
        };
      }
    }
    const recentAttemptIds = Array.isArray(raw.grammar.recentAttemptIds)
      ? Array.from(
          new Set(
            raw.grammar.recentAttemptIds
              .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
              .map((id) => id.trim().slice(0, 120))
          )
        ).slice(-120)
      : [];
    if (
      Object.keys(quizzes).length ||
      Object.keys(puzzles).length ||
      Object.keys(lastTrapRemediation).length ||
      conjugation ||
      recentAttemptIds.length
    ) {
      restored.grammar = {
        quizzes,
        puzzles,
        ...(Object.keys(lastTrapRemediation).length ? { lastTrapRemediation } : {}),
        ...(conjugation ? { conjugation } : {}),
        ...(recentAttemptIds.length ? { recentAttemptIds } : {}),
      };
    }
  }
  return restored;
}

export type GrammarPracticeCanonicalOutcome =
  | 'first_clean'
  | 'delayed_clean'
  | 'recovered'
  | 'assisted'
  | 'practice_repeat'
  | 'failed';

export function classifyGrammarPracticeAttempt(
  save: PlayerSaveData,
  params: {
    kind: 'quiz' | 'puzzle';
    id: string;
    correct?: boolean;
    wrongAttempts?: number;
    assisted?: boolean;
    now?: number;
  }
): {
  kind: GrammarPracticeCanonicalOutcome;
  isIndependentClean: boolean;
  isFirstTimeCompletion: boolean;
  isDelayedReview: boolean;
} {
  const cleanId = params.id.trim();
  const now = params.now ?? Date.now();
  const isCorrect = params.correct !== false;
  const wrongCount = Math.max(0, Math.round(params.wrongAttempts ?? (isCorrect ? 0 : 1)));
  const isAssisted = Boolean(params.assisted);
  const bucket =
    params.kind === 'quiz' ? save.living?.grammar?.quizzes : save.living?.grammar?.puzzles;
  const prevTs = cleanId ? (bucket?.[cleanId] ?? 0) : 0;
  const alreadyCompleted = prevTs > 0;
  const withinSameWindow = alreadyCompleted && now - prevTs < interval;

  if (!isCorrect) {
    return { kind: 'failed', isIndependentClean: false, isFirstTimeCompletion: false, isDelayedReview: false };
  }
  if (isAssisted) {
    return { kind: 'assisted', isIndependentClean: false, isFirstTimeCompletion: false, isDelayedReview: false };
  }
  if (wrongCount > 0) {
    return { kind: 'recovered', isIndependentClean: false, isFirstTimeCompletion: false, isDelayedReview: false };
  }
  if (withinSameWindow) {
    return { kind: 'practice_repeat', isIndependentClean: false, isFirstTimeCompletion: false, isDelayedReview: false };
  }
  if (alreadyCompleted) {
    return { kind: 'delayed_clean', isIndependentClean: true, isFirstTimeCompletion: false, isDelayedReview: true };
  }
  return { kind: 'first_clean', isIndependentClean: true, isFirstTimeCompletion: true, isDelayedReview: false };
}

/**
 * Persists a Grammar Lab quiz or Build Sandbox completion with anti-farming XP (+6 once per ID),
 * full preservation of all sibling `record.grammar` fields (including `conjugation`), honest
 * wrong-attempt / assisted evidence classification, idempotent `attemptId` handling, and bounded
 * 18h-cooldown remediation credit on matching `grammarWeaknesses` traps.
 */
export function recordGrammarPractice(
  save: PlayerSaveData,
  params: {
    kind: 'quiz' | 'puzzle';
    id: string;
    trapTag?: string;
    now?: number;
    correct?: boolean;
    wrongAttempts?: number;
    assisted?: boolean;
    aidsUsed?: string[];
    elapsedMs?: number;
    attemptId?: string;
  }
): {
  save: PlayerSaveData;
  xpAwarded: number;
  cooledTrapLabel?: string;
  canonicalOutcome: GrammarPracticeCanonicalOutcome;
  duplicate?: boolean;
} {
  const cleanId = params.id.trim();
  if (!cleanId) {
    return { save, xpAwarded: 0, canonicalOutcome: 'failed' };
  }
  const now = params.now ?? Date.now();
  const record = save.living ?? blank();
  const attemptId = params.attemptId?.trim() || undefined;
  const existingAttemptIds = record.grammar?.recentAttemptIds ?? [];
  if (attemptId && existingAttemptIds.includes(attemptId)) {
    return {
      save,
      xpAwarded: 0,
      canonicalOutcome: 'practice_repeat',
      duplicate: true,
    };
  }

  const cls = classifyGrammarPracticeAttempt(save, {
    kind: params.kind,
    id: cleanId,
    correct: params.correct,
    wrongAttempts: params.wrongAttempts,
    assisted: params.assisted,
    now,
  });

  // Preserve the ENTIRE existing grammar tree (including `conjugation` and any future fields!)
  const prevGrammar: LivingGrammarProgress = {
    ...(record.grammar ?? {}),
    quizzes: { ...(record.grammar?.quizzes ?? {}) },
    puzzles: { ...(record.grammar?.puzzles ?? {}) },
    lastTrapRemediation: { ...(record.grammar?.lastTrapRemediation ?? {}) },
    ...(attemptId
      ? { recentAttemptIds: [...existingAttemptIds, attemptId].slice(-120) }
      : record.grammar?.recentAttemptIds
        ? { recentAttemptIds: [...record.grammar.recentAttemptIds] }
        : {}),
  };
  const bucket = params.kind === 'quiz' ? prevGrammar.quizzes : prevGrammar.puzzles;
  if (cls.isIndependentClean) {
    bucket[cleanId] = now;
  }

  const xpAwarded = cls.isFirstTimeCompletion
    ? Math.max(4, Math.round(6 * getRankXpMultiplier(save)))
    : 0;

  // Track misses on active grammar traps and apply bounded 18h remediation credit on clean passes only
  let grammarWeaknesses = record.grammarWeaknesses ? { ...record.grammarWeaknesses } : undefined;
  let cooledTrapLabel: string | undefined;
  if (params.trapTag) {
    if (cls.kind === 'failed') {
      const meta = GRAMMAR_TRAP_CATALOG.find((t) => t.tag === params.trapTag);
      const prevEntry = grammarWeaknesses?.[params.trapTag];
      grammarWeaknesses = {
        ...(grammarWeaknesses ?? {}),
        [params.trapTag]: {
          tag: params.trapTag,
          label: prevEntry?.label ?? meta?.label ?? params.trapTag,
          misses: (prevEntry?.misses ?? 0) + 1,
          recoveries: prevEntry?.recoveries ?? 0,
          lastSeen: now,
          lastRouteId: prevEntry?.lastRouteId ?? 'particle_arena',
          tip: prevEntry?.tip ?? meta?.tip ?? 'Match the particle to the verb and semantic role.',
        },
      };
    } else if (cls.isIndependentClean && grammarWeaknesses?.[params.trapTag]) {
      const lastRem = prevGrammar.lastTrapRemediation?.[params.trapTag] ?? 0;
      if (now - lastRem >= interval) {
        const prevEntry = grammarWeaknesses[params.trapTag];
        grammarWeaknesses[params.trapTag] = {
          ...prevEntry,
          recoveries: prevEntry.recoveries + 1,
          lastSeen: now,
        };
        prevGrammar.lastTrapRemediation![params.trapTag] = now;
        cooledTrapLabel = prevEntry.label;
      }
    }
  }

  // Same-window clean repeat without trap remediation or explicit attemptId keeps save untouched
  if (cls.kind === 'practice_repeat' && !cooledTrapLabel && !attemptId) {
    return { save, xpAwarded: 0, canonicalOutcome: 'practice_repeat' };
  }

  const { dailyStreak, activeDate } = computeNextDailyStreak(save.lastActiveDate, save.dailyStreak, now);
  const nextSave: PlayerSaveData = {
    ...save,
    totalXp: save.totalXp + xpAwarded,
    ...(cls.isIndependentClean ? { dailyStreak, lastActiveDate: activeDate } : {}),
    living: {
      ...record,
      ...(grammarWeaknesses ? { grammarWeaknesses } : {}),
      grammar: prevGrammar,
    },
  };
  const modality: ResponseModality = params.kind === 'quiz' ? 'mcq_k' : 'slot_sandbox';
  const rawElapsed = Math.max(500, Math.round(params.elapsedMs ?? 6500));
  const engaged = computeEngagedActiveMs({ rawElapsedMs: rawElapsed, modality });
  const targetUri = grammarUri(params.trapTag ?? cleanId);
  const wrongCount = Math.max(0, Math.round(params.wrongAttempts ?? (cls.kind === 'failed' ? 1 : 0)));
  const aidsUsed =
    params.aidsUsed && params.aidsUsed.length > 0
      ? [...new Set(params.aidsUsed)]
      : cls.kind === 'assisted'
        ? ['coach']
        : [];
  const ledgerTier: EpistemicTier =
    cls.kind === 'practice_repeat'
      ? 'E0_EXPOSURE'
      : cls.kind === 'assisted' || cls.kind === 'recovered'
        ? 'E1_SCAFFOLDED'
        : cls.kind === 'delayed_clean'
          ? 'E4_DELAYED_RECALL'
          : params.kind === 'quiz'
            ? 'E2_RECOGNITION'
            : 'E3_PRODUCTION';
  const ledgerOutcome =
    cls.kind === 'practice_repeat'
      ? 'exposed'
      : cls.kind === 'assisted'
        ? 'assisted'
        : cls.kind === 'recovered' || cooledTrapLabel
          ? 'recovered'
          : cls.isIndependentClean
            ? 'clean'
            : 'failed';
  attachLedgerDrafts(nextSave, {
    sessionId: `grammar_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: wrongCount + 1,
    ts: now,
    arena: 'living_grammar',
    contentRevision: 1,
    modality,
    tier: ledgerTier,
    outcome: ledgerOutcome,
    wrongAttempts: wrongCount,
    aidsUsed,
    primaryUri: targetUri,
    facets: [{ facet: 'grammar', uri: targetUri }],
    activeMs: engaged.activeMs,
    elapsedMs: rawElapsed,
    timingProvenance: engaged.timingProvenance,
    ...(attemptId ? { dedupNonce: attemptId } : {}),
    grammarDiagnostics: {
      productionConstraint: params.kind === 'puzzle' ? 'shuffled_tiles' : undefined,
    },
  });
  return {
    xpAwarded,
    cooledTrapLabel,
    canonicalOutcome: cls.kind,
    save: nextSave,
  };
}

/**
 * Persists words/particles the learner just practiced & locked in Sentence Forge
 * so AI.RI tracks what the learner genuinely knows vs. what is brand new in later drills.
 */
export function recordLivingLearnedWords(
  save: PlayerSaveData,
  words: string[],
  now = Date.now()
): PlayerSaveData {
  const clean = [...new Set(words.map((w) => w.trim()).filter((w) => w.length > 0 && w.length <= 24))];
  if (!clean.length) return save;
  const living: LivingRecord = {
    ...(save.living ?? blank()),
    learnedWords: { ...(save.living?.learnedWords ?? {}) },
  };
  let changed = false;
  for (const w of clean) {
    if (!living.learnedWords![w]) {
      living.learnedWords![w] = now;
      changed = true;
    }
  }
  if (!changed) return save;
  return { ...save, living };
}

/** Each checked Sentence Forge drill teaches words. The last drill also
 * completes Build, so only that drill goes through the full skill reducer.
 * Earlier guided prompts stay visible if the player leaves partway through. */
export function recordCompletedBuildDrill(
  save: PlayerSaveData,
  sub: Submission,
  words: string[],
  index: number,
  count: number,
): PlayerSaveData {
  if (sub.step !== 'build' || !routes.includes(sub.route) || sub.id !== (save.living?.serial ?? 0) + 1 ||
      !validCount(index) || !validCount(count) || index >= count || !validTime(sub.now)) return save;
  const learned = recordLivingLearnedWords(save, words, sub.now);
  if (index === count - 1) return recordLiving(learned, sub);

  const primaryUri = routeUri(sub.route.id, 'build');
  const elapsedMs = sub.drillElapsedMs ?? sub.elapsedMs;
  const engaged = computeEngagedActiveMs({ rawElapsedMs: elapsedMs, modality: 'kumi_tiles' });
  return attachLedgerDrafts({ ...learned }, {
    sessionId: `living_${Math.floor(sub.now / 1_800_000)}`,
    attemptIndexInSession: index + 1,
    attemptNumberOnItem: (skill(save, sub.route, 'build')?.attempts ?? 0) + 1,
    ts: sub.now, arena: 'living_route', contentRevision: Number(contentRevision) || 1,
    modality: 'kumi_tiles', tier: 'E1_SCAFFOLDED', outcome: 'assisted',
    wrongAttempts: 0, aidsUsed: sub.aids, primaryUri,
    facets: [{ facet: 'grammar', uri: primaryUri }],
    activeMs: engaged.activeMs, elapsedMs, timingProvenance: engaged.timingProvenance,
    grammarDiagnostics: { productionConstraint: 'walkthrough' },
  });
}

export const modelParts = (r: Route) => r.model.split(' ').map(id => senses[id]);
export function modelText(r:Route) {
  const breaks: Record<string,number> = {
    locate:1, invite:1, delay:1, arrive:3, courtesy:3, negotiate:4,
    greet_name:1, work_confirm:1,
  };
  return modelParts(r).map(([word],i) => (breaks[r.id] === i ? '、' : '') + word).join('') +
    (['invite','photos','rain'].includes(r.id) ? '？' : '。');
}
export function prompt(r: Route, step: Step, save?:PlayerSaveData) {
  if(step==='reply' && r.world && save && skill(save,r,'change')?.choice===1) return r.world.otherReply;
  if (step === 'change') return r.turns[0];
  if (step === 'reply') return r.turns[1];
  return r.transfer[step === 'return' ? 1 : 0];
}

// Expand only authored spans. No global deletion of particles or endings.
const normalize = (s: string) => katakanaToHiragana(s.normalize('NFKC')
  .replace(/[\s、。,.!?！？「」〜～…・]/gu, ''));
const lexemes = Object.values(senses).sort((a,b) => b[0].length - a[0].length);
const variants = new Map<string, Set<string>>();
function spellings(sentence: string) {
  const cached = variants.get(sentence);
  if (cached) return cached;
  let out = new Set(['']);
  let rest = sentence;
  while (rest) {
    const [word, reading, , aliases = []] = lexemes.find(([form]) => rest.startsWith(form)) ??
      [rest[0],rest[0]];
    const forms = new Set([word, reading, ...aliases].map(normalize));
    const next = new Set<string>();
    for (const head of out) for (const form of forms) next.add(head + form);
    rest = rest.slice(word.length);
    out = next;
  }
  variants.set(sentence, out);
  return out;
}

export function evaluateLine(r: Route, step: Step, input: string, save?:PlayerSaveData) {
  const value = normalize(input);
  const alternatives = step === 'build' ? [modelText(r)] :
    step === 'listen' ? [r.listen[2]] : prompt(r, step, save).slice(2);
  const split = r.world?.branchSplit ?? 2;
  const choice = r.world && step==='change' && alternatives.slice(split).some(a=>spellings(a).has(value)) ? 1 : 0;
  const example = choice === 1 ? alternatives[split] : alternatives[0];
  const match = step === 'build' || step === 'listen'
    ? value === normalize(example) : alternatives.some(a => spellings(a).has(value));
  if (value && match) {
    return { verdict: 'match' as const, example, note:
      step === 'listen' ? 'The key detail you caught is 「' + example + '」.' :
      step === 'build' ? 'Every phrase snapped into place. Listen to the full sentence, then try changing the situation.' : value === normalize(example) ? 'Correct. Just the result I expected. That comes across naturally and clearly.' :
        'That comes across cleanly too. Another common phrasing is 「' + example + '」.' };
  }
  const miss = (note: string) => ({ verdict: 'miss' as const, note, example });
  if (step === 'listen') return miss('Listen again for the detail that changes the answer. You can also open the transcript.');
  // Run targeted contrasts on kana even when a learner mixes writing systems.
  let kana = value;
  for (const [word,reading] of lexemes) kana = kana.replaceAll(normalize(word), normalize(reading));
  kana = kana.replaceAll('時','じ').replaceAll('会わない','あわない').replaceAll('会おう','あおう');
  if (r.id === 'invite' && step === 'reply' && /あわない$/.test(kana))
    return miss('That works as a question. To make a direct proposal, use the volitional 会おう.');
  if (r.world && step==='reply' && save) {
    const savedBranch = skill(save,r,'change')?.choice===1 ? 1 : 0;
    const opposite = savedBranch===1 ? r.turns[1] : r.world.otherReply;
    const pickedExample = r.turns[0][2 + (savedBranch === 1 ? split : 0)];
    if(opposite.slice(2).some(a=>spellings(a).has(value))) return miss('That reply fits the other choice. Follow the last question about 「'+pickedExample+'」.');
  }
  // Contrast checks must also recognize the *incorrect* conjugations, which
  // intentionally are not aliases in the acceptance list.
  if(r.world) {
    for(const [form,reading] of Object.entries({
      撮:'と',載:'の',分け:'わけ',貸:'か',借:'か',欲:'ほ',返:'かえ',切れ:'きれ',空く:'あく',
      乗り換え:'のりかえ',乗り:'のり',置き:'おき',忘れ:'わすれ',伺:'うかが',人:'にん',枚:'まい',
    })) kana=kana.replaceAll(form,reading);
  }
  if (r.contrast[0].test(kana)) return miss(r.contrast[1]);
  if (step === 'build') return miss('Try the model order for this exercise. ' + r.tip);
  if (r.id === 'arrive' && step === 'change' && /れんらくする/.test(kana))
    return miss('That promises a message. The task asks the other person to send one. Try the て form.');
  if (r.id === 'arrive' && step === 'reply' && /れんらくして/.test(kana))
    return miss('The sender has changed. Finish with する to make your own promise.');
  if (r.id === 'notice' && step === 'change' && /みなみぐち/.test(kana))
    return miss('南口 comes before から. Read the place after から to find the new meeting point.');
  return { verdict: 'uncertain' as const, example, note:
    'I can’t verify this wording offline. It may be valid. Compare the example or try a different phrasing.' };
}

const DAY_MS = 86_400_000;
const MAX_VITERBI_HISTORY = 32;

function getRouteKanjiList(route: Route): string[] {
  return routeKanji.get(route.id) ?? [];
}

/**
 * Identifies the primary recurring grammar/particle contrast tag touched by a route or miss note.
 */
export function detectGrammarTrapForRoute(route: Route, noteText?: string): GrammarTrapMeta | null {
  if (noteText) {
    for (const trap of GRAMMAR_TRAP_CATALOG) {
      if (trap.pattern.test(noteText)) return trap;
    }
  }
  const mappedTag = ROUTE_GRAMMAR_TRAP[route.id];
  if (mappedTag) {
    return GRAMMAR_TRAP_CATALOG.find((t) => t.tag === mappedTag) ?? null;
  }
  const contrastText = route.contrast[1] ?? '';
  for (const trap of GRAMMAR_TRAP_CATALOG) {
    if (trap.pattern.test(contrastText)) return trap;
  }
  return null;
}

/**
 * Recency-weighted Bayesian pressure for a grammar weakness (10-day half-life, 1.35× recovery credit).
 * Ensures genuine mastery cools and retires traps instead of penalizing early slips forever.
 */
export function getGrammarTrapPressure(
  entry: GrammarWeaknessEntry,
  now: number = Date.now()
): number {
  const daysElapsed = Math.max(0, (now - entry.lastSeen) / DAY_MS);
  const recencyDecay = Math.pow(0.5, daysElapsed / 10);
  const weightedMisses = entry.misses * Math.max(0.35, recencyDecay);
  const net = weightedMisses - entry.recoveries * 1.35;
  return Math.max(0, Number(net.toFixed(2)));
}

export function getTopGrammarWeaknesses(
  save: PlayerSaveData,
  limit = 4,
  now: number = Date.now()
): GrammarWeaknessEntry[] {
  const map = save.living?.grammarWeaknesses;
  if (!map) return [];
  return Object.values(map)
    .map((entry) => ({ entry, pressure: getGrammarTrapPressure(entry, now) }))
    .filter(({ pressure }) => pressure > 0.25)
    .sort((a, b) => b.pressure - a.pressure || b.entry.lastSeen - a.entry.lastSeen)
    .slice(0, limit)
    .map((x) => x.entry);
}

export function getGrammarCoachingCue(
  save: PlayerSaveData,
  route: Route,
  now: number = Date.now()
): GrammarWeaknessEntry | null {
  const trap = detectGrammarTrapForRoute(route);
  if (!trap) return null;
  const entry = save.living?.grammarWeaknesses?.[trap.tag];
  if (!entry || getGrammarTrapPressure(entry, now) <= 0.25) return null;
  return entry;
}

/**
 * Computes an FSRS-informed recall interval for a route's delayed `return` step.
 * Preserves the exact 18-hour baseline (`interval`) for a route's first delayed return
 * when no prior return cycles or existing kanji FSRS stability exist, then scales up
 * smoothly (18h -> 36h -> 3d -> 7d -> 14d -> 30d) as stability & independent returns grow.
 */
export function computeReturnIntervalMs(save: PlayerSaveData, r: Route): number {
  const retRecord = skill(save, r, 'return');
  const activeTrap = getGrammarCoachingCue(save, r);
  if (retRecord?.outcome === 'failed' || retRecord?.outcome === 'uncertain' || activeTrap) {
    return interval;
  }

  const historyReturnCount = (save.living?.history ?? []).filter(
    (e) => e.itemId === itemKey(r, 'return') && e.outcome === 'independent'
  ).length;
  // Persistent per-item counter prevents history rollover past 120 events from collapsing the interval.
  const returnIndependentCount = Math.max(
    retRecord?.independentReturns ?? 0,
    historyReturnCount
  );
  const priorSteps = steps.slice(1, 5).map((st) => skill(save, r, st));
  const independentSteps = priorSteps.filter((s) => s?.lastIndependent).length;

  // Gather FSRS stability from existing kanji already tracked in save.progress.
  const chars = getRouteKanjiList(r);
  const stabilities: number[] = [];
  for (const ch of chars) {
    const p = save.progress[ch];
    if (!p) continue;
    const s = Math.max(p.mode2FsrsStabilityDays ?? 0, p.mode1FsrsStabilityDays ?? 0);
    if (s > 0) stabilities.push(s);
  }
  const avgStabilityDays = stabilities.length
    ? stabilities.reduce((a, b) => a + b, 0) / stabilities.length
    : 0;

  // First delayed check without prior FSRS maturity stays strictly at 18h (`interval`).
  if (returnIndependentCount === 0 && avgStabilityDays < 3.0) {
    return interval;
  }

  let targetHours = 18;
  if (returnIndependentCount >= 3) targetHours = 14 * 24;
  else if (returnIndependentCount === 2) targetHours = 7 * 24;
  else if (returnIndependentCount === 1) targetHours = 72;
  else if (independentSteps >= 3 && avgStabilityDays >= 7) targetHours = 72;
  else if (independentSteps >= 2 && avgStabilityDays >= 3) targetHours = 36;

  // Gentle FSRS stability scaling capped at 30 days.
  if (avgStabilityDays >= 10 && returnIndependentCount >= 1) {
    targetHours = Math.max(targetHours, Math.min(30 * 24, Math.round(avgStabilityDays * 16)));
  }
  return Math.max(interval, targetHours * 3_600_000);
}

export function formatRecallInterval(ms: number): string {
  const hours = Math.max(1, Math.round(ms / 3_600_000));
  if (hours < 48) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function progressFor(save: PlayerSaveData, r: Route, now: number) {
  const records = steps.map(step => skill(save,r,step));
  const done = records.filter(s => s?.complete).length;
  const started = records.some(s => !!s);
  const next = steps.find(step => !skill(save,r,step)?.complete);
  const lastPractice = Math.max(...records.map(s => s?.lastSeen ?? 0));
  const scheduledInterval = computeReturnIntervalMs(save, r);
  const due = next === 'return' && !records.at(-1) ? lastPractice + scheduledInterval : 0;
  const missing = r.requires.filter(id => !save.living?.items[id + '/transfer']?.complete);
  const independent = records.filter(s => s?.lastIndependent).length;
  return { started, done, next, due, ready: due <= now, missing, independent, lastPractice, scheduledInterval };
}

export function recommend(save: PlayerSaveData, now: number) {
  const paths = routes.map(r => ({ r, ...progressFor(save,r,now) }));
  const available = paths.filter(p => p.next && p.ready && !p.missing.length);
  const resume=paths.find(p=>p.r.id===save.living?.current && p.next && p.ready && p.next!=='return');
  const activeWeakTags = new Set(getTopGrammarWeaknesses(save, 3).map((w) => w.tag));
  const weaknessMatch = activeWeakTags.size
    ? available.find((p) => {
        if (p.next === 'return') return false;
        const trap = detectGrammarTrapForRoute(p.r);
        return Boolean(trap && activeWeakTags.has(trap.tag));
      })
    : undefined;
  return (available.find(p => p.next === 'return') ?? resume ?? available.find(p => p.started)
    ?? weaknessMatch ?? available[0] ?? paths.filter(p => p.due).sort((a,b) => a.due - b.due)[0]
    ?? paths.sort((a,b) => a.independent - b.independent)[0]).r;
}

export interface Submission {
  id: number;
  route: Route;
  step: Step;
  answer: string;
  aids: Aid[];
  studied?: boolean;
  /** True when the learner typed Japanese manually rather than snapping tiles only */
  typedInput?: boolean;
  /** Explicit audio playback confirmation for route listen step (P.S. #1 anti-cheat) */
  heardAudio?: boolean;
  now: number;
  elapsedMs: number;
  /** The ledger times just this drill. Existing skill scoring times the full Build step. */
  drillElapsedMs?: number;
  /** Phase 0 v2.2: Permits monotonic HLC clamping when negative cross-device clock skew <= 24h occurs */
  allowClockSkewClamp?: boolean;
  /** Optional 2-Tier Smart Grader override (accepts valid creative Japanese & branch detection) */
  semanticOverride?: {
    verdict: 'match' | 'miss' | 'uncertain';
    choice?: 0 | 1;
    note?: string;
  };
}

// Help remains associated with the prompt across a reload, without storing the draft.
export function noteAid(save:PlayerSaveData, route:Route, step:Step, aid:Aid, now:number) {
  const record = save.living ?? blank();
  const key = itemKey(route,step);
  const previous = record.pending?.[key];
  const current = previous && now - previous.at < interval ? previous.aids : [];
  const pending = { ...record.pending, [key]: { at:now, aids:[...new Set([...current,aid])] } };
  return { ...save, living:{...record,pending,current:route.id} };
}

// Reading a word beside its answer supports the next retrieval. A preview
// never counts as an attempt or changes the lesson in progress.
export function noteWordViews(save:PlayerSaveData, ids:string[], now:number):PlayerSaveData {
  if (!validTime(now)) return save;
  const record=save.living??blank();
  const valid=ids.filter(id=>wordBank.has(id) && (record.pending?.[id]?.at??0)<now);
  if(!valid.length) return save;
  const pending:NonNullable<LivingRecord['pending']>={};
  for(const [id,entry] of Object.entries(record.pending??{})){
    if (now-entry.at<interval) pending[id]=entry;
  }
  for(const id of valid) pending[id]={at:now,aids:['example']};
  return {...save,living:{...record,pending}};
}

const cleanFocus = (chars:string[])=>[...new Set(chars.filter(ch=>typeof ch==='string' && Object.hasOwn(KANJI_BY_CHAR,ch)))];
export function focusKanji(save:PlayerSaveData,chars:string[]):PlayerSaveData {
  return {...save,living:{...save.living??blank(),focus:cleanFocus(chars)}};
}
export function resumeLesson(save:PlayerSaveData,route:Route):PlayerSaveData {
  return {...save,living:{...save.living??blank(),current:route.id}};
}

type Attempt = Omit<Submission,'route'|'step'>;
export function recordWord(save:PlayerSaveData,wordKey:string,sub:Attempt) {
  const w=wordBank.get(wordKey);
  if(!w || typeof sub.answer!=='string') return save;
  return applyEvidence(save,sub,wordKey,'vocab',wordMatches(w,sub.answer)?'match':'uncertain');
}

export function recordImmersion(
  save: PlayerSaveData,
  snippetId: string,
  sub: {
    id: number;
    now: number;
    correct: boolean;
    usedTranslation?: boolean;
    usedFurigana?: boolean;
    audioFirst?: boolean;
    playbackSpeed?: number;
    elapsedMs: number;
    tapLookupCount?: number;
    readingDiagnostics?: Partial<LedgerReadingDiagnostics>;
    /** When inline question reducer already recorded authoritative kanji Aura 3.0 evidence, skip duplicate sync here. */
    skipKanjiAuraSync?: boolean;
  }
): PlayerSaveData {
  const snippet = ALL_IMMERSION_ENCOUNTERS.find((s) => s.id === snippetId) ?? IMMERSION_SNIPPETS.find((s) => s.id === snippetId);
  if (!snippet) return save;
  const aids: Aid[] = [];
  if (sub.usedTranslation) aids.push('translation');
  if (sub.usedFurigana) aids.push('coach');

  const fullJp = snippet.lines.map((l) => l.jp).join('');
  const computedCharCount = fullJp.replace(/\s+/g, '').length;
  const uniqueKanji = indexChars(fullJp);
  let computedKnownRatio: number | undefined;
  if (uniqueKanji.length > 0) {
    let known = 0;
    for (const ch of uniqueKanji) {
      const p = save.progress[ch];
      if (p && (p.correctCount >= 2 || p.mastered)) known += 1;
    }
    computedKnownRatio = Number((known / uniqueKanji.length).toFixed(4));
  }

  const provided = sub.readingDiagnostics;
  const rawTapLookups =
    typeof provided?.tapLookupCount === 'number' && Number.isFinite(provided.tapLookupCount)
      ? Math.max(0, Math.floor(provided.tapLookupCount))
      : typeof sub.tapLookupCount === 'number' && Number.isFinite(sub.tapLookupCount)
        ? Math.max(0, Math.floor(sub.tapLookupCount))
        : undefined;
  const readingActiveMs =
    typeof provided?.readingActiveMs === 'number' && Number.isFinite(provided.readingActiveMs)
      ? Math.max(0, Math.round(provided.readingActiveMs))
      : Math.max(0, Math.round(sub.elapsedMs));
  const jpCharCount =
    typeof provided?.jpCharCount === 'number' && Number.isFinite(provided.jpCharCount) && provided.jpCharCount > 0
      ? Math.round(provided.jpCharCount)
      : computedCharCount;
  const knownKanjiRatioAtRead =
    typeof provided?.knownKanjiRatioAtRead === 'number' && Number.isFinite(provided.knownKanjiRatioAtRead)
      ? Math.max(0, Math.min(1, provided.knownKanjiRatioAtRead))
      : computedKnownRatio;

  const readingDiagnostics: LedgerReadingDiagnostics = {
    channel: provided?.channel ?? snippet.channel,
    difficultyTier: provided?.difficultyTier ?? snippet.tier,
    jpCharCount,
    readingActiveMs,
    ...(typeof knownKanjiRatioAtRead === 'number' ? { knownKanjiRatioAtRead } : {}),
    ...(typeof rawTapLookups === 'number' ? { tapLookupCount: rawTapLookups } : {}),
    ...(provided?.comprehensionSubskill ? { comprehensionSubskill: provided.comprehensionSubskill } : {}),
  };

  return applyEvidence(
    save,
    { id: sub.id, now: sub.now, answer: sub.correct ? 'ok' : 'miss', aids, elapsedMs: sub.elapsedMs },
    `${snippetId}/immersion`,
    'immersion',
    sub.correct ? 'match' : 'miss',
    undefined,
    undefined,
    0,
    {
      readingDiagnostics,
      audioFirst: sub.audioFirst,
      playbackSpeed: sub.playbackSpeed,
      usedFurigana: sub.usedFurigana,
      usedTranslation: sub.usedTranslation,
      skipKanjiAuraSync: sub.skipKanjiAuraSync,
    }
  );
}

export function recordLiving(save: PlayerSaveData, sub: Submission): PlayerSaveData {
  const {route,step,now}=sub;
  if(!routes.includes(route) || !steps.includes(step) || typeof sub.answer!=='string') return save;
  const state=progressFor(save,route,now);
  if(step==='return' && !skill(save,route,step)?.complete && (state.next!==step || !state.ready)) return save;
  const baseEval = evaluateLine(route,step,sub.answer,save);
  const verdict = sub.semanticOverride?.verdict ?? baseEval.verdict;
  const split = route.world?.branchSplit ?? 2;
  const choice = route.world && step === 'change' && (verdict === 'match' || sub.studied)
    ? (sub.semanticOverride?.choice !== undefined
        ? sub.semanticOverride.choice
        : baseEval.example === route.turns[0][2 + split] ? 1 : 0)
    : undefined;
  return applyEvidence(
    save,
    sub,
    itemKey(route,step),
    step,
    verdict,
    choice,
    route.id,
    state.lastPractice,
    { route, note: sub.semanticOverride?.note ?? baseEval.note, typedInput: sub.typedInput, heardAudio: sub.heardAudio }
  );
}

function appendLivingViterbiObs(
  prev: KanjiProgress,
  obs: CognitiveObservation
): NonNullable<KanjiProgress['viterbiHistory']> {
  const existing = Array.isArray(prev.viterbiHistory) ? prev.viterbiHistory : [];
  if (existing.length < MAX_VITERBI_HISTORY) return [...existing, obs];
  const { checkpoint } = decodeKanjiViterbi([existing[0]], { nowMs: existing[0].timestamp });
  return [{ ...existing[1], boundary: checkpoint }, ...existing.slice(2), obs];
}

/**
 * Two-way sync: reinforces FSRS clocks, Viterbi history (with real Hick-Hyman production pace),
 * and Living production counters ONLY for kanji already introduced in `save.progress`.
 * Also logs honest forgetting signals on delayed `return` recall misses. Never creates phantom
 * Mode 1 records, never inflates seenCount/correctCount/mastered, and never duplicates XP.
 */
function syncLivingToExistingProgress(
  save: PlayerSaveData,
  opts: {
    chars: string[];
    activity: EvidenceEvent['activity'];
    now: number;
    elapsedMs: number;
    correct: boolean;
    compoundReading?: string;
    contextId?: string;
    wordKey?: string;
    isJpOnly?: boolean;
    isSentence?: boolean;
    isNuance?: boolean;
    isAdvancedContext?: boolean;
    isUnfamiliar?: boolean;
    typedTargetKey?: string;
    audioFirst?: boolean;
    hibikiLevel?: 'short_line' | 'unfamiliar_sentence' | 'rich_speech';
    attemptId?: string;
  }
): Record<string, KanjiProgress> {
  const targets = opts.chars.filter((ch) => Object.hasOwn(save.progress, ch));
  if (!targets.length) return save.progress;
  const nextProgress = { ...save.progress };
  const facet = opts.activity === 'vocab' ? 'reading' : opts.activity === 'listen' ? 'listening' : 'context';
  const parMs = opts.activity === 'vocab' ? 5200 : opts.activity === 'immersion' ? 14000 : 9500;
  const rawPace = Number.isFinite(opts.elapsedMs) && opts.elapsedMs > 0 ? opts.elapsedMs / parMs : 1.0;
  const paceRatio = Number(Math.max(0.35, Math.min(3.0, rawPace)).toFixed(2));

  for (const ch of targets) {
    const prev = nextProgress[ch];
    if (!prev) continue;
    const clock = skillClock(prev, facet === 'listening' ? 'context' : facet);
    const baseStability =
      (facet === 'listening' ? prev.retrievalV1?.listening?.stability : clock?.stability) ??
      (facet === 'context' ? prev.mode2FsrsStabilityDays : prev.mode1FsrsStabilityDays) ??
      1.0;
    const prevTested = facet === 'listening' ? prev.retrievalV1?.listening?.tested : clock?.tested;
    const elapsedDays = prevTested
      ? Math.max(0, (opts.now - prevTested) / DAY_MS)
      : prev.lastSeenAt
        ? Math.max(0, (opts.now - prev.lastSeenAt) / DAY_MS)
        : 0;
    const proposed = opts.correct
      ? Math.min(365, baseStability * (paceRatio <= 0.95 ? 1.55 : 1.4) + 0.5)
      : Math.max(0.5, baseStability * 0.62);
    const nextStability = Number(
      boundedStability(baseStability, proposed, elapsedDays, opts.correct).toFixed(2)
    );
    const nextClocks = recordClock(prev, facet, opts.now, nextStability, opts.correct);

    const responseModality: ResponseModality =
      opts.activity === 'listen'
        ? 'mcq_binary'
        : opts.activity === 'immersion'
          ? 'mcq_3'
          : opts.activity === 'vocab'
            ? 'typed_kana'
            : opts.typedTargetKey
              ? 'typed_kanji_jp'
              : 'kumi_tiles';
    const choiceCount =
      opts.activity === 'listen' ? 2 : opts.activity === 'immersion' ? 3 : 0;

    const obs: CognitiveObservation = {
      timestamp: opts.now,
      mode: opts.activity === 'listen' ? 'listening' : 'living',
      responseModality,
      correct: opts.correct,
      wrongAttempts: opts.correct ? 0 : 1,
      lost: false,
      usedHint: false,
      paceRatio,
      choiceCount,
      stabilityDaysSnapshot: nextStability,
    };

    const nextMasteredWords = [...(prev.masteredHiraganaWords ?? [])];
    if (
      opts.correct &&
      opts.activity === 'vocab' &&
      opts.compoundReading &&
      !nextMasteredWords.includes(opts.compoundReading)
    ) {
      nextMasteredWords.push(opts.compoundReading);
    }

    // Aura 3.0 evidence update (strictly scoped to constituent kanji already in save.progress)
    const sharedAttemptId = opts.attemptId ?? `liv:${opts.contextId ?? opts.activity}:${opts.now}`;
    let nextAura3 = prev.aura3
      ? normalizeAura3Evidence(prev.aura3)
      : ensureBootstrappedAura3(ch, prev, opts.now);
    if (opts.activity === 'listen' && opts.hibikiLevel) {
      nextAura3 = recordAura3ListeningEvidence(nextAura3, {
        timestamp: opts.now,
        level: opts.hibikiLevel,
        clean: opts.correct,
        heardAudio: true,
        transcriptRevealedBeforeAnswer: false,
        contextId: opts.contextId,
        isUnfamiliar: opts.isUnfamiliar,
        paceRatio,
        elapsedDays,
        attemptId: sharedAttemptId,
      });
      if (opts.correct && opts.isJpOnly) {
        nextAura3 = recordAura3LivingEvidence(nextAura3, {
          timestamp: opts.now,
          clean: true,
          contextId: opts.contextId,
          isJpOnly: true,
          isSentence: true,
          paceRatio,
          elapsedDays,
          attemptId: sharedAttemptId,
        });
      }
    } else {
      nextAura3 = recordAura3LivingEvidence(nextAura3, {
        timestamp: opts.now,
        clean: opts.correct,
        contextId: opts.contextId,
        wordKey: opts.wordKey,
        readingKey: opts.activity === 'vocab' ? opts.compoundReading : undefined,
        vocabWordKey: opts.activity === 'vocab' ? opts.wordKey : undefined,
        isJpOnly: opts.isJpOnly,
        isSentence: opts.isSentence,
        isNuance: opts.isNuance,
        isAdvancedContext: opts.isAdvancedContext,
        isUnfamiliar: opts.isUnfamiliar,
        typedTargetKey: opts.typedTargetKey,
        paceRatio,
        elapsedDays,
        attemptId: sharedAttemptId,
      });
      if (opts.correct && opts.activity === 'immersion' && opts.audioFirst && opts.hibikiLevel) {
        nextAura3 = recordAura3ListeningEvidence(nextAura3, {
          timestamp: opts.now,
          level: opts.hibikiLevel,
          clean: true,
          heardAudio: true,
          transcriptRevealedBeforeAnswer: false,
          contextId: opts.contextId,
          isUnfamiliar: true,
          paceRatio,
          elapsedDays,
          attemptId: sharedAttemptId,
        });
      }
    }

    const updatedProg: KanjiProgress = {
      ...prev,
      retrievalV1: nextClocks,
      ...(opts.correct && facet === 'context' && nextStability > (prev.mode2FsrsStabilityDays ?? 0)
        ? { mode2FsrsStabilityDays: nextStability }
        : {}),
      viterbiHistory: appendLivingViterbiObs(prev, obs),
      ...(opts.correct && (opts.activity === 'transfer' || opts.activity === 'return')
        ? { livingRoutesCompleted: (prev.livingRoutesCompleted ?? 0) + 1 }
        : {}),
      ...(opts.correct && opts.activity === 'immersion'
        ? { livingImmersionReads: (prev.livingImmersionReads ?? 0) + 1 }
        : {}),
      ...(opts.correct && opts.activity === 'vocab'
        ? { livingVocabIndependent: (prev.livingVocabIndependent ?? 0) + 1 }
        : {}),
      ...(opts.correct && opts.activity === 'vocab' && opts.compoundReading
        ? { masteredHiraganaWords: nextMasteredWords }
        : {}),
      ...(nextAura3 ? { aura3: nextAura3 } : {}),
    };
    if (nextAura3) {
      const evaluated = evaluateLiveKanjiAura3(ch, updatedProg, opts.now);
      updatedProg.aura3 = syncAura3PeakTiers(nextAura3, evaluated.tiers, opts.now);
    }
    nextProgress[ch] = updatedProg;
  }
  return nextProgress;
}

// Both activities use one serial, one award per stable ID and the same bounded journal.
function applyEvidence(save:PlayerSaveData,sub:Attempt,itemId:string,step:EvidenceEvent['activity'],
  verdict:ReturnType<typeof evaluateLine>['verdict'],choice?:0|1,current?:string,lastPractice=0,
  meta?:{ route?: Route; note?: string; readingDiagnostics?: LedgerReadingDiagnostics; typedInput?: boolean; heardAudio?: boolean; audioFirst?: boolean; playbackSpeed?: number; usedFurigana?: boolean; usedTranslation?: boolean; skipKanjiAuraSync?: boolean }):PlayerSaveData {
  const record=save.living??blank();
  const {id}=sub;
  const old=record.items[itemId];
  // Architecture v2.2 §2.1: Negative cross-device clock skew within 24h clamps monotonically
  // on multi-device synced profiles (or when allowClockSkewClamp is set), while still rejecting
  // stale single-device duplicate replays!
  let now = sub.now;
  let clockSkewMs = 0;
  const isMultiDeviceProfile = Object.keys(save.profileMeta?.syncVector ?? {}).length >= 2;
  if (old && validTime(now) && now < old.lastSeen) {
    const skew = old.lastSeen - now;
    if ((sub.allowClockSkewClamp || isMultiDeviceProfile) && skew <= DAY_MS) {
      clockSkewMs = skew;
      now = old.lastSeen + 1;
    } else {
      return save;
    }
  }
  if(id!==record.serial+1 || !validCount(id) || !validTime(now) || !Number.isFinite(sub.elapsedMs) ||
      !Array.isArray(sub.aids) || sub.aids.some(a=>!aidTypes.includes(a)) ||
      (!sub.studied && !sub.answer.trim())) return save;
  const pending = {...record.pending};
  const help = pending[itemId];
  const aids = [...new Set([...sub.aids, ...(help && now-help.at < interval ? help.aids : [])])];
  delete pending[itemId];
  const solved = verdict === 'match' && !sub.studied;
  // Rehearsing the same route just before a delayed retry makes it practice.
  const repeatWindow =
    step === 'return' && meta?.route
      ? computeReturnIntervalMs(save, meta.route)
      : interval;
  const repeat = old && now - (step === 'return' ? lastPractice : old.lastSeen) < repeatWindow;
  const outcome: Outcome = sub.studied ? 'studied' :
    !solved ? (verdict === 'uncertain' ? 'uncertain' : 'failed') :
    aids.length || step === 'build' ? 'assisted' :
    repeat && !old.complete ? 'recovered' : repeat ? 'assisted' : 'independent';
  const baseXp = step === 'immersion' ? (outcome === 'independent' ? 8 : 4) : (outcome === 'independent' ? 12 : 4);
  const xp = solved && !old?.xp
    ? Math.round(baseXp * getRankXpMultiplier(save)) : 0;
  const event: EvidenceEvent = {
    id, itemId, activity: step, timestamp: now, outcome, aids,
    attemptCount: (old?.attempts ?? 0) + 1, elapsedMs: Math.max(0,Math.round(sub.elapsedMs)),
    xp, contentRevision, rubricRevision: 1, reviewStatus,
  };
  const nextIndependentReturns =
    step === 'return'
      ? (old?.independentReturns ?? 0) + (outcome === 'independent' ? 1 : 0)
      : old?.independentReturns;
  const item: Skill = {
    ...(choice!==undefined?{choice}:old?.choice!==undefined?{choice:old.choice}:{}),
    attempts: event.attemptCount, lastSeen: now, outcome, xp: (old?.xp ?? 0) + xp,
    lastIndependent: outcome === 'independent' ? now : old?.lastIndependent ?? 0,
    ...(nextIndependentReturns ? { independentReturns: nextIndependentReturns } : {}),
    complete: !!old?.complete || solved || !!sub.studied,
  };

  // Update cross-lesson grammar & particle weakness tracker
  let grammarWeaknesses = record.grammarWeaknesses ? { ...record.grammarWeaknesses } : undefined;
  const trap = meta?.route ? detectGrammarTrapForRoute(meta.route, meta.note) : null;
  if (trap && meta?.route) {
    if (outcome === 'failed') {
      const prevEntry = grammarWeaknesses?.[trap.tag];
      grammarWeaknesses = {
        ...grammarWeaknesses,
        [trap.tag]: {
          tag: trap.tag,
          label: trap.label,
          misses: (prevEntry?.misses ?? 0) + 1,
          recoveries: prevEntry?.recoveries ?? 0,
          lastSeen: now,
          lastRouteId: meta.route.id,
          tip: trap.tip,
        },
      };
    } else if (outcome === 'independent' && grammarWeaknesses?.[trap.tag]) {
      const prevEntry = grammarWeaknesses[trap.tag];
      grammarWeaknesses = {
        ...grammarWeaknesses,
        [trap.tag]: {
          ...prevEntry,
          recoveries: prevEntry.recoveries + 1,
          lastSeen: now,
        },
      };
    }
  }

  // Two-way sync on independent solves (and honest forgetting signal on delayed `return` misses)
  let nextProgress = save.progress;
  if (outcome === 'independent') {
    if (meta?.route) {
      const band = meta.route.band;
      const routeTier =
        band === 'Register' || band === 'Advanced nuance'
          ? 4
          : band === 'Social fluency' || band === 'Media'
            ? 3
            : band === 'Daily life'
              ? 2
              : 1;
      const isJpOnly = !aids.includes('translation');
      const isAdvancedContext = routeTier >= 3 || step === 'transfer';
      const isUnfamiliar = step === 'transfer' || step === 'return';
      const hibikiLevel: 'short_line' | 'unfamiliar_sentence' | 'rich_speech' | undefined =
        step === 'listen' && !aids.includes('transcript') && meta.heardAudio === true
          ? routeTier >= 3
            ? routeTier >= 4
              ? 'rich_speech'
              : 'unfamiliar_sentence'
            : 'short_line'
          : undefined;
      nextProgress = syncLivingToExistingProgress(save, {
        chars: getRouteKanjiList(meta.route),
        activity: step,
        now,
        elapsedMs: sub.elapsedMs,
        correct: true,
        contextId: itemId,
        isJpOnly,
        isSentence: step === 'listen' || step === 'change' || step === 'reply' || step === 'transfer' || step === 'return',
        isAdvancedContext,
        isUnfamiliar,
        typedTargetKey: meta.typedInput ? `${meta.route.id}/${step}` : undefined,
        hibikiLevel,
      });
    } else if (step === 'vocab') {
      const w = wordBank.get(itemId);
      if (w) {
        nextProgress = syncLivingToExistingProgress(save, {
          chars: w.kanji,
          activity: 'vocab',
          now,
          elapsedMs: sub.elapsedMs,
          correct: true,
          contextId: itemId,
          wordKey: w.word,
          compoundReading: w.word.length >= 2 ? w.reading : undefined,
          typedTargetKey: w.word,
          isJpOnly: !aids.includes('translation'),
        });
      }
    } else if (step === 'immersion' && !meta?.skipKanjiAuraSync) {
      const snId = itemId.replace(/\/immersion$/, '');
      const snippet = IMMERSION_SNIPPETS.find((s) => s.id === snId);
      if (snippet) {
        // Scope legacy snippet credit strictly to highlighted target words (anti-inflation!)
        const highlightChars = indexChars((snippet.highlights ?? []).join(''));
        const chars = highlightChars.length > 0 ? highlightChars : indexChars(snippet.lines.map((l) => l.jp).join(''));
        const usedTrans = Boolean(meta?.usedTranslation);
        const usedFuri = Boolean(meta?.usedFurigana);
        const isRich = snippet.tier !== 'Foundation' || (meta?.playbackSpeed ?? 1) >= 1.1;
        nextProgress = syncLivingToExistingProgress(save, {
          chars,
          activity: 'immersion',
          now,
          elapsedMs: sub.elapsedMs,
          correct: true,
          contextId: itemId,
          isJpOnly: !usedTrans,
          isSentence: true,
          isNuance: !usedFuri,
          isUnfamiliar: true,
          audioFirst: Boolean(meta?.audioFirst && !usedFuri),
          hibikiLevel:
            meta?.audioFirst && !usedFuri
              ? isRich
                ? 'rich_speech'
                : 'unfamiliar_sentence'
              : undefined,
        });
      }
    }
  } else if (step === 'return' && outcome === 'failed' && meta?.route) {
    nextProgress = syncLivingToExistingProgress(save, {
      chars: getRouteKanjiList(meta.route),
      activity: 'return',
      now,
      elapsedMs: sub.elapsedMs,
      correct: false,
      contextId: itemId,
    });
  }

  // Update continuous AI.RI memory when meaningful milestones finish.
  // Count `routesCompleted` once per route on `transfer`, and count `return` as a recall session milestone.
  let nextAiriMemory = save.airiMemory;
  const completedRoute = Boolean(meta?.route && !old?.complete && solved && step === 'transfer');
  const completedReturnSession = Boolean(meta?.route && !old?.complete && solved && step === 'return');
  const completedImmersion = Boolean(step === 'immersion' && !old?.complete && solved);
  if (meta?.route || completedImmersion) {
    const tempSave = grammarWeaknesses ? { ...save, living: { ...record, grammarWeaknesses } } : save;
    const topWeak = getTopGrammarWeaknesses(tempSave, 1, now)[0]?.label ?? null;
    const title = meta?.route
      ? meta.route.title
      : IMMERSION_SNIPPETS.find((s) => itemId === `${s.id}/immersion`)?.title ?? 'Immersion';
    nextAiriMemory = updateAiriMemoryFromLiving(save.airiMemory, {
      routeId: meta?.route?.id ?? itemId.replace(/\/immersion$/, ''),
      title,
      step,
      outcome,
      at: now,
      completedRoute,
      completedReturnSession,
      completedImmersion,
      topWeaknessTag: topWeak,
    });
  }

  const {dailyStreak,activeDate} = computeNextDailyStreak(save.lastActiveDate,save.dailyStreak,now);
  const nextSave: PlayerSaveData = { ...save, progress: nextProgress, totalXp: save.totalXp + xp,
    ...(nextAiriMemory !== save.airiMemory ? { airiMemory: nextAiriMemory } : {}),
    ...(solved ? { dailyStreak, lastActiveDate: activeDate } : {}),
    living: { version: 1, serial: id, ...(current || record.current ? {current:current??record.current}:{}),
      ...(record.focus?{focus:record.focus}:{}),
      ...(Object.keys(pending).length ? {pending} : {}),
      ...(grammarWeaknesses && Object.keys(grammarWeaknesses).length ? {grammarWeaknesses} : {}),
      ...(record.learnedWords && Object.keys(record.learnedWords).length ? {learnedWords:record.learnedWords} : {}),
      ...(record.learnedSenses && Object.keys(record.learnedSenses).length ? {learnedSenses:record.learnedSenses} : {}),
      ...(record.immersionQuestions && Object.keys(record.immersionQuestions).length ? {immersionQuestions:record.immersionQuestions} : {}),
      ...(record.immersionTransfers && Object.keys(record.immersionTransfers).length ? {immersionTransfers:record.immersionTransfers} : {}),
      ...(record.grammar ? {grammar:record.grammar} : {}),
      items: { ...record.items, [itemId]: item },
      history: [...record.history,event].slice(-120) } };

  // Emit full-fidelity LedgerEventDraft for Phase 0 transactional commit
  const modality: ResponseModality =
    sub.studied
      ? 'passive_inspect'
      : step === 'listen'
        ? 'mcq_binary'
        : step === 'immersion'
          ? 'mcq_3'
          : step === 'vocab'
            ? 'typed_kana'
            : 'kumi_tiles';
  const tier: EpistemicTier =
    outcome === 'studied'
      ? 'E0_EXPOSURE'
      : outcome === 'assisted'
        ? 'E1_SCAFFOLDED'
        : step === 'transfer' && outcome === 'independent'
          ? 'E5_FAR_TRANSFER'
          : step === 'return'
            ? 'E4_DELAYED_RECALL'
            : step === 'listen' || step === 'immersion'
              ? 'E2_RECOGNITION'
              : 'E3_PRODUCTION';
  const ledgerOutcome =
    outcome === 'studied'
      ? 'exposed'
      : outcome === 'independent'
        ? 'clean'
        : outcome === 'recovered'
          ? 'recovered'
          : outcome === 'assisted'
            ? 'assisted'
            : 'failed';
  const primaryUri =
    step === 'vocab'
      ? wordUri(itemId)
      : step === 'immersion'
        ? immersionUri(itemId.replace(/\/immersion$/, ''))
        : routeUri(meta?.route?.id ?? itemId.split('/')[0], step);
  const ledgerElapsedMs = step === 'build' ? sub.drillElapsedMs ?? event.elapsedMs : event.elapsedMs;
  const engaged = computeEngagedActiveMs({
    rawElapsedMs: ledgerElapsedMs,
    modality,
    clockSkewAdjusted: clockSkewMs > 0,
  });
  const routeKanji = meta?.route ? getRouteKanjiList(meta.route).map((ch) => kanjiUri(ch)) : [];
  const elapsedDaysSinceLastTest =
    old?.lastSeen && now >= old.lastSeen ? Number(((now - old.lastSeen) / DAY_MS).toFixed(4)) : undefined;

  return attachLedgerDrafts(nextSave, {
    sessionId: `living_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: event.attemptCount,
    ts: now,
    arena: step === 'vocab' ? 'living_vocab' : step === 'immersion' ? 'living_immersion' : 'living_route',
    contentRevision: Number(contentRevision) || 1,
    modality,
    ...(step === 'listen' ? { choiceSpace: { k: 2 } } : step === 'immersion' ? { choiceSpace: { k: 3 } } : {}),
    tier,
    outcome: ledgerOutcome,
    wrongAttempts: ledgerOutcome === 'failed' ? 1 : 0,
    aidsUsed: aids,
    primaryUri,
    skillUris: [primaryUri, ...(trap ? [grammarUri(trap.tag)] : []), ...routeKanji],
    facets: [
      {
        facet:
          step === 'transfer'
            ? 'transfer'
            : step === 'immersion' || step === 'listen'
              ? 'comprehension'
              : step === 'vocab'
                ? 'vocabulary'
                : step === 'return'
                  ? 'retention'
                  : 'grammar',
        uri: primaryUri,
        elapsedDaysSinceLastTest,
      },
      ...(trap ? [{ facet: 'grammar' as const, uri: grammarUri(trap.tag) }] : []),
    ],
    activeMs: engaged.activeMs,
    elapsedMs: ledgerElapsedMs,
    timingProvenance: engaged.timingProvenance,
    ...(clockSkewMs > 0 ? { clockSkewMs } : {}),
    ...(trap ? { errorDiagnostics: { trapTag: trap.tag, confusionKind: 'particle_role' } } : {}),
    ...(meta?.readingDiagnostics ? { readingDiagnostics: meta.readingDiagnostics } : {}),
    grammarDiagnostics:
      step !== 'immersion' && step !== 'vocab'
        ? {
            productionConstraint: step === 'build' ? 'walkthrough' : 'shuffled_tiles',
          }
        : undefined,
  });
}

/**
 * Records passive inspection of a Living 2.0 sense entry (E0_EXPOSURE ONLY).
 * Zero cleanPasses, zero attempts, zero mastery or streak inflation.
 */
export function markSenseInspected(
  save: PlayerSaveData,
  senseId: string,
  now: number
): PlayerSaveData {
  if (!senseId || !validTime(now)) return save;
  const record = save.living ?? blank();
  const existing = record.learnedSenses?.[senseId];
  if (existing && existing.lastSeen > 0) return save;

  const nextSenses: Record<string, LivingSenseProgressEntry> = {
    ...(record.learnedSenses ?? {}),
    [senseId]: {
      attempts: 0,
      cleanPasses: 0,
      lastSeen: now,
    },
  };
  const nextSave: PlayerSaveData = {
    ...save,
    living: {
      ...record,
      learnedSenses: nextSenses,
    },
  };
  return attachLedgerDrafts(nextSave, {
    sessionId: `living_sense_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: 1,
    ts: now,
    arena: 'living_vocab',
    contentRevision: Number(contentRevision) || 1,
    modality: 'passive_inspect',
    tier: 'E0_EXPOSURE',
    outcome: 'exposed',
    wrongAttempts: 0,
    aidsUsed: [],
    primaryUri: wordSenseUri(senseId),
    skillUris: [wordSenseUri(senseId)],
    facets: [{ facet: 'vocabulary', uri: wordSenseUri(senseId) }],
    activeMs: 0,
    elapsedMs: 0,
    timingProvenance: 'clamped_cap',
  });
}

export function classifySenseCheckAttempt(
  save: PlayerSaveData,
  params: {
    senseId: string;
    now: number;
    correct: boolean;
    assisted?: boolean;
    wasPreviouslyWrong?: boolean;
  }
): ItemLifecycleClassification {
  const prev = save.living?.learnedSenses?.[params.senseId];
  const hasAnsweredBefore = (prev?.attempts ?? 0) > 0;
  return classifyLivingItemAttempt({
    correct: params.correct,
    assisted: Boolean(params.assisted),
    wasPreviouslyWrong: params.wasPreviouslyWrong,
    now: params.now,
    alreadyMasteredOnce: (prev?.cleanPasses ?? 0) > 0,
    prevLastSeen: hasAnsweredBefore ? (prev?.lastSeen ?? 0) : 0,
    prevHasFailed: Boolean(prev?.hasFailed),
    prevLastFailedAt: prev?.lastFailedAt ?? 0,
    prevLastOutcome: prev?.lastOutcome,
    prevRecoveredPasses: prev?.recoveredPasses ?? 0,
  });
}

/**
 * Records an interactive Living 2.0 Sense Check (`context_register`,
 * `collocation_particle`, or `contrast_trap`).
 * Uses canonical lifecycle classification (`first_clean`, `delayed_clean`,
 * `recovered`, `assisted`, `practice_repeat`, `failed`) plus `attemptId`
 * deduplication so immediate repeats never inflate clean mastery.
 * Emits canonical `word:sense:<senseId>` ledger evidence with confusion diagnostics.
 */
export function recordSenseCheck(
  save: PlayerSaveData,
  params: {
    senseId: string;
    now: number;
    correct: boolean;
    assisted?: boolean;
    wasPreviouslyWrong?: boolean;
    attemptId?: string;
    aidsUsed?: string[];
    elapsedMs: number;
    mode: 'context_register' | 'collocation_particle' | 'contrast_trap';
    chosenDistractorSenseId?: string;
  }
): PlayerSaveData {
  const {
    senseId,
    now,
    correct,
    assisted = false,
    wasPreviouslyWrong = false,
    attemptId,
    aidsUsed,
    elapsedMs,
    mode,
    chosenDistractorSenseId,
  } = params;
  if (!senseId || !validTime(now)) return save;
  const record = save.living ?? blank();
  const prev = record.learnedSenses?.[senseId];
  const cleanAttemptId = attemptId?.trim() || undefined;
  if (cleanAttemptId && prev?.lastAttemptId === cleanAttemptId) {
    return save;
  }

  const cls = classifySenseCheckAttempt(save, {
    senseId,
    now,
    correct,
    assisted,
    wasPreviouslyWrong,
  });
  const isClean = cls.isIndependentClean;
  const isRecovered = cls.kind === 'recovered';
  const isRepeatPractice = cls.kind === 'practice_repeat';
  const nextOutcomeTag: LivingItemAttemptOutcome =
    cls.kind === 'first_clean' || cls.kind === 'delayed_clean'
      ? 'clean'
      : cls.kind === 'practice_repeat'
        ? 'practice'
        : cls.kind;
  const nextAttempts = (prev?.attempts ?? 0) + 1;
  const nextCleanPasses = (prev?.cleanPasses ?? 0) + (isClean ? 1 : 0);
  const nextRecovered = (prev?.recoveredPasses ?? 0) + (isRecovered ? 1 : 0);
  const nextRepeats = (prev?.practiceRepeats ?? 0) + (isRepeatPractice ? 1 : 0);
  const nextLastFailedAt = !correct || wasPreviouslyWrong ? now : prev?.lastFailedAt;

  const nextSenses: Record<string, LivingSenseProgressEntry> = {
    ...(record.learnedSenses ?? {}),
    [senseId]: {
      attempts: nextAttempts,
      cleanPasses: nextCleanPasses,
      lastSeen: now,
      ...(isClean ? { lastCleanAt: now } : prev?.lastCleanAt ? { lastCleanAt: prev.lastCleanAt } : {}),
      ...(nextRecovered > 0 ? { recoveredPasses: nextRecovered } : {}),
      ...(nextRepeats > 0 ? { practiceRepeats: nextRepeats } : {}),
      ...(prev?.hasFailed || !correct || wasPreviouslyWrong ? { hasFailed: true } : {}),
      ...(nextLastFailedAt ? { lastFailedAt: nextLastFailedAt } : {}),
      lastOutcome: nextOutcomeTag,
      ...(cleanAttemptId ? { lastAttemptId: cleanAttemptId } : {}),
    },
  };

  const { dailyStreak, activeDate } = computeNextDailyStreak(save.lastActiveDate, save.dailyStreak, now);
  // Sync clean sense checks ONLY to constituent kanji already in save.progress (never kana-only words!)
  let nextProgress = save.progress;
  if (isClean) {
    const senseEntry = LIVING_SENSE_LEXICON.find((e) => e.senseId === senseId);
    const senseKanji = senseEntry ? indexChars(senseEntry.lemma) : [];
    const existingTargets = senseKanji.filter((ch) => Object.hasOwn(save.progress, ch));
    if (existingTargets.length > 0) {
      nextProgress = { ...save.progress };
      for (const ch of existingTargets) {
        const prevP = nextProgress[ch];
        if (!prevP) continue;
        const senseEv = recordAura3LivingEvidence(
          prevP.aura3
            ? normalizeAura3Evidence(prevP.aura3)
            : ensureBootstrappedAura3(ch, prevP, now),
          {
          timestamp: now,
          clean: true,
          contextId: `sense:${senseId}`,
          wordKey: senseEntry?.lemma,
          senseKey: senseId,
          isJpOnly: true,
          isSentence: mode === 'context_register',
          isNuance: mode === 'contrast_trap',
          isAdvancedContext: mode === 'contrast_trap',
        });
        const updatedP: KanjiProgress = { ...prevP, aura3: senseEv };
        const evaled = evaluateLiveKanjiAura3(ch, updatedP, now);
        updatedP.aura3 = syncAura3PeakTiers(senseEv, evaled.tiers, now);
        nextProgress[ch] = updatedP;
      }
    }
  }

  const nextSave: PlayerSaveData = {
    ...save,
    progress: nextProgress,
    ...(isClean ? { dailyStreak, lastActiveDate: activeDate } : {}),
    living: {
      ...record,
      learnedSenses: nextSenses,
    },
  };

  const engaged = computeEngagedActiveMs({
    rawElapsedMs: elapsedMs,
    modality: 'mcq_3',
  });
  const ledgerTier: EpistemicTier = isRepeatPractice
    ? 'E0_EXPOSURE'
    : assisted || isRecovered
      ? 'E1_SCAFFOLDED'
      : cls.isDelayedReview && isClean
        ? 'E4_DELAYED_RECALL'
        : 'E2_RECOGNITION';
  const ledgerOutcome = isRepeatPractice
    ? 'exposed'
    : assisted
      ? 'assisted'
      : isRecovered
        ? 'recovered'
        : isClean
          ? 'clean'
          : 'failed';

  return attachLedgerDrafts(nextSave, {
    sessionId: `living_sense_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: nextAttempts,
    ts: now,
    arena: 'living_vocab',
    contentRevision: Number(contentRevision) || 1,
    modality: 'mcq_3',
    choiceSpace: { k: 3 },
    tier: ledgerTier,
    outcome: ledgerOutcome,
    wrongAttempts: !correct || isRecovered ? 1 : 0,
    aidsUsed: aidsUsed && aidsUsed.length > 0 ? [...new Set(aidsUsed)] : assisted ? ['coach'] : [],
    primaryUri: wordSenseUri(senseId),
    skillUris: [wordSenseUri(senseId)],
    facets: [
      {
        facet: 'vocabulary',
        uri: wordSenseUri(senseId),
        elapsedDaysSinceLastTest:
          prev?.lastSeen && now >= prev.lastSeen
            ? Number(((now - prev.lastSeen) / DAY_MS).toFixed(4))
            : undefined,
      },
    ],
    activeMs: engaged.activeMs,
    elapsedMs: Math.max(0, Math.round(elapsedMs)),
    timingProvenance: engaged.timingProvenance,
    ...(cleanAttemptId ? { dedupNonce: cleanAttemptId } : {}),
    ...(!correct
      ? {
          errorDiagnostics: {
            confusionKind: mode === 'collocation_particle' ? 'particle_role' : 'synonym_register',
            ...(chosenDistractorSenseId
              ? { chosenDistractorUri: wordSenseUri(chosenDistractorSenseId) }
              : {}),
          },
        }
      : {}),
  });
}

// =============================================================================
// LIVING JAPANESE 2.0: MULTI-QUESTION COMPREHENSION, TRANSFER & CONJUGATION
// Strictly scoped Aura 3.0 evidence (ONLY assessed words / target wordSurface,
// NEVER passive kanji in long passages, and Hibiki strictly on confirmed audio!)
// =============================================================================

export interface RecordImmersionQuestionOutcomeParams {
  encounterId: string;
  questionId: string;
  questionKind: ImmersionQuestionKind;
  correct: boolean;
  usedEnglish: boolean;
  usedFurigana: boolean;
  audioFirst?: boolean;
  heardAudio?: boolean;
  transcriptRevealedBeforeAnswer?: boolean;
  typedInput?: boolean;
  assessedWords?: string[];
  elapsedMs: number;
  playbackSpeed?: number;
  choiceCount?: number;
  wasPreviouslyWrong?: boolean;
  now?: number;
}

function mapQuestionKindToSubskill(
  kind: ImmersionQuestionKind
): LedgerReadingDiagnostics['comprehensionSubskill'] {
  switch (kind) {
    case 'detail':
    case 'main_idea':
    case 'paraphrase':
      return 'literal_detail';
    case 'inference':
    case 'response':
      return 'pragmatic_inference';
    case 'speaker_intent':
    case 'register':
      return 'speaker_intent_tone';
    case 'implication':
      return 'implicit_stance';
    case 'referent':
      return 'discourse_cohesion';
    case 'reason_result':
      return 'argument_structure';
  }
}

interface ItemLifecycleInput {
  correct: boolean;
  assisted: boolean;
  wasPreviouslyWrong?: boolean;
  now: number;
  alreadyMasteredOnce: boolean;
  prevLastSeen: number;
  prevHasFailed: boolean;
  prevLastFailedAt: number;
  prevLastOutcome?: LivingItemAttemptOutcome;
  prevRecoveredPasses: number;
}

export interface ItemLifecycleClassification {
  kind: 'first_clean' | 'delayed_clean' | 'recovered' | 'practice_repeat' | 'assisted' | 'failed';
  isIndependentClean: boolean;
  isFirstTimeCompletion: boolean;
  isDelayedReview: boolean;
  elapsedDaysSinceLastSeen?: number;
}

/**
 * Classifies an attempt using Kurogane's existing 18-hour delayed-review lifecycle (`interval`),
 * matching `applyEvidence` and Aura 3.0's `MIN_DELAYED_DAYS`:
 * - Wrong -> correction during the same exercise window = recovered practice (never locks lifetime mastery).
 * - Repeated submission of an already-answered item within the same window = practice only (no duplicate credit).
 * - Returning during a genuine later review (>= 18h later) and answering right on the first try unaided =
 *   independent recall evidence (unlocks first-time completion if not yet mastered, or advances long-term Aura
 *   progression without duplicating first-time completion milestones).
 */
export function classifyLivingItemAttempt(input: ItemLifecycleInput): ItemLifecycleClassification {
  const {
    correct,
    assisted,
    wasPreviouslyWrong,
    now,
    alreadyMasteredOnce,
    prevLastSeen,
    prevHasFailed,
    prevLastFailedAt,
    prevLastOutcome,
    prevRecoveredPasses,
  } = input;

  const hasPriorSeen = prevLastSeen > 0;
  const deltaMs = hasPriorSeen ? now - prevLastSeen : Infinity;
  const withinSameExerciseWindow = hasPriorSeen && deltaMs < interval;
  const isDelayedReview = hasPriorSeen && deltaMs >= interval;
  const elapsedDaysSinceLastSeen =
    hasPriorSeen && deltaMs >= 0 ? Number((deltaMs / DAY_MS).toFixed(4)) : undefined;

  if (!correct) {
    return {
      kind: 'failed',
      isIndependentClean: false,
      isFirstTimeCompletion: false,
      isDelayedReview: false,
      elapsedDaysSinceLastSeen,
    };
  }

  if (assisted) {
    return {
      kind: 'assisted',
      isIndependentClean: false,
      isFirstTimeCompletion: false,
      isDelayedReview: false,
      elapsedDaysSinceLastSeen,
    };
  }

  // Wrong answer followed by immediate correction within the same exercise window -> recovered practice.
  // Also handles legacy saves lacking `lastOutcome` when retried inside the same 18h window.
  const legacySameWindowRecovery =
    !prevLastOutcome &&
    withinSameExerciseWindow &&
    prevHasFailed &&
    !alreadyMasteredOnce &&
    prevRecoveredPasses === 0;
  const hadActiveMistakeInCurrentExercise = Boolean(
    wasPreviouslyWrong ||
      (withinSameExerciseWindow && prevLastOutcome === 'failed') ||
      legacySameWindowRecovery
  );

  if (hadActiveMistakeInCurrentExercise) {
    return {
      kind: 'recovered',
      isIndependentClean: false,
      isFirstTimeCompletion: false,
      isDelayedReview: false,
      elapsedDaysSinceLastSeen,
    };
  }

  // Repeated submission of an already-answered exercise within the same review window -> practice only.
  const recentFailWithinWindow =
    withinSameExerciseWindow &&
    prevLastFailedAt > 0 &&
    now - prevLastFailedAt < interval;
  if (withinSameExerciseWindow || recentFailWithinWindow) {
    return {
      kind: 'practice_repeat',
      isIndependentClean: false,
      isFirstTimeCompletion: false,
      isDelayedReview: false,
      elapsedDaysSinceLastSeen,
    };
  }

  // Genuine independent recall on first attempt of a brand-new item or a later review (>= 18h later).
  if (!alreadyMasteredOnce) {
    return {
      kind: 'first_clean',
      isIndependentClean: true,
      isFirstTimeCompletion: true,
      isDelayedReview,
      elapsedDaysSinceLastSeen,
    };
  }

  return {
    kind: 'delayed_clean',
    isIndependentClean: true,
    isFirstTimeCompletion: false,
    isDelayedReview: true,
    elapsedDaysSinceLastSeen,
  };
}

export function recordImmersionQuestionOutcome(
  save: PlayerSaveData,
  params: RecordImmersionQuestionOutcomeParams
): PlayerSaveData {
  const now = params.now ?? Date.now();
  if (!params.encounterId || !params.questionId || !validTime(now)) return save;
  const record = save.living ?? blank();
  const key = `${params.encounterId}/${params.questionId}`;
  const prev = record.immersionQuestions?.[key];
  const isAudioConfirmed = Boolean(
    params.audioFirst &&
      params.heardAudio === true &&
      !params.transcriptRevealedBeforeAnswer
  );
  // §I: An audio-first response with NO confirmed playback and hidden transcript is assisted/unverified,
  // NEVER independent reading, comprehension, or listening.
  const isUnverifiedNoAudioGuess = Boolean(
    params.audioFirst &&
      params.heardAudio !== true &&
      !params.transcriptRevealedBeforeAnswer
  );
  const isJpOnly = !params.usedEnglish && !isUnverifiedNoAudioGuess;
  const isAssisted = Boolean(
    params.usedEnglish ||
      params.transcriptRevealedBeforeAnswer ||
      isUnverifiedNoAudioGuess
  );
  const sharedAttemptId = `immq:${key}:${now}`;
  const alreadyMasteredOnce = (prev?.cleanPasses ?? 0) > 0;
  const cls = classifyLivingItemAttempt({
    correct: params.correct,
    assisted: isAssisted,
    wasPreviouslyWrong: params.wasPreviouslyWrong,
    now,
    alreadyMasteredOnce,
    prevLastSeen: prev?.lastSeen ?? 0,
    prevHasFailed: Boolean(prev?.hasFailed),
    prevLastFailedAt: prev?.lastFailedAt ?? 0,
    prevLastOutcome: prev?.lastOutcome,
    prevRecoveredPasses: prev?.recoveredPasses ?? 0,
  });

  const isIndependentClean = cls.isIndependentClean;
  const isRecovered = cls.kind === 'recovered';
  const isRepeatPractice = cls.kind === 'practice_repeat';
  const nextOutcomeTag: LivingItemAttemptOutcome =
    cls.kind === 'first_clean' || cls.kind === 'delayed_clean'
      ? 'clean'
      : cls.kind === 'practice_repeat'
        ? 'practice'
        : cls.kind;
  const nextIndependentReviews =
    (prev?.independentReviews ?? prev?.cleanPasses ?? 0) + (isIndependentClean ? 1 : 0);
  const nextRecoveredPasses = (prev?.recoveredPasses ?? 0) + (isRecovered ? 1 : 0);
  const nextPracticeRepeats = (prev?.practiceRepeats ?? 0) + (isRepeatPractice ? 1 : 0);
  const nextLastFailedAt =
    !params.correct || params.wasPreviouslyWrong ? now : prev?.lastFailedAt;

  const nextQuestions: Record<string, LivingImmersionQuestionProgress> = {
    ...(record.immersionQuestions ?? {}),
    [key]: {
      attempts: (prev?.attempts ?? 0) + 1,
      // Keep cleanPasses at 1 per unique question so subsequent delayed reviews never duplicate unique completions
      cleanPasses: isIndependentClean || alreadyMasteredOnce ? 1 : 0,
      ...(nextIndependentReviews > 0 ? { independentReviews: nextIndependentReviews } : {}),
      ...(nextRecoveredPasses > 0 ? { recoveredPasses: nextRecoveredPasses } : {}),
      ...(nextPracticeRepeats > 0 ? { practiceRepeats: nextPracticeRepeats } : {}),
      ...(prev?.hasFailed || !params.correct || params.wasPreviouslyWrong ? { hasFailed: true } : {}),
      ...(nextLastFailedAt ? { lastFailedAt: nextLastFailedAt } : {}),
      lastSeen: now,
      ...(isIndependentClean ? { lastCleanAt: now } : prev?.lastCleanAt ? { lastCleanAt: prev.lastCleanAt } : {}),
      lastOutcome: nextOutcomeTag,
      ...(isJpOnly || prev?.jpOnly ? { jpOnly: true } : {}),
      ...(isAudioConfirmed || prev?.audioFirst ? { audioFirst: true } : {}),
    },
  };

  // Scope Aura 3.0 evidence strictly to kanji inside assessedWords already in save.progress
  const assessedKanji = params.assessedWords?.length
    ? indexChars(params.assessedWords.join(''))
    : [];
  const existingTargets = assessedKanji.filter((ch) => Object.hasOwn(save.progress, ch));
  let nextProgress = save.progress;
  const paceRatio = Number(
    Math.max(0.35, Math.min(3.0, (params.elapsedMs || 6000) / 8000)).toFixed(2)
  );
  const isNuanceKind =
    params.questionKind === 'inference' ||
    params.questionKind === 'speaker_intent' ||
    params.questionKind === 'implication' ||
    params.questionKind === 'register' ||
    params.questionKind === 'paraphrase';

  // Award Aura 3.0 & Hibiki evidence on genuine independent recall (first-time OR later review >= 18h),
  // and record honest misses on failure (strictly once per wrong attempt so single audio misses never double-strike Eclipse).
  // Same-exercise recovered retries and duplicate submissions NEVER inflate clean mastery.
  if (existingTargets.length > 0 && (isIndependentClean || cls.kind === 'failed')) {
    nextProgress = { ...save.progress };
    for (const ch of existingTargets) {
      const prevP = nextProgress[ch];
      if (!prevP) continue;
      let nextAura3 = prevP.aura3
        ? normalizeAura3Evidence(prevP.aura3)
        : ensureBootstrappedAura3(ch, prevP, now);
      if (cls.kind === 'failed') {
        if (isAudioConfirmed) {
          const level =
            (params.playbackSpeed ?? 1) >= 1.1 || isNuanceKind
              ? 'rich_speech'
              : 'unfamiliar_sentence';
          nextAura3 = recordAura3ListeningEvidence(nextAura3, {
            timestamp: now,
            level,
            clean: false,
            usedHint: isAssisted,
            heardAudio: true,
            transcriptRevealedBeforeAnswer: false,
            contextId: `immq:${key}`,
            isUnfamiliar: false,
            paceRatio,
            attemptId: sharedAttemptId,
          });
        } else {
          nextAura3 = recordAura3LivingEvidence(nextAura3, {
            timestamp: now,
            clean: false,
            usedHint: isAssisted,
            contextId: `immq:${key}`,
            wordKey: params.assessedWords?.[0],
            isJpOnly,
            isSentence: true,
            isNuance: isNuanceKind && !params.usedFurigana,
            isAdvancedContext: isNuanceKind,
            isUnfamiliar: false,
            paceRatio,
            attemptId: sharedAttemptId,
          });
        }
      } else {
        if (isAudioConfirmed) {
          // Confirmed audio-first with transcript veiled: credit Hibiki listening + spoken context
          // using the SAME sharedAttemptId so Solaris, Singularity, and Eclipse count strictly ONCE!
          const level =
            (params.playbackSpeed ?? 1) >= 1.1 || isNuanceKind
              ? 'rich_speech'
              : 'unfamiliar_sentence';
          nextAura3 = recordAura3ListeningEvidence(nextAura3, {
            timestamp: now,
            level,
            clean: true,
            heardAudio: true,
            transcriptRevealedBeforeAnswer: false,
            contextId: `immq:${key}`,
            isUnfamiliar: cls.isFirstTimeCompletion,
            paceRatio,
            attemptId: sharedAttemptId,
          });
        }
        nextAura3 = recordAura3LivingEvidence(nextAura3, {
          timestamp: now,
          clean: true,
          usedHint: false,
          contextId: `immq:${key}`,
          wordKey: params.assessedWords?.[0],
          isJpOnly: isJpOnly && !isAudioConfirmed,
          isSentence: true,
          isNuance: isNuanceKind && !params.usedFurigana && !isAudioConfirmed,
          isAdvancedContext: isNuanceKind,
          isUnfamiliar: cls.isFirstTimeCompletion,
          typedTargetKey: params.typedInput ? key : undefined,
          paceRatio,
          attemptId: sharedAttemptId,
        });
      }
      const updatedP: KanjiProgress = { ...prevP, aura3: nextAura3 };
      const evaluated = evaluateLiveKanjiAura3(ch, updatedP, now);
      updatedP.aura3 = syncAura3PeakTiers(nextAura3, evaluated.tiers, now);
      nextProgress[ch] = updatedP;
    }
  }

  const { dailyStreak, activeDate } = computeNextDailyStreak(save.lastActiveDate, save.dailyStreak, now);
  const nextSave: PlayerSaveData = {
    ...save,
    progress: nextProgress,
    ...(isIndependentClean ? { dailyStreak, lastActiveDate: activeDate } : {}),
    living: {
      ...record,
      immersionQuestions: nextQuestions,
    },
  };

  const modality: ResponseModality = params.typedInput ? 'typed_kanji_jp' : 'mcq_3';
  const engaged = computeEngagedActiveMs({
    rawElapsedMs: params.elapsedMs,
    modality,
  });
  const primaryUri = immersionUri(params.encounterId);
  const skillUris = [primaryUri, ...existingTargets.map((ch) => kanjiUri(ch))];

  const ledgerTier: EpistemicTier = isRepeatPractice
    ? 'E0_EXPOSURE'
    : isAssisted || isRecovered
      ? 'E1_SCAFFOLDED'
      : cls.isDelayedReview && isIndependentClean
        ? 'E4_DELAYED_RECALL'
        : params.typedInput
          ? 'E3_PRODUCTION'
          : 'E2_RECOGNITION';
  const ledgerOutcome = isRepeatPractice
    ? 'exposed'
    : isAssisted
      ? 'assisted'
      : isRecovered
        ? 'recovered'
        : isIndependentClean
          ? 'clean'
          : 'failed';

  return attachLedgerDrafts(nextSave, {
    sessionId: `immq_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: (prev?.attempts ?? 0) + 1,
    ts: now,
    arena: 'living_immersion',
    contentRevision: Number(contentRevision) || 1,
    modality,
    choiceSpace: params.typedInput ? undefined : { k: params.choiceCount ?? 3 },
    tier: ledgerTier,
    outcome: ledgerOutcome,
    wrongAttempts: !params.correct || isRecovered ? 1 : 0,
    aidsUsed: [
      ...(params.usedEnglish ? ['translation'] : []),
      ...(params.transcriptRevealedBeforeAnswer ? ['transcript'] : []),
      ...(params.usedFurigana ? ['coach'] : []),
    ],
    primaryUri,
    skillUris,
    facets: [
      {
        facet: 'comprehension',
        uri: primaryUri,
        ...(cls.elapsedDaysSinceLastSeen !== undefined
          ? { elapsedDaysSinceLastTest: cls.elapsedDaysSinceLastSeen }
          : {}),
      },
    ],
    activeMs: engaged.activeMs,
    elapsedMs: Math.max(0, Math.round(params.elapsedMs)),
    timingProvenance: engaged.timingProvenance,
    readingDiagnostics: {
      channel: 'news',
      difficultyTier: isNuanceKind ? 'Native' : 'Everyday',
      jpCharCount: 1,
      readingActiveMs: Math.max(0, Math.round(params.elapsedMs)),
      comprehensionSubskill: mapQuestionKindToSubskill(params.questionKind),
    },
    ...(isAudioConfirmed && !isRepeatPractice
      ? {
          listeningDiagnostics: {
            level:
              (params.playbackSpeed ?? 1) >= 1.1 || isNuanceKind
                ? 'rich_speech'
                : 'unfamiliar_sentence',
            heardAudio: true,
            transcriptRevealedBeforeAnswer: false,
            playbackSpeed: params.playbackSpeed ?? 1.0,
          },
        }
      : {}),
  });
}

export interface RecordImmersionTransferOutcomeParams {
  encounterId: string;
  transferId: string;
  passed: boolean;
  assisted: boolean;
  typedInput: boolean;
  assessedWords?: string[];
  elapsedMs: number;
  wasPreviouslyWrong?: boolean;
  now?: number;
}

export function recordImmersionTransferOutcome(
  save: PlayerSaveData,
  params: RecordImmersionTransferOutcomeParams
): PlayerSaveData {
  const now = params.now ?? Date.now();
  if (!params.encounterId || !params.transferId || !validTime(now)) return save;
  const record = save.living ?? blank();
  const key = `${params.encounterId}/${params.transferId}`;
  const prev = record.immersionTransfers?.[key];
  const alreadyMasteredOnce = (prev?.cleanPasses ?? 0) > 0;
  const cls = classifyLivingItemAttempt({
    correct: params.passed,
    assisted: params.assisted,
    wasPreviouslyWrong: params.wasPreviouslyWrong,
    now,
    alreadyMasteredOnce,
    prevLastSeen: prev?.lastSeen ?? 0,
    prevHasFailed: Boolean(prev?.hasFailed),
    prevLastFailedAt: prev?.lastFailedAt ?? 0,
    prevLastOutcome: prev?.lastOutcome,
    prevRecoveredPasses: prev?.recoveredPasses ?? 0,
  });

  const isIndependentClean = cls.isIndependentClean;
  const isRecovered = cls.kind === 'recovered';
  const isRepeatPractice = cls.kind === 'practice_repeat';
  const nextOutcomeTag: LivingItemAttemptOutcome =
    cls.kind === 'first_clean' || cls.kind === 'delayed_clean'
      ? 'clean'
      : cls.kind === 'practice_repeat'
        ? 'practice'
        : cls.kind;
  const nextIndependentReviews =
    (prev?.independentReviews ?? prev?.cleanPasses ?? 0) + (isIndependentClean ? 1 : 0);
  const nextRecoveredPasses = (prev?.recoveredPasses ?? 0) + (isRecovered ? 1 : 0);
  const nextPracticeRepeats = (prev?.practiceRepeats ?? 0) + (isRepeatPractice ? 1 : 0);
  const nextLastFailedAt =
    !params.passed || params.wasPreviouslyWrong ? now : prev?.lastFailedAt;

  const nextTransfers: Record<string, LivingImmersionTransferProgress> = {
    ...(record.immersionTransfers ?? {}),
    [key]: {
      attempts: (prev?.attempts ?? 0) + 1,
      cleanPasses: isIndependentClean || alreadyMasteredOnce ? 1 : 0,
      ...(nextIndependentReviews > 0 ? { independentReviews: nextIndependentReviews } : {}),
      ...(nextRecoveredPasses > 0 ? { recoveredPasses: nextRecoveredPasses } : {}),
      ...(nextPracticeRepeats > 0 ? { practiceRepeats: nextPracticeRepeats } : {}),
      ...(prev?.hasFailed || !params.passed || params.wasPreviouslyWrong ? { hasFailed: true } : {}),
      ...(nextLastFailedAt ? { lastFailedAt: nextLastFailedAt } : {}),
      lastSeen: now,
      ...(isIndependentClean ? { lastCleanAt: now } : prev?.lastCleanAt ? { lastCleanAt: prev.lastCleanAt } : {}),
      lastOutcome: nextOutcomeTag,
    },
  };

  // Scope Aura 3.0 to assessedWords already in save.progress.
  // First-time clean pass increments livingRoutesCompleted once; subsequent later reviews
  // contribute to long-term Aura 3.0 progression without duplicating first-time completion milestones.
  const assessedKanji = params.assessedWords?.length
    ? indexChars(params.assessedWords.join(''))
    : [];
  const existingTargets = assessedKanji.filter((ch) => Object.hasOwn(save.progress, ch));
  let nextProgress = save.progress;
  const paceRatio = Number(
    Math.max(0.35, Math.min(3.0, (params.elapsedMs || 10000) / 12000)).toFixed(2)
  );

  if (existingTargets.length > 0 && (isIndependentClean || cls.kind === 'failed')) {
    nextProgress = { ...save.progress };
    for (const ch of existingTargets) {
      const prevP = nextProgress[ch];
      if (!prevP) continue;
      const baseEv = prevP.aura3
        ? normalizeAura3Evidence(prevP.aura3)
        : ensureBootstrappedAura3(ch, prevP, now);
      const nextAura3 = recordAura3LivingEvidence(baseEv, {
        timestamp: now,
        clean: isIndependentClean,
        usedHint: params.assisted,
        contextId: `immtr:${key}`,
        wordKey: params.assessedWords?.[0],
        isJpOnly: true,
        isSentence: true,
        isAdvancedContext: true,
        isUnfamiliar: cls.isFirstTimeCompletion,
        typedTargetKey: params.typedInput && isIndependentClean ? key : undefined,
        paceRatio,
      });
      const updatedP: KanjiProgress = {
        ...prevP,
        aura3: nextAura3,
        ...(cls.isFirstTimeCompletion
          ? { livingRoutesCompleted: (prevP.livingRoutesCompleted ?? 0) + 1 }
          : {}),
      };
      const evaluated = evaluateLiveKanjiAura3(ch, updatedP, now);
      updatedP.aura3 = syncAura3PeakTiers(nextAura3, evaluated.tiers, now);
      nextProgress[ch] = updatedP;
    }
  }

  const { dailyStreak, activeDate } = computeNextDailyStreak(save.lastActiveDate, save.dailyStreak, now);
  const nextSave: PlayerSaveData = {
    ...save,
    progress: nextProgress,
    ...(isIndependentClean ? { dailyStreak, lastActiveDate: activeDate } : {}),
    living: {
      ...record,
      immersionTransfers: nextTransfers,
    },
  };

  const modality: ResponseModality = params.typedInput ? 'free_response' : 'kumi_tiles';
  const engaged = computeEngagedActiveMs({
    rawElapsedMs: params.elapsedMs,
    modality,
  });
  const primaryUri = immersionUri(params.encounterId);
  const ledgerTier: EpistemicTier = isRepeatPractice
    ? 'E0_EXPOSURE'
    : params.assisted || isRecovered
      ? 'E1_SCAFFOLDED'
      : cls.kind === 'delayed_clean'
        ? 'E4_DELAYED_RECALL'
        : isIndependentClean
          ? 'E5_FAR_TRANSFER'
          : 'E3_PRODUCTION';
  const ledgerOutcome = isRepeatPractice
    ? 'exposed'
    : params.assisted
      ? 'assisted'
      : isRecovered
        ? 'recovered'
        : isIndependentClean
          ? 'clean'
          : 'failed';
  return attachLedgerDrafts(nextSave, {
    sessionId: `immtr_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: (prev?.attempts ?? 0) + 1,
    ts: now,
    arena: 'living_immersion',
    contentRevision: Number(contentRevision) || 1,
    modality,
    tier: ledgerTier,
    outcome: ledgerOutcome,
    wrongAttempts: !params.passed || isRecovered ? 1 : 0,
    aidsUsed: params.assisted ? ['coach'] : [],
    primaryUri,
    skillUris: [primaryUri, ...existingTargets.map((ch) => kanjiUri(ch))],
    facets: [
      {
        facet: 'transfer',
        uri: primaryUri,
        ...(cls.elapsedDaysSinceLastSeen !== undefined
          ? { elapsedDaysSinceLastTest: cls.elapsedDaysSinceLastSeen }
          : {}),
      },
      { facet: 'comprehension', uri: primaryUri },
    ],
    activeMs: engaged.activeMs,
    elapsedMs: Math.max(0, Math.round(params.elapsedMs)),
    timingProvenance: engaged.timingProvenance,
  });
}

export interface RecordConjugationForgeOutcomeParams {
  kind: 'form' | 'sentence' | 'surgery' | 'curriculum_check';
  itemId: string;
  wordSurface: string;
  wordClass: string;
  formKey: string;
  moduleId?: string;
  correct: boolean;
  assisted?: boolean;
  typedInput: boolean;
  jpOnly?: boolean;
  elapsedMs: number;
  wasPreviouslyWrong?: boolean;
  attemptId?: string;
  now?: number;
}

export function classifyConjugationForgeAttempt(
  save: PlayerSaveData,
  params: Pick<
    RecordConjugationForgeOutcomeParams,
    'kind' | 'itemId' | 'moduleId' | 'correct' | 'assisted' | 'wasPreviouslyWrong' | 'now'
  >
): ItemLifecycleClassification {
  const now = params.now ?? Date.now();
  const prevConj = save.living?.grammar?.conjugation;
  const itemKey = `${params.kind}:${params.itemId}`;
  const prevItem = prevConj?.itemStates?.[itemKey];
  const alreadyMasteredOnce = Boolean(
    (prevItem?.cleanPasses ?? 0) > 0 ||
      prevConj?.cleanItemIds?.includes(itemKey) ||
      (params.kind === 'sentence' && prevConj?.sentenceSolvedIds?.includes(params.itemId)) ||
      (params.kind === 'surgery' && prevConj?.surgerySolvedIds?.includes(params.itemId)) ||
      (params.kind === 'curriculum_check' &&
        params.moduleId &&
        prevConj?.completedModules?.includes(params.moduleId))
  );
  const inLegacyHistory = Boolean(
    alreadyMasteredOnce ||
      prevConj?.failedItemIds?.includes(itemKey) ||
      prevConj?.recoveredItemIds?.includes(itemKey)
  );
  const prevLastSeen = prevItem?.lastSeen ?? (inLegacyHistory ? (prevConj?.lastPracticedAt ?? 0) : 0);
  const prevHasFailed = Boolean(prevItem?.hasFailed || prevConj?.failedItemIds?.includes(itemKey));
  const prevRecoveredPasses =
    prevItem?.recoveredPasses ?? (prevConj?.recoveredItemIds?.includes(itemKey) ? 1 : 0);

  return classifyLivingItemAttempt({
    correct: params.correct,
    assisted: Boolean(params.assisted),
    wasPreviouslyWrong: params.wasPreviouslyWrong,
    now,
    alreadyMasteredOnce,
    prevLastSeen,
    prevHasFailed,
    prevLastFailedAt: prevItem?.lastFailedAt ?? 0,
    prevLastOutcome: prevItem?.lastOutcome,
    prevRecoveredPasses,
  });
}

export function recordConjugationForgeOutcome(
  save: PlayerSaveData,
  params: RecordConjugationForgeOutcomeParams
): PlayerSaveData {
  const now = params.now ?? Date.now();
  if (!params.itemId || !validTime(now)) return save;
  const record = save.living ?? blank();
  const attemptId = params.attemptId?.trim() || undefined;
  const existingAttemptIds = record.grammar?.recentAttemptIds ?? [];
  if (attemptId && existingAttemptIds.includes(attemptId)) {
    return save;
  }

  const prevGrammar: LivingGrammarProgress = {
    ...(record.grammar ?? {}),
    quizzes: { ...(record.grammar?.quizzes ?? {}) },
    puzzles: { ...(record.grammar?.puzzles ?? {}) },
    ...(record.grammar?.lastTrapRemediation
      ? { lastTrapRemediation: { ...record.grammar.lastTrapRemediation } }
      : {}),
    ...(attemptId
      ? { recentAttemptIds: [...existingAttemptIds, attemptId].slice(-120) }
      : record.grammar?.recentAttemptIds
        ? { recentAttemptIds: [...record.grammar.recentAttemptIds] }
        : {}),
  };
  const prevConj = record.grammar?.conjugation;
  const itemKey = `${params.kind}:${params.itemId}`;
  const isAssisted = Boolean(params.assisted);
  const prevItem = prevConj?.itemStates?.[itemKey];
  const alreadyMasteredOnce = Boolean(
    (prevItem?.cleanPasses ?? 0) > 0 ||
      prevConj?.cleanItemIds?.includes(itemKey) ||
      (params.kind === 'sentence' && prevConj?.sentenceSolvedIds?.includes(params.itemId)) ||
      (params.kind === 'surgery' && prevConj?.surgerySolvedIds?.includes(params.itemId)) ||
      (params.kind === 'curriculum_check' && params.moduleId && prevConj?.completedModules?.includes(params.moduleId))
  );
  const inLegacyHistory = Boolean(
    alreadyMasteredOnce ||
      prevConj?.failedItemIds?.includes(itemKey) ||
      prevConj?.recoveredItemIds?.includes(itemKey)
  );
  const prevLastSeen = prevItem?.lastSeen ?? (inLegacyHistory ? (prevConj?.lastPracticedAt ?? 0) : 0);
  const prevHasFailed = Boolean(prevItem?.hasFailed || prevConj?.failedItemIds?.includes(itemKey));
  const prevRecoveredPasses =
    prevItem?.recoveredPasses ?? (prevConj?.recoveredItemIds?.includes(itemKey) ? 1 : 0);

  const cls = classifyLivingItemAttempt({
    correct: params.correct,
    assisted: isAssisted,
    wasPreviouslyWrong: params.wasPreviouslyWrong,
    now,
    alreadyMasteredOnce,
    prevLastSeen,
    prevHasFailed,
    prevLastFailedAt: prevItem?.lastFailedAt ?? 0,
    prevLastOutcome: prevItem?.lastOutcome,
    prevRecoveredPasses,
  });

  const isIndependentClean = cls.isIndependentClean;
  const isFirstTimeCompletion = cls.isFirstTimeCompletion;
  const isRecovered = cls.kind === 'recovered';
  const isRepeatPractice = cls.kind === 'practice_repeat';
  const nextOutcomeTag: LivingItemAttemptOutcome =
    cls.kind === 'first_clean' || cls.kind === 'delayed_clean'
      ? 'clean'
      : cls.kind === 'practice_repeat'
        ? 'practice'
        : cls.kind;

  const addUniqueStr = (list: readonly string[] | undefined, item: string | undefined): string[] => {
    const clean = item?.trim() ?? '';
    const base = Array.isArray(list) ? list : [];
    if (!clean || base.includes(clean)) return [...base];
    return [...base, clean];
  };

  const nextCleanIds = isFirstTimeCompletion
    ? addUniqueStr(prevConj?.cleanItemIds, itemKey)
    : [...(prevConj?.cleanItemIds ?? [])];
  const nextRecoveredIds = isRecovered
    ? addUniqueStr(prevConj?.recoveredItemIds, itemKey)
    : [...(prevConj?.recoveredItemIds ?? [])];
  const nextFailedIds =
    !params.correct || params.wasPreviouslyWrong
      ? addUniqueStr(prevConj?.failedItemIds, itemKey)
      : [...(prevConj?.failedItemIds ?? [])];
  const nextPracticeRepeats = (prevConj?.practiceRepeats ?? 0) + (isRepeatPractice ? 1 : 0);

  const nextItemAttempts = (prevItem?.attempts ?? (inLegacyHistory ? 1 : 0)) + 1;
  const nextItemIndepReviews =
    (prevItem?.independentReviews ?? (alreadyMasteredOnce ? 1 : 0)) + (isIndependentClean ? 1 : 0);
  const nextItemRecovered = prevRecoveredPasses + (isRecovered ? 1 : 0);
  const nextItemRepeats = (prevItem?.practiceRepeats ?? 0) + (isRepeatPractice ? 1 : 0);
  const nextItemLastFailedAt =
    !params.correct || params.wasPreviouslyWrong ? now : prevItem?.lastFailedAt;

  const nextItemStates: Record<string, LivingConjugationItemState> = {
    ...(prevConj?.itemStates ?? {}),
    [itemKey]: {
      attempts: nextItemAttempts,
      cleanPasses: isIndependentClean || alreadyMasteredOnce ? 1 : 0,
      ...(nextItemIndepReviews > 0 ? { independentReviews: nextItemIndepReviews } : {}),
      ...(nextItemRecovered > 0 ? { recoveredPasses: nextItemRecovered } : {}),
      ...(nextItemRepeats > 0 ? { practiceRepeats: nextItemRepeats } : {}),
      ...(prevHasFailed || !params.correct || params.wasPreviouslyWrong ? { hasFailed: true } : {}),
      ...(nextItemLastFailedAt ? { lastFailedAt: nextItemLastFailedAt } : {}),
      lastSeen: now,
      ...(isIndependentClean ? { lastCleanAt: now } : prevItem?.lastCleanAt ? { lastCleanAt: prevItem.lastCleanAt } : {}),
      lastOutcome: nextOutcomeTag,
    },
  };

  // Preserve unique completion counts (formCleanPasses, sentenceSolvedIds, surgerySolvedIds, completedModules)
  // while keeping formAttempts aligned so subsequent delayed reviews do not distort accuracyPct.
  const countsTowardUniqueAttempts = !isRepeatPractice && cls.kind !== 'delayed_clean';
  const nextConj: LivingConjugationProgress = {
    formAttempts: (prevConj?.formAttempts ?? 0) + (countsTowardUniqueAttempts ? 1 : 0),
    formCleanPasses: (prevConj?.formCleanPasses ?? 0) + (isFirstTimeCompletion ? 1 : 0),
    sentenceSolvedIds:
      isFirstTimeCompletion && params.kind === 'sentence'
        ? addUniqueStr(prevConj?.sentenceSolvedIds, params.itemId)
        : [...(prevConj?.sentenceSolvedIds ?? [])],
    surgerySolvedIds:
      isFirstTimeCompletion && params.kind === 'surgery'
        ? addUniqueStr(prevConj?.surgerySolvedIds, params.itemId)
        : [...(prevConj?.surgerySolvedIds ?? [])],
    practicedClasses: addUniqueStr(prevConj?.practicedClasses, params.wordClass),
    practicedForms: addUniqueStr(prevConj?.practicedForms, params.formKey),
    completedModules:
      isFirstTimeCompletion && params.moduleId
        ? addUniqueStr(prevConj?.completedModules, params.moduleId)
        : [...(prevConj?.completedModules ?? [])],
    ...(nextCleanIds.length ? { cleanItemIds: nextCleanIds } : {}),
    ...(nextRecoveredIds.length ? { recoveredItemIds: nextRecoveredIds } : {}),
    ...(nextFailedIds.length ? { failedItemIds: nextFailedIds } : {}),
    ...(nextPracticeRepeats > 0 ? { practiceRepeats: nextPracticeRepeats } : {}),
    itemStates: nextItemStates,
    lastPracticedAt: now,
  };
  prevGrammar.conjugation = nextConj;

  // Scope Aura 3.0 strictly to kanji inside wordSurface already in save.progress.
  // Genuine independent recalls (first-time OR later reviews >= 18h) advance long-term Aura 3.0;
  // failures record honest miss attempts; same-exercise recoveries & duplicates never inflate clean credit.
  const targetKanji = indexChars(params.wordSurface ?? '');
  const existingTargets = targetKanji.filter((ch) => Object.hasOwn(save.progress, ch));
  let nextProgress = save.progress;
  const paceRatio = Number(
    Math.max(0.35, Math.min(3.0, (params.elapsedMs || 6000) / 8000)).toFixed(2)
  );
  const isContextual = params.kind === 'sentence' || params.kind === 'surgery';

  if (existingTargets.length > 0 && (isIndependentClean || cls.kind === 'failed')) {
    nextProgress = { ...save.progress };
    for (const ch of existingTargets) {
      const prevP = nextProgress[ch];
      if (!prevP) continue;
      const baseEv = prevP.aura3
        ? normalizeAura3Evidence(prevP.aura3)
        : ensureBootstrappedAura3(ch, prevP, now);
      const nextAura3 = recordAura3LivingEvidence(baseEv, {
        timestamp: now,
        clean: isIndependentClean,
        usedHint: isAssisted,
        contextId: `conj:${params.kind}:${params.itemId}`,
        wordKey: params.wordSurface,
        isJpOnly: Boolean(params.jpOnly),
        isSentence: isContextual,
        isAdvancedContext: params.kind === 'surgery',
        isUnfamiliar: isFirstTimeCompletion,
        typedTargetKey: params.typedInput && isIndependentClean ? `${params.wordSurface}:${params.formKey}` : undefined,
        paceRatio,
      });
      const updatedP: KanjiProgress = { ...prevP, aura3: nextAura3 };
      const evaluated = evaluateLiveKanjiAura3(ch, updatedP, now);
      updatedP.aura3 = syncAura3PeakTiers(nextAura3, evaluated.tiers, now);
      nextProgress[ch] = updatedP;
    }
  }

  const { dailyStreak, activeDate } = computeNextDailyStreak(save.lastActiveDate, save.dailyStreak, now);
  const nextSave: PlayerSaveData = {
    ...save,
    progress: nextProgress,
    ...(isIndependentClean ? { dailyStreak, lastActiveDate: activeDate } : {}),
    living: {
      ...record,
      grammar: prevGrammar,
    },
  };

  const modality: ResponseModality = params.typedInput ? 'typed_kanji_jp' : 'kumi_tiles';
  const engaged = computeEngagedActiveMs({
    rawElapsedMs: params.elapsedMs,
    modality,
  });
  const primaryUri = grammarUri(`conj_${params.formKey || params.kind}`);
  const ledgerTier: EpistemicTier = isRepeatPractice
    ? 'E0_EXPOSURE'
    : isAssisted || isRecovered
      ? 'E1_SCAFFOLDED'
      : cls.isDelayedReview && isIndependentClean
        ? 'E4_DELAYED_RECALL'
        : params.typedInput
          ? 'E3_PRODUCTION'
          : 'E2_RECOGNITION';
  const ledgerOutcome = isRepeatPractice
    ? 'exposed'
    : isAssisted
      ? 'assisted'
      : isRecovered
        ? 'recovered'
        : isIndependentClean
          ? 'clean'
          : 'failed';
  return attachLedgerDrafts(nextSave, {
    sessionId: `conj_${Math.floor(now / 1_800_000)}`,
    attemptIndexInSession: 1,
    attemptNumberOnItem: nextItemAttempts,
    ts: now,
    arena: 'living_grammar',
    contentRevision: Number(contentRevision) || 1,
    modality,
    tier: ledgerTier,
    outcome: ledgerOutcome,
    wrongAttempts: !params.correct || isRecovered ? 1 : 0,
    aidsUsed: isAssisted ? ['coach'] : [],
    primaryUri,
    skillUris: [primaryUri, ...existingTargets.map((ch) => kanjiUri(ch))],
    facets: [
      {
        facet: 'grammar',
        uri: primaryUri,
        ...(cls.elapsedDaysSinceLastSeen !== undefined
          ? { elapsedDaysSinceLastTest: cls.elapsedDaysSinceLastSeen }
          : {}),
      },
    ],
    activeMs: engaged.activeMs,
    elapsedMs: Math.max(0, Math.round(params.elapsedMs)),
    timingProvenance: engaged.timingProvenance,
    ...(attemptId ? { dedupNonce: attemptId } : {}),
    grammarDiagnostics: {
      productionConstraint: params.typedInput ? 'open_freeform' : 'shuffled_tiles',
    },
  });
}
