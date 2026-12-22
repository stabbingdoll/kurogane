import { KanjiEntry } from '../../types/kanji';

/**
 * Strict voice, formatting, and ground-truth safety validator for Ai.ri Shirokami.
 * Every text emitted by Ai.ri (offline compositional engine OR server-side Gemini)
 * MUST pass through this validator before rendering.
 *
 * Non-negotiable rules enforced here:
 * 1. ZERO em-dashes (—), en-dashes (–), or double hyphens (--) anywhere in speech.
 * 2. ZERO generic AI cheerleading / corporate filler clichés.
 * 3. ZERO stroke-count or textbook radical-counting pixel noise.
 * 4. ZERO answer-word spoilers during active (unsolved) turns.
 */

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'onto', 'over', 'under',
  'about', 'this', 'that', 'one', 'two', 'three', 'some', 'all', 'not',
  'out', 'off', 'too', 'very', 'just', 'can', 'has', 'have', 'are', 'was',
  'its', 'your', 'you', 'word', 'kanji', 'meaning', 'thing', 'like', 'more',
  'used', 'part', 'side', 'left', 'right', 'top', 'bottom', 'inside', 'still',
  'feel', 'think', 'know', 'look', 'when', 'where', 'what', 'here', 'there',
]);

export const BANNED_CLICHE_PATTERNS: ReadonlyArray<RegExp> = [
  /\bgreat job\b/i,
  /\bawesome\b/i,
  /\byou(?:'ve| have)? got this\b/i,
  /\blet(?:'s| us) learn together\b/i,
  /\bway to go\b/i,
  /\bkeep it up\b/i,
  /\bkeep up the good work\b/i,
  /\bgood luck\b/i,
  /\bfocus on the narrowed\b/i,
  /\bbeep\s*boop\b/i,
  /\bexecuting protocol\b/i,
  /\berror 404\b/i,
  /\bsplit the frame mentally\b/i,
  /\bmeaning-bearing radical\b/i,
  /\bstroke composite\b/i,
  /\bstroke silhouette\b/i,
  /\bstroke architecture\b/i,
  /\bstroke structure\b/i,
  /\brecorded a new resonance tier\b/i,
  /\bif the options are blurring together\b/i,
  /\bask me for a concrete scene clue instead of guessing blind\b/i,
  /\badjusting after a wrong turn matters more than guessing lucky\b/i,
  /\bholding that link after coaching is how the trace actually sticks\b/i,
];

export function hasEmDash(text: string): boolean {
  return /[—–]|--/.test(text);
}

export function hasBannedCliche(text: string): boolean {
  return BANNED_CLICHE_PATTERNS.some((re) => re.test(text));
}

/**
 * Strips all em-dashes, en-dashes, and double-hyphens cleanly into natural punctuation
 * (periods, commas, or colons) without leaving broken spacing or double punctuation.
 */
export function stripEmDashes(raw: string): string {
  if (!raw) return '';
  let text = raw;
  // " — " or " – " or " -- " -> ". " or ", " depending on following capitalization
  text = text.replace(/\s*[—–]\s*([A-Z「])/g, '. $1');
  text = text.replace(/\s*--\s*([A-Z「])/g, '. $1');
  text = text.replace(/\s*[—–]\s*/g, ', ');
  text = text.replace(/\s*--\s*/g, ', ');
  // Clean up accidental punctuation collisions like "., " or "?, " or ":. "
  text = text.replace(/([.?!])[,;]\s*/g, '$1 ');
  text = text.replace(/,\s*([.?!])/g, '$1');
  text = text.replace(/\.\s*\./g, '.');
  text = text.replace(/ {2,}/g, ' ');
  return text.trim();
}

/**
 * Removes hyperactive exclamation marks from English prose while preserving
 * authentic Japanese quoted expressions like 「待って！」.
 */
export function calmExclamations(raw: string): string {
  if (!raw) return '';
  // Split around Japanese quotation brackets so quoted JP expressions stay intact
  const parts = raw.split(/(「[^」]*」)/g);
  return parts
    .map((segment) => {
      if (segment.startsWith('「') && segment.endsWith('」')) return segment;
      return segment.replace(/!+/g, '.').replace(/\.\./g, '.');
    })
    .join('')
    .replace(/\s+\./g, '.')
    .trim();
}

function extractTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

function tokenMatches(candidate: string, forbidden: string): boolean {
  if (candidate === forbidden) return true;
  // Catch real English inflections/derivations (e.g. rumor->rumors, teach->teaching, bright->brightness)
  // without false-matching unrelated words like below/belongs, wither/without, comply/compare.
  if (candidate.length >= 4 && forbidden.length >= 4) {
    const shorter = candidate.length <= forbidden.length ? candidate : forbidden;
    const longer = candidate.length <= forbidden.length ? forbidden : candidate;
    if (longer.startsWith(shorter)) {
      const tail = longer.slice(shorter.length);
      if (/^(s|es|ed|d|ing|er|est|ly|y|ness|ment|tion|al|ous|ful|less|ize|ise|s')$/.test(tail)) {
        return true;
      }
    }
    // Strip silent trailing 'e' stem match (e.g. write->writing, smoke->smoking)
    if (shorter.endsWith('e') && shorter.length >= 4) {
      const stem = shorter.slice(0, -1);
      if (longer.startsWith(stem) && /^(ing|ed|er|est|ion|ation|y)$/.test(longer.slice(stem.length))) {
        return true;
      }
    }
  }
  return false;
}

export interface SpoilerFilter {
  forbiddenFull: string[];
  forbiddenTokens: Set<string>;
  hasLeak: (text: string) => boolean;
}

/**
 * Shared stem-aware spoiler leak checker that works identically on both
 * the client (`KanjiEntry` filter) and the Node server (`server.ts` raw string arrays).
 */
export function buildSpoilerFilterFromLists(
  forbiddenSources: string[],
  lockedTargets: string[] = []
): SpoilerFilter {
  const lockedSubPhrases = new Set(
    lockedTargets
      .flatMap((s) => s.split(/[/,]/))
      .map((s) => s.toLowerCase().trim())
      .filter((s) => s.length >= 2)
  );
  const lockedTokens = new Set<string>();
  for (const phrase of lockedSubPhrases) {
    for (const tok of extractTokens(phrase)) {
      lockedTokens.add(tok);
    }
  }

  const forbiddenFull = Array.from(
    new Set(
      forbiddenSources
        .flatMap((s) => s.split(/[/,]/))
        .map((s) => s.toLowerCase().trim())
        .filter((s) => s.length >= 2 && !lockedSubPhrases.has(s))
    )
  );

  const forbiddenTokens = new Set<string>();
  for (const phrase of forbiddenFull) {
    for (const tok of extractTokens(phrase)) {
      if (!lockedTokens.has(tok)) {
        forbiddenTokens.add(tok);
      }
    }
  }

  const hasLeak = (text: string): boolean => {
    const lower = text.toLowerCase();
    for (const phrase of forbiddenFull) {
      if (phrase.length < 3 || STOPWORDS.has(phrase)) continue;
      const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) return true;
    }
    const tokens = extractTokens(text);
    for (const tok of tokens) {
      for (const ft of forbiddenTokens) {
        if (tokenMatches(tok, ft)) return true;
      }
    }
    return false;
  };

  return { forbiddenFull, forbiddenTokens, hasLeak };
}

/**
 * Builds a strict spoiler filter against active unchosen target meanings
 * (plus the primary meaning if not already locked) so hints NEVER leak answers.
 */
export function buildActiveSpoilerFilter(
  kanji: KanjiEntry,
  activeUnchosenTargets: string[],
  lockedTargets: string[] = []
): SpoilerFilter {
  const lockedLower = new Set(lockedTargets.map((m) => m.toLowerCase().trim()));
  const rawTargets =
    activeUnchosenTargets.length > 0
      ? activeUnchosenTargets
      : [kanji.meaning];

  const forbiddenSources = [...rawTargets];
  // Also guard primary meaning if it isn't already locked on the board
  if (!lockedLower.has(kanji.meaning.toLowerCase().trim())) {
    forbiddenSources.push(kanji.meaning);
  }

  return buildSpoilerFilterFromLists(forbiddenSources, lockedTargets);
}

export interface AiriVoiceValidationOptions {
  allowSpoilers?: boolean;
  spoilerFilter?: SpoilerFilter;
  fallbackEnBody?: string;
}

export interface AiriValidatedSpeechFields {
  jpLead: string;
  enBody: string;
  tag: string;
  repaired: boolean;
}

/**
 * Final strict voice enforcement gatekeeper.
 * Guarantees ZERO em-dashes, ZERO banned clichés, ZERO hype exclamations,
 * and ZERO answer leaks during active turns.
 */
export function enforceAiriVoice(
  fields: { jpLead: string; enBody: string; tag: string },
  options: AiriVoiceValidationOptions = {}
): AiriValidatedSpeechFields {
  let repaired = false;

  const cleanJp = stripEmDashes(fields.jpLead);
  let cleanEn = calmExclamations(stripEmDashes(fields.enBody));
  const cleanTag = stripEmDashes(fields.tag);

  if (cleanJp !== fields.jpLead || cleanEn !== fields.enBody || cleanTag !== fields.tag) {
    repaired = true;
  }

  if (hasBannedCliche(cleanEn)) {
    repaired = true;
    cleanEn = options.fallbackEnBody
      ? calmExclamations(stripEmDashes(options.fallbackEnBody))
      : 'Take another quiet look at the remaining choices and test which one fits the real usage.';
  }

  if (!options.allowSpoilers && options.spoilerFilter && options.spoilerFilter.hasLeak(cleanEn)) {
    repaired = true;
    const candidateFallback = options.fallbackEnBody
      ? calmExclamations(stripEmDashes(options.fallbackEnBody))
      : '';
    if (candidateFallback && !options.spoilerFilter.hasLeak(candidateFallback)) {
      cleanEn = candidateFallback;
    } else {
      cleanEn = 'Inspect the surviving tiles quietly and test which one matches the real Japanese usage.';
    }
  }

  return {
    jpLead: cleanJp,
    enBody: cleanEn,
    tag: cleanTag,
    repaired,
  };
}
