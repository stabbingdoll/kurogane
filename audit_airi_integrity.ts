import { ALL_KANJI } from './src/data/kanjiCatalog';
import { describeExactActiveMeaning } from './src/data/airiKanjiPersonaDb';
import { analyzeTargetRelationship } from './src/engine/airi/airiGroundTruthContext';
import { matchConceptFamilies } from './src/engine/airi/airiSemantics';

/**
 * Global Kanji-Hint Integrity & Semantic Similarity Audit across ALL 1,410 kanji (3,148 targets).
 * Flags:
 *  1. Any meaning target whose generated deductive clue belongs to an incompatible semantic domain
 *     (e.g., 友[ally] -> scale/size, 刀[katana] -> speech/dialogue, 心[heart] -> art/writing,
 *      大[great]/作[create] -> food/drink).
 *  2. Any known near-synonym pair falsely labeled as `distinct_meanings` (e.g. 内 inside/within,
 *     友 friend/ally, 刀 blade/katana, 一 one/single/first, 水 water/liquid, 木 tree/wood).
 *  3. Any true polysemy pair falsely collapsed to `close_nuances` (e.g. 門 gate/clan, 空 sky/empty,
 *     金 gold/money, 安 cheap/safe).
 */

const DOMAIN_INTEGRITY_GUARDS: Array<{ name: string; clueRe: RegExp; allowedFamilyIds: string[] }> = [
  {
    name: 'scale/quality',
    clueRe: /comparing two objects|measurable quality: size, weight, fullness/i,
    allowedFamilyIds: ['scale_quality', 'spatial_position'],
  },
  {
    name: 'writing/art',
    clueRe: /open desk with ink, pages|marks set cleanly onto paper/i,
    allowedFamilyIds: ['writing_art'],
  },
  {
    name: 'speech/dialogue',
    clueRe: /human voices rather than silent objects|two people talking/i,
    allowedFamilyIds: ['speech_language'],
  },
  {
    name: 'time/calendar',
    clueRe: /clock face or a wall calendar|slice of passing time/i,
    allowedFamilyIds: ['time_calendar'],
  },
  {
    name: 'food/flavor',
    clueRe: /kitchen table or cafe counter|taste and nourishment/i,
    allowedFamilyIds: ['food_flavor'],
  },
  {
    name: 'money/commerce',
    clueRe: /counter weighing a price tag|trail of value and exchange/i,
    allowedFamilyIds: ['money_commerce'],
  },
  {
    name: 'interior/space',
    clueRe: /sheltered side of a boundary|stepping past a doorway out of the rain/i,
    allowedFamilyIds: ['interior'],
  },
  {
    name: 'friendship/bond',
    clueRe: /stays on your side without keeping score|walking side by side with quiet trust/i,
    allowedFamilyIds: ['friendship'],
  },
];

let totalTargets = 0;
const mismatches: string[] = [];

for (const k of ALL_KANJI) {
  for (const m of k.allMeanings) {
    totalTargets++;
    const desc = describeExactActiveMeaning(k, m, () => false, 1);
    const matchedIds = new Set(matchConceptFamilies(m).map((f) => f.id));

    for (const guard of DOMAIN_INTEGRITY_GUARDS) {
      if (guard.clueRe.test(desc.text)) {
        const ok = guard.allowedFamilyIds.some((id) => matchedIds.has(id));
        if (!ok) {
          mismatches.push(`${k.char}[${m}] -> ${guard.name} mismatch ("${desc.text}")`);
        }
      }
    }
  }
}

// Verify synonym vs distinct classifications on canonical test cases
const MUST_BE_CLOSE: Array<[string, string[]]> = [
  ['内', ['inside', 'within']],
  ['外', ['outside', 'exterior']],
  ['友', ['friend', 'ally']],
  ['刀', ['blade', 'katana']],
  ['早', ['early', 'fast']],
  ['一', ['one', 'single', 'first']],
  ['水', ['water', 'liquid', 'waters']],
  ['木', ['tree', 'wood', 'timber', 'woodland']],
  ['土', ['earth', 'soil', 'ground']],
  ['人', ['person', 'human', 'mortal', 'humanity']],
  ['女', ['woman', 'female']],
  ['男', ['man', 'male']],
  ['父', ['father', 'dad', 'patriarch']],
];

const MUST_BE_DISTINCT: Array<[string, string[]]> = [
  ['門', ['gate', 'clan / sect']],
  ['空', ['sky', 'empty']],
  ['金', ['gold', 'money']],
  ['安', ['cheap', 'safe']],
  ['足', ['foot', 'suffice']],
  ['日', ['sun', 'day']],
];

const relationErrors: string[] = [];
for (const [ch, list] of MUST_BE_CLOSE) {
  const rel = analyzeTargetRelationship(list);
  if (rel !== 'close_nuances') {
    relationErrors.push(`${ch} [${list.join(', ')}] expected close_nuances, got ${rel}`);
  }
}
for (const [ch, list] of MUST_BE_DISTINCT) {
  const rel = analyzeTargetRelationship(list);
  if (rel !== 'distinct_meanings') {
    relationErrors.push(`${ch} [${list.join(', ')}] expected distinct_meanings, got ${rel}`);
  }
}

// Global multi-meaning breakdown
let distinctCount = 0;
let closeCount = 0;
let relatedCount = 0;
for (const k of ALL_KANJI) {
  if (k.allMeanings.length < 2) continue;
  const rel = analyzeTargetRelationship(k.allMeanings);
  if (rel === 'distinct_meanings') distinctCount++;
  else if (rel === 'close_nuances') closeCount++;
  else relatedCount++;
}

console.log('=== GLOBAL KANJI-HINT INTEGRITY AUDIT ===');
console.log(`Checked: ${ALL_KANJI.length} kanji (${totalTargets} active meaning targets)`);
console.log(`Domain mismatches: ${mismatches.length}`);
console.log(`Multi-meaning breakdown (${distinctCount + closeCount + relatedCount} kanji): close_nuances=${closeCount}, related_meanings=${relatedCount}, distinct_meanings=${distinctCount}`);
console.log(`Canonical synonym/polysemy checks failed: ${relationErrors.length}`);

console.log('\n=== SPOT PROOF: 友, 内, 金, 刀 ===');
for (const ch of ['友', '内', '金', '刀']) {
  const k = ALL_KANJI.find((x) => x.char === ch)!;
  console.log(`${ch} | allMeanings=${JSON.stringify(k.allMeanings)} | relation=${analyzeTargetRelationship(k.allMeanings)}`);
  for (const m of k.allMeanings) {
    const d = describeExactActiveMeaning(k, m, () => false, 1);
    console.log(`   [${m}] (${d.sourceTag}) => ${d.text}`);
  }
}

if (mismatches.length > 0) {
  console.error('\nMISMATCHES:\n' + mismatches.slice(0, 20).join('\n'));
}
if (relationErrors.length > 0) {
  console.error('\nRELATION ERRORS:\n' + relationErrors.join('\n'));
}
if (mismatches.length > 0 || relationErrors.length > 0) {
  process.exit(1);
}
console.log('\nGLOBAL INTEGRITY AUDIT PASSED WITH 0 MISMATCHES!');
