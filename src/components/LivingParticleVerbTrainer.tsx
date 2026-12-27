import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  PARTICLE_CHEAT_SHEET,
  PARTICLE_VERB_CONTRASTS,
  SLOT_ROLE_META,
  type ContrastSentencePair,
} from '../data/livingGrammarData';
import { recordGrammarPractice } from '../engine/livingJapanese';
import { playSound } from '../engine/soundEngine';
import type { PlayerSaveData } from '../types/kanji';
import { katakanaToHiragana, romajiToHiragana } from '../utils/japanese';
import { speakAiriVoice } from '../utils/japaneseSpeech';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';
import { SegmentedPillTabs, type SegmentedPillTabItem } from './ui/LivingBentoWidgets';
import { ProgressiveFluxBar } from './ui/ProgressiveFluxBar';
import { SpotlightGlowCard } from './ui/SpotlightGlowCard';

export type GrammarSenseiCue = {
  jpLead: string;
  enBody: string;
  badge: string;
  state?: 'guide' | 'match' | 'correct' | 'study' | 'review';
  speakJp?: string;
};

type RampStep = '1' | '2' | '3' | '4';

const RAMP_TAB_ITEMS: ReadonlyArray<SegmentedPillTabItem<RampStep>> = [
  { id: '1', label: '1. See & Hear', testId: 'pvc-step-1' },
  { id: '2', label: '2. Pick Particle', testId: 'pvc-step-2' },
  { id: '3', label: '3. Type Particle', testId: 'pvc-step-3' },
  { id: '4', label: '4. Type Sentence', testId: 'pvc-step-4' },
];

function speakJp(text: string) {
  speakAiriVoice(text, {
    emotion: 'normal',
    voisonaPresetId: 'dictionary_crisp',
    force: true,
  });
}

function normJp(s: string): string {
  return katakanaToHiragana(romajiToHiragana(s.trim()))
    .replace(/[\s。、？！?!]/g, '')
    .trim();
}

export function LivingParticleVerbTrainer({
  save,
  update,
  onReward,
  onSenseiCue,
}: {
  save?: PlayerSaveData;
  update?: Dispatch<SetStateAction<PlayerSaveData>>;
  onReward?: (msg: string) => void;
  onSenseiCue?: (cue: GrammarSenseiCue) => void;
}) {
  const [groupIdx, setGroupIdx] = useState(0);
  const [pairIdx, setPairIdx] = useState(0);
  const [step, setStep] = useState<RampStep>('1');
  const [colorsOn, setColorsOn] = useState(true);
  const [cheatOpen, setCheatOpen] = useState(false);

  const [pickedOpt, setPickedOpt] = useState<string | null>(null);
  const [slotInput, setSlotInput] = useState('');
  const [slotStatus, setSlotStatus] = useState<'idle' | 'ok' | 'miss'>('idle');
  const [fullInput, setFullInput] = useState('');
  const [fullStatus, setFullStatus] = useState<'idle' | 'ok' | 'miss'>('idle');

  const group = PARTICLE_VERB_CONTRASTS[groupIdx];
  const activePair: ContrastSentencePair = group.pairs[pairIdx] ?? group.pairs[0];
  const savedQuizzes = save?.living?.grammar?.quizzes ?? {};

  const totalPairs = useMemo(
    () => PARTICLE_VERB_CONTRASTS.reduce((sum, g) => sum + g.pairs.length, 0),
    []
  );
  const clearedTotalPairs = useMemo(
    () =>
      PARTICLE_VERB_CONTRASTS.reduce(
        (sum, g) => sum + g.pairs.filter((p) => Boolean(savedQuizzes[`pvc:${p.id}`])).length,
        0
      ),
    [savedQuizzes]
  );
  const clearedGroupPairs = group.pairs.filter((p) => Boolean(savedQuizzes[`pvc:${p.id}`])).length;
  const groupPct = group.pairs.length > 0 ? Math.round((clearedGroupPairs / group.pairs.length) * 100) : 0;

  const choiceOptions = useMemo(() => {
    const uniq = [...new Set(group.pairs.map((p) => p.particle))];
    if (!uniq.includes('は') && uniq.length < 4) uniq.push('は');
    if (!uniq.includes('に') && uniq.length < 4) uniq.push('に');
    return uniq;
  }, [group]);

  function resetInteraction(nextStep: RampStep = '1', nextPair = pairIdx) {
    setStep(nextStep);
    setPairIdx(nextPair);
    setPickedOpt(null);
    setSlotInput('');
    setSlotStatus('idle');
    setFullInput('');
    setFullStatus('idle');
  }

  function handleFullCheck() {
    const typed = normJp(fullInput);
    if (!typed) return;
    const valid = new Set(
      [activePair.fullJp, activePair.fullReading, ...activePair.acceptedFull].map(normJp)
    );
    const ok = valid.has(typed);
    setFullStatus(ok ? 'ok' : 'miss');
    playSound(ok ? 'correct' : 'wrong');
    if (ok) {
      speakJp(activePair.fullReading);
      onSenseiCue?.({
        jpLead: `${activePair.fullJp}。きれいに入ったよ。`,
        enBody: `Spotless! 「${activePair.particle}」 locks 「${activePair.anchor}」 cleanly to 「${activePair.verb}」. ${activePair.whyShort}`,
        badge: 'Contrast Mastered',
        state: 'match',
        speakJp: activePair.fullReading,
      });
      if (update) {
        update((prev) => {
          const res = recordGrammarPractice(prev, {
            kind: 'quiz',
            id: `pvc:${activePair.id}`,
            trapTag: group.trapTag,
          });
          if (res.xpAwarded > 0 || res.cooledTrapLabel) {
            onReward?.(
              [
                res.xpAwarded > 0 ? 'Contrast verified' : null,
                res.cooledTrapLabel ? `Trap cooled: ${res.cooledTrapLabel}` : null,
              ]
                .filter(Boolean)
                .join(' · ')
            );
          }
          return res.save;
        });
      }
    } else {
      speakAiriVoice('惜しいね。助詞と動詞のつながりを見てみよう。', {
        emotion: 'normal',
        voisonaPresetId: 'calm_miss',
        force: true,
      });
      onSenseiCue?.({
        jpLead: '助詞と動詞のつながりを見てみよう。',
        enBody: `Target shape: ${activePair.anchor} + ${activePair.particleEn} + ${activePair.verbEn}. ${activePair.whyShort}`,
        badge: 'Check Pairing',
        state: 'correct',
        speakJp: activePair.fullReading,
      });
    }
  }

  function handleSlotCheck() {
    const typed = normJp(slotInput);
    if (!typed) return;
    const ok = typed === normJp(activePair.particle) || typed === normJp(activePair.particleReading);
    setSlotStatus(ok ? 'ok' : 'miss');
    playSound(ok ? 'correct' : 'wrong');
    if (ok) {
      speakJp(activePair.fullReading);
      onSenseiCue?.({
        jpLead: `そう、「${activePair.particle}」がぴったり。`,
        enBody: `Exact particle! ${activePair.whyShort} Ready for Step 4 to type the full sentence unaided.`,
        badge: 'Particle Locked',
        state: 'match',
        speakJp: activePair.fullReading,
      });
    } else {
      speakAiriVoice(`ここは、${activePair.particleReading}。`, {
        emotion: 'normal',
        voisonaPresetId: 'calm_miss',
        force: true,
      });
      onSenseiCue?.({
        jpLead: `動詞「${activePair.verb}」を見て。`,
        enBody: `The verb 「${activePair.verb}」 (${activePair.verbEn}) expects "${activePair.particleEn}". Try typing 「${activePair.particleReading}」.`,
        badge: 'Particle Hint',
        state: 'correct',
        speakJp: activePair.fullReading,
      });
    }
  }

  const pColor = colorsOn ? SLOT_ROLE_META[activePair.particleRole].color : 'inherit';
  const vColor = colorsOn ? SLOT_ROLE_META.verb.color : 'inherit';

  return (
    <div className="lj-pvc-wrap" data-testid="living-particle-verb-trainer">
      {/* Top Toolbar: Role Legend + Colors ON/OFF + Particle Cheat Sheet Toggle */}
      <div className="lj-kicker-row">
        <div className="lj-inline" style={{ margin: 0, gap: 6 }}>
          <span
            className="lj-pvc-legend-chip"
            style={{ '--slot-color': SLOT_ROLE_META.noun.color } as React.CSSProperties}
          >
            Noun / Anchor
          </span>
          <span
            className="lj-pvc-legend-chip"
            style={{ '--slot-color': SLOT_ROLE_META.particle.color } as React.CSSProperties}
          >
            Particle (に/で)
          </span>
          <span
            className="lj-pvc-legend-chip"
            style={{ '--slot-color': SLOT_ROLE_META.object.color } as React.CSSProperties}
          >
            Object (を)
          </span>
          <span
            className="lj-pvc-legend-chip"
            style={{ '--slot-color': SLOT_ROLE_META.subject.color } as React.CSSProperties}
          >
            Subject (が)
          </span>
          <span
            className="lj-pvc-legend-chip"
            style={{ '--slot-color': SLOT_ROLE_META.verb.color } as React.CSSProperties}
          >
            Verb / Ending
          </span>
        </div>
        <div className="lj-inline" style={{ margin: 0, gap: 6 }}>
          <button
            type="button"
            data-testid="pvc-colors-toggle"
            className="lj-mini-btn"
            aria-pressed={colorsOn}
            onClick={() => setColorsOn((v) => !v)}
          >
            {colorsOn ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>{colorsOn ? 'Colors ON' : 'Colors OFF'}</span>
          </button>
          <button
            type="button"
            data-testid="pvc-cheatsheet-toggle"
            className="lj-mini-btn"
            aria-pressed={cheatOpen}
            onClick={() => setCheatOpen((v) => !v)}
          >
            <BookOpen size={13} />
            <span>{cheatOpen ? 'Hide Cheat Sheet' : 'Particle Cheat Sheet'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible At-a-Glance Particle Cheat Sheet */}
      {cheatOpen && (
        <div className="lj-gs-subpanel lj-pvc-sheet" data-testid="pvc-cheat-sheet">
          <div className="lj-kicker-row">
            <span className="lj-native-label" style={{ marginBottom: 0 }}>
              At-a-Glance Particle Cheat Sheet · Tap Any Particle to Hear AI.RI
            </span>
          </div>
          <div className="lj-pvc-sheet-grid">
            {PARTICLE_CHEAT_SHEET.map((item) => {
              const roleColor = colorsOn ? SLOT_ROLE_META[item.role].color : 'var(--edge)';
              return (
                <button
                  key={item.particle}
                  type="button"
                  data-sfx="custom"
                  className="lj-pvc-sheet-item lj-gs-tile"
                  style={{ '--slot-color': roleColor } as React.CSSProperties}
                  onClick={() => {
                    speakJp(item.exampleReading);
                    onSenseiCue?.({
                      jpLead: item.exampleJp,
                      enBody: `「${item.particle}」 means "${item.english}". Common triggers: ${item.triggerVerbs}. Example: ${item.exampleEn}`,
                      badge: `Particle 「${item.particle}」`,
                      state: 'study',
                      speakJp: item.exampleReading,
                    });
                  }}
                >
                  <div className="lj-pvc-sheet-top">
                    <strong lang="ja" style={{ color: colorsOn ? roleColor : undefined }}>
                      {item.particle}
                    </strong>
                    {item.pronounced && <em className="lj-pvc-pron">“{item.pronounced}”</em>}
                    <Volume2 size={12} style={{ marginLeft: 'auto', opacity: 0.7 }} />
                  </div>
                  <div className="lj-pvc-sheet-en">{item.english}</div>
                  <div className="lj-pvc-sheet-verbs" lang="ja">
                    Pairs with: {item.triggerVerbs}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Contrast Group Picker */}
      <div className="lj-inline" style={{ margin: 0 }} role="tablist" aria-label="Contrast groups">
        {PARTICLE_VERB_CONTRASTS.map((g, i) => {
          const cleared = g.pairs.filter((p) => Boolean(savedQuizzes[`pvc:${p.id}`])).length;
          return (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-pressed={groupIdx === i}
              data-testid={`pvc-group-${g.id}`}
              onClick={() => {
                setGroupIdx(i);
                resetInteraction('1', 0);
                onSenseiCue?.({
                  jpLead: `${g.anchorLabel}の使い分けを見よう。`,
                  enBody: g.summary,
                  badge: 'Particle x Verb',
                  state: 'guide',
                  speakJp: g.pairs[0]?.fullReading,
                });
              }}
            >
              {cleared === g.pairs.length ? '✓ ' : ''}
              {g.title.split(':')[0]} ({cleared}/{g.pairs.length})
            </button>
          );
        })}
      </div>

      {/* Main Contrast & 4-Step Typing Ramp Card */}
      <SpotlightGlowCard
        glowColor="blue"
        intensity="subtle"
        padding="md"
        className="lj-gs-canvas-card"
      >
        <div className="lj-grammar-card">
          <div className="lj-kicker-row">
            <div>
              <span className="lj-kicker">{group.anchorLabel}</span>
              <h2 style={{ margin: '2px 0 4px' }}>{group.title}</h2>
              <p className="lj-muted" style={{ margin: 0 }}>
                {group.summary}
              </p>
            </div>
            <span className="lj-pass-pill" data-testid="pvc-total-progress">
              {clearedTotalPairs}/{totalPairs} Mastered
            </span>
          </div>

          <ProgressiveFluxBar
            progress={groupPct}
            size="sm"
            tone={groupPct === 100 ? 'emerald' : 'flux'}
            label={`Active group mastery · ${group.title.split(':')[0]}`}
            sublabel={`${clearedGroupPairs}/${group.pairs.length} typed`}
            data-testid="pvc-group-flux"
          />

          {/* 4-Step Ramp Selector via SegmentedPillTabs */}
          <SegmentedPillTabs
            items={RAMP_TAB_ITEMS}
            value={step}
            onChange={(nextStep) => {
              setStep(nextStep);
              setPickedOpt(null);
              setSlotInput('');
              setSlotStatus('idle');
              setFullInput('');
              setFullStatus('idle');
              const stepCueMap: Record<RampStep, string> = {
                '1': 'Tap any card to hear how the trailing verb chooses the particle behind the same noun.',
                '2': `Pick the exact particle that connects 「${activePair.anchor}」 to 「${activePair.verb}」.`,
                '3': `Type just the missing particle in romaji or kana for 「${activePair.fullEn}」.`,
                '4': `Type the complete Japanese sentence unaided to lock in "${activePair.fullEn}".`,
              };
              onSenseiCue?.({
                jpLead: activePair.fullJp,
                enBody: stepCueMap[nextStep],
                badge: `Ramp Step ${nextStep}/4`,
                state: 'guide',
                speakJp: activePair.fullReading,
              });
            }}
            size="sm"
            variant="ink"
            ariaLabel="Difficulty ramp"
            data-testid="pvc-ramp-tabs"
          />

          {/* STEP 1: Side-by-Side Same-Word Differentiator */}
          {step === '1' && (
            <div className="lj-pvc-grid" data-testid="pvc-step-1-grid">
              {group.pairs.map((pair, idx) => {
                const pairPColor = colorsOn
                  ? SLOT_ROLE_META[pair.particleRole].color
                  : 'var(--fg)';
                const pairVColor = colorsOn ? SLOT_ROLE_META.verb.color : 'var(--fg)';
                const isDone = Boolean(savedQuizzes[`pvc:${pair.id}`]);
                return (
                  <button
                    key={pair.id}
                    type="button"
                    data-sfx="custom"
                    className={`lj-pvc-pair-card lj-gs-tile ${pairIdx === idx ? 'is-focused' : ''}`}
                    onClick={() => {
                      setPairIdx(idx);
                      speakJp(pair.fullReading);
                      onSenseiCue?.({
                        jpLead: pair.fullJp,
                        enBody: `「${pair.anchor}」 + 「${pair.particle}」 (${pair.particleEn}) + 「${pair.verb}」 (${pair.verbEn}). ${pair.whyShort}`,
                        badge: `${pair.particle} + ${pair.verb}`,
                        state: 'study',
                        speakJp: pair.fullReading,
                      });
                    }}
                  >
                    <div className="lj-pvc-sentence" lang="ja">
                      <span className="lj-pvc-tok-anchor">{pair.anchor}</span>
                      <span
                        className={colorsOn ? 'lj-pvc-tok-role' : ''}
                        style={
                          colorsOn
                            ? {
                                color: pairPColor,
                                borderColor: `${pairPColor}88`,
                                background: `${pairPColor}18`,
                              }
                            : undefined
                        }
                      >
                        {pair.particle}
                      </span>
                      <span
                        className={colorsOn ? 'lj-pvc-tok-role' : ''}
                        style={
                          colorsOn
                            ? {
                                color: pairVColor,
                                borderColor: `${pairVColor}88`,
                                background: `${pairVColor}18`,
                              }
                            : undefined
                        }
                      >
                        {pair.verb}
                      </span>
                    </div>
                    <div className="lj-pvc-pair-en">
                      <strong>{pair.fullEn}</strong>
                      {isDone && <span className="lj-pvc-done-dot">✓ Typed</span>}
                    </div>
                    <div className="lj-pvc-pair-meta">
                      <span>
                        <b style={{ color: pairPColor }} lang="ja">
                          {pair.particle}
                        </b>{' '}
                        = {pair.particleEn}
                      </span>
                      <span>
                        <b style={{ color: pairVColor }} lang="ja">
                          {pair.verb}
                        </b>{' '}
                        = {pair.verbEn}
                      </span>
                    </div>
                    <p className="lj-pvc-why">{pair.whyShort}</p>
                  </button>
                );
              })}

              {/* Lexicon Quick-Inspect Strip for Focused Contrast Pair */}
              <div className="lj-gs-xray-strip" style={{ gridColumn: '1 / -1' }}>
                <div className="lj-gs-xray-head">
                  <span className="lj-native-label" style={{ marginBottom: 0 }}>
                    <Sparkles size={12} style={{ display: 'inline', marginRight: 5 }} />
                    Hover or Tap Words to Inspect Pitch &amp; Kanji ({activePair.fullJp})
                  </span>
                  <button
                    type="button"
                    data-sfx="custom"
                    className="lj-mini-btn"
                    onClick={() => speakJp(activePair.fullReading)}
                  >
                    <Volume2 size={13} /> Hear pair
                  </button>
                </div>
                <div className="lj-inline" style={{ margin: 0, gap: 8 }}>
                  <InteractiveLexiconToken
                    surface={activePair.anchor}
                    reading={activePair.anchorReading}
                    save={save}
                    dockMode="side"
                    className="lj-gs-lex-chip"
                  />
                  <span className="lj-muted">+</span>
                  <InteractiveLexiconToken
                    surface={activePair.particle}
                    reading={activePair.particleReading}
                    save={save}
                    dockMode="side"
                    className="lj-gs-lex-chip"
                  />
                  <span className="lj-muted">+</span>
                  <InteractiveLexiconToken
                    surface={activePair.verb}
                    reading={activePair.verbReading}
                    save={save}
                    dockMode="side"
                    className="lj-gs-lex-chip"
                  />
                  <button
                    type="button"
                    className="lj-primary"
                    style={{ marginLeft: 'auto' }}
                    onClick={() => resetInteraction('2', pairIdx)}
                  >
                    Practice Picking Particles <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Active Target Selector for Steps 2, 3, and 4 */}
          {step !== '1' && (
            <div className="lj-pvc-drill-box">
              <div className="lj-inline" style={{ margin: '0 0 8px', gap: 6 }}>
                {group.pairs.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    className="lj-mini-btn"
                    aria-pressed={pairIdx === idx}
                    onClick={() => resetInteraction(step, idx)}
                  >
                    {savedQuizzes[`pvc:${p.id}`] ? '✓ ' : ''}#{idx + 1}: {p.fullEn.replace(/\.$/, '')}
                  </button>
                ))}
              </div>

              <div className="lj-order-head">
                <div>
                  <span className="lj-native-label">
                    {step === '2'
                      ? 'Step 2 · Pick the matching particle'
                      : step === '3'
                        ? 'Step 3 · Type just the missing particle (romaji auto-converts)'
                        : 'Step 4 · Type the whole Japanese sentence (no tiles!)'}
                  </span>
                  <h3 style={{ margin: '4px 0' }}>{activePair.fullEn}</h3>
                </div>
                <button
                  type="button"
                  data-sfx="custom"
                  className="lj-audio"
                  onClick={() => speakJp(activePair.fullReading)}
                >
                  <Volume2 size={16} /> <span>Hear</span>
                </button>
              </div>

              {/* STEP 2: Pick Particle */}
              {step === '2' && (
                <>
                  <div className="lj-pvc-sentence is-large" lang="ja">
                    <span className="lj-pvc-tok-anchor">{activePair.anchor}</span>
                    <span
                      className="lj-pvc-blank"
                      style={
                        pickedOpt === activePair.particle && colorsOn
                          ? { color: pColor, borderColor: pColor }
                          : undefined
                      }
                    >
                      {pickedOpt || '＿'}
                    </span>
                    <span
                      className={colorsOn ? 'lj-pvc-tok-role' : ''}
                      style={
                        colorsOn
                          ? {
                              color: vColor,
                              borderColor: `${vColor}88`,
                              background: `${vColor}18`,
                            }
                          : undefined
                      }
                    >
                      {activePair.verb}
                    </span>
                  </div>
                  <div className="lj-inline">
                    {choiceOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        data-sfx="custom"
                        aria-pressed={pickedOpt === opt}
                        onClick={() => {
                          setPickedOpt(opt);
                          const ok = opt === activePair.particle;
                          playSound(ok ? 'correct' : 'wrong');
                          if (ok) {
                            speakJp(activePair.fullReading);
                            onSenseiCue?.({
                              jpLead: `${activePair.fullJp}。正解だよ。`,
                              enBody: `${activePair.whyShort} Now step up to Step 3 and type 「${activePair.particle}」 from memory.`,
                              badge: 'Exact Match',
                              state: 'match',
                              speakJp: activePair.fullReading,
                            });
                          } else {
                            speakJp(opt);
                            onSenseiCue?.({
                              jpLead: `「${opt}」じゃないよ。動詞を見て。`,
                              enBody: `Notice the verb 「${activePair.verb}」 (${activePair.verbEn}). Ask what role 「${activePair.anchor}」 plays before it.`,
                              badge: 'Re-check Verb',
                              state: 'correct',
                              speakJp: activePair.fullReading,
                            });
                          }
                        }}
                      >
                        <span lang="ja">{opt}</span>
                      </button>
                    ))}
                  </div>
                  {pickedOpt && (
                    <div
                      className={pickedOpt === activePair.particle ? 'lj-result' : 'lj-drill-error'}
                      role="status"
                    >
                      <strong>
                        {pickedOpt === activePair.particle
                          ? `✓ Exact match! ${activePair.whyShort}`
                          : `× Notice the verb 「${activePair.verb}」 (${activePair.verbEn}). Try another particle.`}
                      </strong>
                      {pickedOpt === activePair.particle && (
                        <div className="lj-inline" style={{ margin: '8px 0 0' }}>
                          <button type="button" className="lj-primary" onClick={() => setStep('3')}>
                            Next: Type Particle <ArrowRight size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* STEP 3: Type Just the Particle */}
              {step === '3' && (
                <>
                  <div className="lj-pvc-sentence is-large" lang="ja">
                    <span className="lj-pvc-tok-anchor">{activePair.anchor}</span>
                    <input
                      type="text"
                      data-testid="pvc-slot-input"
                      lang="ja"
                      className="lj-pvc-inline-input"
                      value={slotInput}
                      onChange={(e) => {
                        setSlotInput(e.target.value);
                        setSlotStatus('idle');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSlotCheck();
                        }
                      }}
                      placeholder="de / ni"
                    />
                    <span
                      className={colorsOn ? 'lj-pvc-tok-role' : ''}
                      style={
                        colorsOn
                          ? {
                              color: vColor,
                              borderColor: `${vColor}88`,
                              background: `${vColor}18`,
                            }
                          : undefined
                      }
                    >
                      {activePair.verb}
                    </span>
                  </div>
                  <div className="lj-inline" style={{ margin: 0 }}>
                    <button type="button" className="lj-primary" onClick={handleSlotCheck}>
                      Check Particle <ArrowRight size={14} />
                    </button>
                    {slotInput.trim() && (
                      <small className="lj-muted" lang="ja">
                        Preview: {katakanaToHiragana(romajiToHiragana(slotInput.trim()))}
                      </small>
                    )}
                  </div>
                  {slotStatus !== 'idle' && (
                    <div
                      className={slotStatus === 'ok' ? 'lj-result' : 'lj-drill-error'}
                      role="status"
                    >
                      <strong>
                        {slotStatus === 'ok'
                          ? `✓ Clean! 「${activePair.particle}」 fits 「${activePair.verb}」.`
                          : `× Not quite. Hint: ${activePair.particleEn}.`}
                      </strong>
                      {slotStatus === 'ok' && (
                        <div className="lj-inline" style={{ margin: '8px 0 0' }}>
                          <button type="button" className="lj-primary" onClick={() => setStep('4')}>
                            Next: Type Whole Sentence <ArrowRight size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* STEP 4: Type Full Short Sentence Unaided */}
              {step === '4' && (
                <>
                  <div className="lj-inline" style={{ margin: 0, gap: 8 }}>
                    <input
                      type="text"
                      data-testid="pvc-full-input"
                      lang="ja"
                      style={{ flex: '1 1 260px', maxWidth: 420 }}
                      value={fullInput}
                      onChange={(e) => {
                        setFullInput(e.target.value);
                        setFullStatus('idle');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleFullCheck();
                        }
                      }}
                      placeholder={`Type in kanji or hiragana (e.g. ${activePair.fullReading.slice(0, 2)}…)`}
                    />
                    <button
                      type="button"
                      data-testid="pvc-full-check-btn"
                      className="lj-primary"
                      onClick={handleFullCheck}
                    >
                      Check Sentence <ArrowRight size={14} />
                    </button>
                    <button
                      type="button"
                      className="lj-mini-btn"
                      onClick={() => {
                        setFullInput('');
                        setFullStatus('idle');
                      }}
                    >
                      <RotateCcw size={13} /> Clear
                    </button>
                  </div>
                  {fullInput.trim() && (
                    <small className="lj-muted" lang="ja">
                      Preview: {katakanaToHiragana(romajiToHiragana(fullInput.trim()))}
                    </small>
                  )}
                  {fullStatus !== 'idle' && (
                    <div
                      className={fullStatus === 'ok' ? 'lj-result' : 'lj-drill-error'}
                      role="status"
                    >
                      <strong>
                        {fullStatus === 'ok' ? (
                          <>
                            <Check size={14} style={{ display: 'inline', marginRight: 5 }} />
                            Mastered! <span lang="ja">{activePair.fullJp}</span> (
                            {activePair.fullReading})
                          </>
                        ) : (
                          <>
                            Keep going! Target shape: {activePair.anchor} + {activePair.particleEn}{' '}
                            + {activePair.verbEn}.
                          </>
                        )}
                      </strong>
                      {fullStatus === 'ok' && (
                        <div className="lj-inline" style={{ margin: '8px 0 0' }}>
                          {pairIdx + 1 < group.pairs.length ? (
                            <button
                              type="button"
                              className="lj-primary"
                              onClick={() => resetInteraction('4', pairIdx + 1)}
                            >
                              Next Contrast Sentence <ArrowRight size={14} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="lj-primary"
                              onClick={() => {
                                setGroupIdx((g) => (g + 1) % PARTICLE_VERB_CONTRASTS.length);
                                resetInteraction('1', 0);
                              }}
                            >
                              Next Contrast Group <ArrowRight size={14} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </SpotlightGlowCard>
    </div>
  );
}
