import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { ArrowRight, Check, Compass, Layers, Puzzle, RotateCcw, Sliders, Sparkles, Volume2 } from 'lucide-react';
import {
  CONJUGATION_DRILLS,
  ORDER_BLUEPRINT_EXAMPLES,
  PARTICLE_LESSONS,
  SANDBOX_PUZZLES,
  SLOT_ROLE_META,
  WORD_CLASS_BLOCKS,
} from '../data/livingGrammarData';
import { recordGrammarPractice } from '../engine/livingJapanese';
import { playSound } from '../engine/soundEngine';
import type { PlayerSaveData } from '../types/kanji';
import { speakAiriVoice } from '../utils/japaneseSpeech';
import GlowingEffect from './ui/GlowingEffect';

export type GrammarStudioTab = 'order' | 'particles' | 'blocks' | 'conjugation' | 'sandbox';
type ConjFormKey = keyof (typeof CONJUGATION_DRILLS)[number]['forms'];

const CONJ_FORM_LABELS: Array<{ key: ConjFormKey; label: string; jp: string }> = [
  { key: 'plain', label: 'Plain', jp: '辞書形' },
  { key: 'polite', label: 'Polite', jp: 'ます / です' },
  { key: 'negative', label: 'Negative', jp: 'ない' },
  { key: 'past', label: 'Past', jp: 'た / かった' },
  { key: 'request', label: 'Request / Link', jp: 'て / くて' },
  { key: 'potential', label: 'Can / Nominal', jp: '可能 / の' },
];

function speakJp(text: string) {
  speakAiriVoice(text, {
    emotion: 'normal',
    voisonaPresetId: 'dictionary_crisp',
    force: true,
  });
}

export function LivingGrammarStudio({
  initialTab = 'order',
  onStartFirstLesson,
  recommendedTitle,
  save,
  update,
}: {
  initialTab?: GrammarStudioTab;
  onStartFirstLesson?: () => void;
  recommendedTitle?: string;
  save?: PlayerSaveData;
  update?: Dispatch<SetStateAction<PlayerSaveData>>;
}) {
  const [tab, setTab] = useState<GrammarStudioTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [orderIdx, setOrderIdx] = useState(0);
  const [particleIdx, setParticleIdx] = useState(0);
  const [pickedQuiz, setPickedQuiz] = useState<Record<string, string>>({});
  const [conjCategory, setConjCategory] = useState<
    'All' | 'Irregular Verb' | 'Godan Verb' | 'Ichidan Verb' | 'い-Adjective' | 'な-Adjective'
  >('All');
  const [conjId, setConjId] = useState<string>(CONJUGATION_DRILLS[0].id);
  const [conjForm, setConjForm] = useState<ConjFormKey>('polite');
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [placed, setPlaced] = useState<string[]>([]);
  const [puzzleStatus, setPuzzleStatus] = useState<'idle' | 'pass' | 'miss'>('idle');
  const [showSandboxHint, setShowSandboxHint] = useState(false);
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);

  const savedQuizzes = save?.living?.grammar?.quizzes ?? {};
  const savedPuzzles = save?.living?.grammar?.puzzles ?? {};
  const solvedQuizCount = PARTICLE_LESSONS.filter((p) => Boolean(savedQuizzes[p.particle])).length;
  const solvedPuzzleCount = SANDBOX_PUZZLES.filter((p) => Boolean(savedPuzzles[p.id])).length;

  const filteredConjs =
    conjCategory === 'All'
      ? CONJUGATION_DRILLS
      : CONJUGATION_DRILLS.filter((c) => c.kind === conjCategory);
  const activeOrder = ORDER_BLUEPRINT_EXAMPLES[orderIdx];
  const activeParticle = PARTICLE_LESSONS[particleIdx];
  const activeConj =
    filteredConjs.find((c) => c.id === conjId) ?? filteredConjs[0] ?? CONJUGATION_DRILLS[0];
  const activeConjForm = activeConj.forms[conjForm];
  const activePuzzle = SANDBOX_PUZZLES[puzzleIdx];
  const particleQuizPick = pickedQuiz[activeParticle.particle];

  function resetPuzzle(nextIdx: number) {
    setPuzzleIdx(nextIdx);
    setPlaced([]);
    setPuzzleStatus('idle');
    setShowSandboxHint(false);
  }

  function checkPuzzle() {
    const ok =
      placed.length === activePuzzle.correctOrder.length &&
      placed.every((t, i) => t === activePuzzle.correctOrder[i]);
    setPuzzleStatus(ok ? 'pass' : 'miss');
    playSound(ok ? 'correct' : 'wrong');
    if (ok) {
      speakJp(activePuzzle.fullJp);
      if (update) {
        update((prev) => {
          const res = recordGrammarPractice(prev, {
            kind: 'puzzle',
            id: activePuzzle.id,
            trapTag: activePuzzle.trapTag,
          });
          if (res.xpAwarded > 0 || res.cooledTrapLabel) {
            setRewardBanner(
              [
                res.xpAwarded > 0 ? `+${res.xpAwarded} XP logged` : null,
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
      speakAiriVoice('惜しいね。並び順をもう一度見てみよう。', {
        emotion: 'normal',
        voisonaPresetId: 'calm_miss',
        force: true,
      });
    }
  }

  return (
    <div className="lj-grammar-studio" data-testid="living-grammar-studio">
      <div className="lj-heading">
        <div>
          <span className="lj-kicker">Sentence Architecture · 文の組み立て</span>
          <h1>Grammar &amp; Sentence Studio</h1>
          <span className="lj-muted">
            Master how Japanese sentences snap together: word order, particles, nouns, adjectives, live conjugations, and hands-on puzzles, with clickable Ui audio on every piece.
          </span>
          <div className="lj-inline" style={{ margin: '6px 0 0', gap: 8 }}>
            <span className="lj-pass-pill" data-testid="grammar-progress-pill">
              Quizzes {solvedQuizCount}/{PARTICLE_LESSONS.length} · Sandboxes {solvedPuzzleCount}/{SANDBOX_PUZZLES.length}
            </span>
            {rewardBanner && (
              <span className="lj-source-pill lj-source-exact" data-testid="grammar-reward-banner">
                ✓ {rewardBanner}
              </span>
            )}
          </div>
        </div>
        {onStartFirstLesson && (
          <button type="button" className="lj-primary" onClick={onStartFirstLesson}>
            {recommendedTitle ? `Practice: ${recommendedTitle}` : 'Practice Recommended Lesson'} <ArrowRight size={15} />
          </button>
        )}
      </div>

      {/* Color-Coded Section Tabs (5 Complete Modules) */}
      <div className="lj-inline lj-grammar-tabs" role="tablist" aria-label="Grammar modules">
        <button
          type="button"
          role="tab"
          aria-pressed={tab === 'order'}
          data-testid="grammar-tab-order"
          onClick={() => setTab('order')}
        >
          <Compass size={15} /> 1. Word Order (SOV)
        </button>
        <button
          type="button"
          role="tab"
          aria-pressed={tab === 'particles'}
          data-testid="grammar-tab-particles"
          onClick={() => setTab('particles')}
        >
          <Sparkles size={15} /> 2. Particle Compass
        </button>
        <button
          type="button"
          role="tab"
          aria-pressed={tab === 'blocks'}
          data-testid="grammar-tab-blocks"
          onClick={() => setTab('blocks')}
        >
          <Layers size={15} /> 3. Nouns, Adj &amp; Verbs
        </button>
        <button
          type="button"
          role="tab"
          aria-pressed={tab === 'conjugation'}
          data-testid="grammar-tab-conjugation"
          onClick={() => setTab('conjugation')}
        >
          <Sliders size={15} /> 4. Conjugation Lab
        </button>
        <button
          type="button"
          role="tab"
          aria-pressed={tab === 'sandbox'}
          data-testid="grammar-tab-sandbox"
          onClick={() => setTab('sandbox')}
        >
          <Puzzle size={15} /> 5. Build Sandbox ({SANDBOX_PUZZLES.length})
        </button>
      </div>

      {tab === 'order' && (
        <div className="lj-card squircle-panel lj-grammar-card">
          <GlowingEffect targetId="living-grammar-order" targetLabel="Grammar Studio · Word Order" />
          <div className="lj-grammar-rule-banner">
            <strong>The #1 Rule of Japanese:</strong> The verb ALWAYS lands at the end. Every other piece travels with a tiny particle tag glued <em>behind</em>{' '}it.
          </div>

          <div className="lj-slot-legend">
            {(['time', 'topic', 'place', 'object', 'adj', 'verb', 'end'] as const).map((r) => (
              <span
                key={r}
                className="lj-slot-badge"
                style={{ '--slot-color': SLOT_ROLE_META[r].color } as React.CSSProperties}
              >
                <b>{SLOT_ROLE_META[r].label}</b>
                <em lang="ja">{SLOT_ROLE_META[r].jp}</em>
              </span>
            ))}
          </div>

          <div className="lj-inline">
            {ORDER_BLUEPRINT_EXAMPLES.map((ex, i) => (
              <button
                key={ex.id}
                type="button"
                aria-pressed={orderIdx === i}
                onClick={() => {
                  setOrderIdx(i);
                  speakJp(ex.jpFull);
                }}
              >
                {i + 1}. {(() => {
                  const lbl = ex.en.replace(/\.$/, '').replace(/^I’m /, '').replace(/^I’ll /, '');
                  return lbl.charAt(0).toUpperCase() + lbl.slice(1);
                })()}
              </button>
            ))}
          </div>

          <div className="lj-order-stage">
            <div className="lj-order-head">
              <div>
                <span className="lj-native-label">Natural English</span>
                <h2>{activeOrder.en}</h2>
                <small className="lj-muted">Literal Japanese flow: {activeOrder.literal}</small>
              </div>
              <button
                type="button"
                data-sfx="custom"
                className="lj-audio"
                onClick={() => speakJp(activeOrder.jpFull)}
              >
                <Volume2 size={17} /> <span>Hear full sentence</span>
              </button>
            </div>

            <div className="lj-order-blocks">
              {activeOrder.tokens.map((tok, i) => {
                const meta = SLOT_ROLE_META[tok.role];
                return (
                  <button
                    key={i}
                    type="button"
                    data-sfx="custom"
                    className="lj-order-slot"
                    style={{ '--slot-color': meta.color } as React.CSSProperties}
                    onClick={() => speakJp(tok.reading || tok.text)}
                  >
                    <span className="lj-order-role">{meta.label}</span>
                    <strong lang="ja">{tok.text}</strong>
                    <span className="lj-order-reading" lang="ja">{tok.reading}</span>
                    <p>{tok.note}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'particles' && (
        <div className="lj-stage lj-grammar-split">
          <div className="lj-card squircle-panel lj-particle-rail">
            <span className="lj-kicker">Pick a Particle ({PARTICLE_LESSONS.length})</span>
            <div className="lj-rail" style={{ maxHeight: 540, overflowY: 'auto', paddingRight: 4 }}>
              {PARTICLE_LESSONS.map((p, i) => (
                <button
                  key={p.particle}
                  type="button"
                  aria-pressed={particleIdx === i}
                  onClick={() => {
                    setParticleIdx(i);
                    playSound('uiClick');
                  }}
                >
                  <span lang="ja">{p.particle.split(' ')[0]}</span>
                  <span>
                    <strong lang="ja">{p.particle}</strong>
                    <small>{p.spoken}</small>
                  </span>
                  <strong>
                    {savedQuizzes[p.particle] || pickedQuiz[p.particle] === p.quiz.answer ? '✓' : '→'}
                  </strong>
                </button>
              ))}
            </div>
          </div>

          <div className="lj-card squircle-panel lj-grammar-card">
            <GlowingEffect targetId="living-grammar-particle" targetLabel="Grammar Studio · Particle" />
            <div className="lj-kicker-row">
              <h2 lang="ja">{activeParticle.particle}</h2>
              <span className="lj-pass-pill">{activeParticle.spoken}</span>
            </div>
            <p className="lj-grammar-sense"><strong>Sense:</strong> {activeParticle.coreSense}</p>
            <p className="lj-muted">{activeParticle.visualAnalogy}</p>

            {activeParticle.contrastTitle && activeParticle.contrastRight && activeParticle.contrastWrong && (
              <div className="lj-contrast-box">
                <span className="lj-native-label">{activeParticle.contrastTitle}</span>
                <div className="lj-contrast-grid">
                  <button
                    type="button"
                    data-sfx="custom"
                    className="lj-contrast-ok"
                    onClick={() => speakJp(activeParticle.contrastRight!.reading)}
                  >
                    <strong>✓ Natural</strong>
                    <span lang="ja">{activeParticle.contrastRight.jp}</span>
                    <small>{activeParticle.contrastRight.en}</small>
                  </button>
                  <div className="lj-contrast-bad">
                    <strong>× Watch Out</strong>
                    <span lang="ja">{activeParticle.contrastWrong.jp}</span>
                    <small>{activeParticle.contrastWrong.why}</small>
                  </div>
                </div>
              </div>
            )}

            <div className="lj-examples-list">
              {activeParticle.examples.map((ex, i) => (
                <div key={i} className="lj-example-row">
                  <div className="lj-example-main">
                    <div className="lj-example-jp" lang="ja">{ex.jp}</div>
                    <div className="lj-example-reading" lang="ja">{ex.reading}</div>
                    <div className="lj-example-en">{ex.en}</div>
                  </div>
                  <button
                    type="button"
                    data-sfx="custom"
                    className="lj-audio"
                    onClick={() => speakJp(ex.jp)}
                  >
                    <Volume2 size={16} /> <span>Hear</span>
                  </button>
                </div>
              ))}
            </div>

            <div className="lj-mini-quiz">
              <span className="lj-native-label">Quick Check</span>
              <p>{activeParticle.quiz.promptEn}</p>
              <div className="lj-quiz-sentence" lang="ja">
                {activeParticle.quiz.before}
                <span className={`lj-quiz-blank ${particleQuizPick === activeParticle.quiz.answer ? 'is-ok' : ''}`}>
                  {particleQuizPick || '＿'}
                </span>
                {activeParticle.quiz.after}
              </div>
              <div className="lj-inline">
                {activeParticle.quiz.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    data-sfx="custom"
                    aria-pressed={particleQuizPick === opt}
                    onClick={() => {
                      setPickedQuiz((prev) => ({ ...prev, [activeParticle.particle]: opt }));
                      const ok = opt === activeParticle.quiz.answer;
                      playSound(ok ? 'correct' : 'wrong');
                      if (ok) {
                        speakJp(`${activeParticle.quiz.before}${opt}${activeParticle.quiz.after}`);
                        if (update) {
                          update((prev) => {
                            const res = recordGrammarPractice(prev, {
                              kind: 'quiz',
                              id: activeParticle.particle,
                              trapTag: activeParticle.trapTag,
                            });
                            if (res.xpAwarded > 0 || res.cooledTrapLabel) {
                              setRewardBanner(
                                [
                                  res.xpAwarded > 0 ? `+${res.xpAwarded} XP logged` : null,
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
                        speakJp(opt);
                      }
                    }}
                  >
                    <span lang="ja">{opt}</span>
                  </button>
                ))}
              </div>
              {particleQuizPick && (
                <p className={particleQuizPick === activeParticle.quiz.answer ? 'lj-quiz-msg-ok' : 'lj-quiz-msg-miss'}>
                  {particleQuizPick === activeParticle.quiz.answer ? (
                    <>✓ Correct. {activeParticle.quiz.explain}</>
                  ) : (
                    <>× Not quite. Try another particle, checking whether it marks a topic, object, destination, or action stage.</>
                  )}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'blocks' && (
        <div className="lj-blocks-grid">
          {WORD_CLASS_BLOCKS.map((b) => (
            <div
              key={b.id}
              className="lj-card squircle-panel lj-block-card"
              style={{ '--slot-color': b.color } as React.CSSProperties}
            >
              <div className="lj-kicker-row">
                <h3>{b.name}</h3>
                <span className="lj-slot-badge" lang="ja">{b.jp}</span>
              </div>
              <p className="lj-muted">{b.rule}</p>
              <div className="lj-examples-list">
                {b.examples.map((ex, i) => (
                  <div key={i} className="lj-example-row">
                    <div className="lj-example-main">
                      <div className="lj-example-jp" lang="ja">{ex.jp}</div>
                      <div className="lj-example-reading" lang="ja">{ex.reading}</div>
                      <div className="lj-example-en">{ex.en}</div>
                    </div>
                    <button
                      type="button"
                      data-sfx="custom"
                      className="lj-audio"
                      onClick={() => speakJp(ex.reading.split('→')[0].trim() || ex.jp)}
                    >
                      <Volume2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'conjugation' && (
        <div className="lj-card squircle-panel lj-grammar-card" data-testid="grammar-conjugation-lab">
          <GlowingEffect targetId="living-grammar-conj" targetLabel="Grammar Studio · Conjugation Lab" />
          <div className="lj-grammar-rule-banner">
            <strong>Stem + Tail Engine:</strong> Japanese verbs and adjectives keep their core stem steady and swap only the tail to shift politeness, past tense, negation, requests, or “can”.
          </div>

          <div className="lj-inline" role="tablist" aria-label="Filter conjugation class" data-testid="grammar-conj-filters">
            {(
              [
                ['All', `All (${CONJUGATION_DRILLS.length})`],
                ['Irregular Verb', 'Irregular'],
                ['Godan Verb', 'Godan'],
                ['Ichidan Verb', 'Ichidan'],
                ['い-Adjective', 'い-Adj'],
                ['な-Adjective', 'な-Adj'],
              ] as const
            ).map(([cat, lbl]) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-pressed={conjCategory === cat}
                onClick={() => {
                  setConjCategory(cat);
                  const nextList =
                    cat === 'All'
                      ? CONJUGATION_DRILLS
                      : CONJUGATION_DRILLS.filter((c) => c.kind === cat);
                  if (nextList[0] && !nextList.some((c) => c.id === conjId)) {
                    setConjId(nextList[0].id);
                  }
                }}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="lj-inline" style={{ maxHeight: 152, overflowY: 'auto', paddingBottom: 4 }}>
            {filteredConjs.map((c) => (
              <button
                key={c.id}
                type="button"
                data-sfx="custom"
                aria-pressed={activeConj.id === c.id}
                onClick={() => {
                  setConjId(c.id);
                  speakJp(c.forms[conjForm].reading);
                }}
              >
                <span lang="ja">{c.base}</span> ({c.meaning})
              </button>
            ))}
          </div>

          <div className="lj-inline">
            {CONJ_FORM_LABELS.map((f) => (
              <button
                key={f.key}
                type="button"
                data-sfx="custom"
                aria-pressed={conjForm === f.key}
                onClick={() => {
                  setConjForm(f.key);
                  speakJp(activeConj.forms[f.key].reading);
                }}
              >
                {f.label} <small lang="ja" style={{ display: 'inline', marginTop: 0 }}>({f.jp})</small>
              </button>
            ))}
          </div>

          <div className="lj-conj-spotlight">
            <div className="lj-kicker-row">
              <span className="lj-pass-pill">{activeConj.kind}</span>
              <button
                type="button"
                data-sfx="custom"
                className="lj-audio"
                onClick={() => speakJp(activeConjForm.reading)}
              >
                <Volume2 size={16} /> <span>Hear form</span>
              </button>
            </div>
            <div className="lj-conj-morph" lang="ja">
              <span className="lj-conj-stem">{activeConjForm.stem}</span>
              <span className="lj-conj-plus">+</span>
              <span className="lj-conj-tail">{activeConjForm.tail}</span>
            </div>
            <div className="lj-example-reading" lang="ja" style={{ fontSize: 14 }}>
              {activeConjForm.reading} · <strong>{activeConjForm.en}</strong>
            </div>
            <p className="lj-muted" style={{ margin: 0 }}>{activeConjForm.tip}</p>
          </div>
        </div>
      )}

      {tab === 'sandbox' && (
        <div className="lj-card squircle-panel lj-grammar-card" data-testid="grammar-sandbox">
          <GlowingEffect targetId="living-grammar-sandbox" targetLabel="Grammar Studio · Sandbox" />
          <div className="lj-inline">
            {SANDBOX_PUZZLES.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={puzzleIdx === i}
                onClick={() => resetPuzzle(i)}
              >
                {savedPuzzles[p.id] ? '✓ ' : ''}Puzzle {i + 1}
              </button>
            ))}
          </div>

          <h2>{activePuzzle.en}</h2>
          <div className="lj-inline" style={{ margin: '2px 0 8px' }}>
            <button
              type="button"
              className="lj-mini-btn"
              onClick={() => setShowSandboxHint((v) => !v)}
            >
              {showSandboxHint ? 'Hide slot hint' : 'Show slot hint'}
            </button>
            {showSandboxHint && <span className="lj-muted">{activePuzzle.goalHint}</span>}
          </div>

          <div className="lj-line" lang="ja">
            {placed.length === 0 ? (
              <span>Click blocks below in Japanese order. Ui speaks each block!</span>
            ) : (
              placed.map((text, idx) => {
                const tile = activePuzzle.tiles.find((t) => t.text === text);
                const role = tile ? SLOT_ROLE_META[tile.role] : SLOT_ROLE_META.verb;
                return (
                  <button
                    key={`${text}_${idx}`}
                    type="button"
                    style={{ borderColor: role.color }}
                    onClick={() => {
                      setPuzzleStatus('idle');
                      setPlaced((prev) => prev.filter((_, i) => i !== idx));
                    }}
                  >
                    {text}
                  </button>
                );
              })
            )}
          </div>

          <div className="lj-inline lj-bank" lang="ja">
            {activePuzzle.tiles.map((tile) => {
              const used = placed.includes(tile.text);
              const role = SLOT_ROLE_META[tile.role];
              return (
                <button
                  key={tile.text}
                  type="button"
                  data-sfx="custom"
                  disabled={used}
                  className="lj-sandbox-tile"
                  style={{ '--slot-color': role.color } as React.CSSProperties}
                  onClick={() => {
                    speakJp(tile.reading || tile.text);
                    setPuzzleStatus('idle');
                    setPlaced((prev) => [...prev, tile.text]);
                  }}
                >
                  <span className="lj-sandbox-role">{role.label}</span>
                  <ruby>
                    {tile.text}
                    <rt>{tile.text !== tile.reading ? tile.reading : ''}</rt>
                  </ruby>
                  <small>{tile.sense}</small>
                </button>
              );
            })}
          </div>

          <div className="lj-inline lj-actions">
            <button
              type="button"
              className="lj-primary"
              disabled={placed.length === 0}
              onClick={checkPuzzle}
            >
              Check &amp; Speak <ArrowRight size={15} />
            </button>
            <button type="button" onClick={() => resetPuzzle(puzzleIdx)}>
              <RotateCcw size={14} /> Reset
            </button>
          </div>

          {puzzleStatus !== 'idle' && (
            <div className={puzzleStatus === 'pass' ? 'lj-result' : 'lj-drill-error'} role="status">
              <strong>
                {puzzleStatus === 'pass' ? (
                  <>
                    <Check size={14} style={{ display: 'inline', marginRight: 5 }} />
                    Exact Japanese order!
                  </>
                ) : (
                  'Order needs one quick swap. Remember the verb or ending always closes the sentence.'
                )}
              </strong>
              {puzzleStatus === 'pass' ? (
                <p>{activePuzzle.explanation}</p>
              ) : (
                <p>Hint: {activePuzzle.goalHint}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
