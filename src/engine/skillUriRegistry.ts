/**
 * KUROGANE · Canonical Skill URI Registry, Aliasing & Content Evolution Tombstones
 *
 * Ensures historical LedgerEventV2 records and item dossiers survive multi-year
 * curriculum updates, word splits, route renames, and retired drills without
 * orphaning progress or crashing lookups.
 */

import { CONFUSABLE_TWIN_CLUSTERS } from '../data/kanjiStructureGraph';
import type { PortfolioFacetId } from '../types/lifelongProfile';

export type SkillUriKind =
  | 'kanji'
  | 'kana'
  | 'facet'
  | 'reading'
  | 'word'
  | 'route'
  | 'grammar'
  | 'immersion'
  | 'fa'
  | 'airi_chat'
  | 'sekai'
  | 'ext';

export const kanjiUri = (char: string): string => `kanji:${char.trim()}`;
export const kanaUri = (script: 'hiragana' | 'katakana', symbol: string): string =>
  `kana:${script}:${symbol.trim()}`;
export const airiChatUri = (sessionId: string): string => `airi_chat:${sessionId.trim()}`;
export const facetUri = (char: string, facet: PortfolioFacetId | 'meaning' | 'reading_kun' | 'reading_on'): string =>
  `facet:${char.trim()}:${facet}`;
export const readingUri = (char: string, kind: 'kun' | 'on' | 'word', kana: string): string =>
  `reading:${char.trim()}:${kind}:${kana.trim()}`;
export const wordUri = (wordIdOrSurface: string): string => `word:${wordIdOrSurface.trim()}`;
export const wordSenseUri = (senseId: string): string => `word:sense:${senseId.trim()}`;
export const routeUri = (routeId: string, step?: string): string =>
  step ? `route:${routeId.trim()}:${step.trim()}` : `route:${routeId.trim()}`;
export const grammarUri = (tag: string): string => `grammar:${tag.trim()}`;
export const immersionUri = (snippetId: string): string => `immersion:${snippetId.trim()}`;
export const fieldArchiveUri = (entryId: string): string => `fa:${entryId.trim()}`;
export const sekaiUri = (subspace: string, itemId: string): string =>
  `sekai:${subspace.trim()}:${itemId.trim()}`;

/**
 * Append-only alias redirect map for renamed/merged content URIs across multi-year versions.
 * Example: 'route:old-cafe-order:transfer' -> 'route:choose-drink:transfer'
 */
export const SKILL_URI_ALIAS_MAP: Record<string, string> = Object.freeze({
  // Reserved append-only redirect entries for future curriculum maintenance
});

/**
 * Retired content URIs hidden from active queues while preserving 100% of historical evidence.
 */
export const RETIRED_SKILL_TOMBSTONES: ReadonlySet<string> = new Set<string>([
  // Retired drills remain inspectable in historical dossiers
]);

export function resolveCanonicalSkillUri(
  rawUri: string,
  extraAliases?: Readonly<Record<string, string>>
): string {
  let current = rawUri.trim();
  const visited = new Set<string>();
  while (!visited.has(current)) {
    visited.add(current);
    const mapped = extraAliases?.[current] ?? SKILL_URI_ALIAS_MAP[current];
    if (!mapped || mapped === current) break;
    current = mapped;
  }
  return current;
}

export function isRetiredSkillUri(
  uri: string,
  extraTombstones?: ReadonlySet<string>
): boolean {
  const canonical = resolveCanonicalSkillUri(uri);
  return RETIRED_SKILL_TOMBSTONES.has(canonical) || Boolean(extraTombstones?.has(canonical));
}

export function parseSkillUri(rawUri: string): {
  canonical: string;
  kind: SkillUriKind;
  segments: string[];
  retired: boolean;
} {
  const canonical = resolveCanonicalSkillUri(rawUri);
  const parts = canonical.split(':');
  const head = parts[0];
  const knownKinds: ReadonlySet<string> = new Set([
    'kanji',
    'kana',
    'facet',
    'reading',
    'word',
    'route',
    'grammar',
    'immersion',
    'fa',
    'airi_chat',
    'sekai',
    'ext',
  ]);
  const kind: SkillUriKind = knownKinds.has(head) ? (head as SkillUriKind) : 'ext';
  return {
    canonical,
    kind,
    segments: parts.slice(1),
    retired: isRetiredSkillUri(canonical),
  };
}

/**
 * Checks whether two kanji characters belong to the same curated visual/phonetic twin cluster.
 * Used by Ledger diagnostics to classify confusion misses cleanly as 'visual_twin'.
 */
const TWIN_CLUSTER_INDEX: Map<string, Set<string>> = (() => {
  const map = new Map<string, Set<string>>();
  for (const cluster of CONFUSABLE_TWIN_CLUSTERS) {
    for (const ch of cluster) {
      let set = map.get(ch);
      if (!set) {
        set = new Set<string>();
        map.set(ch, set);
      }
      for (const peer of cluster) {
        if (peer !== ch) set.add(peer);
      }
    }
  }
  return map;
})();

export function areVisualTwinKanji(charA: string, charB: string): boolean {
  if (!charA || !charB || charA === charB) return false;
  return Boolean(TWIN_CLUSTER_INDEX.get(charA)?.has(charB));
}

export function getVisualTwinPeers(char: string): string[] {
  return Array.from(TWIN_CLUSTER_INDEX.get(char) ?? []);
}
