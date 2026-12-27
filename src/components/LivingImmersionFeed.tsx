import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Feather,
  Languages,
  MessageCircle,
  Newspaper,
  Search,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import {
  IMMERSION_CHANNEL_META,
  IMMERSION_SNIPPETS,
  type ImmersionChannel,
  type ImmersionSnippet,
} from '../data/livingImmersionData';
import {
  harvestWordIntoFieldArchive,
  normalizeFieldArchiveId,
} from '../engine/fieldArchiveEngine';
import {
  getCalibratedImmersionFeed,
  tokenizeImmersionLine,
  type ImmersionCalibration,
  type ImmersionSortMode,
} from '../engine/livingImmersion';
import { focusKanji, recordImmersion } from '../engine/livingJapanese';
import { toggleSavedAiriNote } from '../engine/storage';
import { indexChars, type Word } from '../engine/livingIndex';
import { playSound } from '../engine/soundEngine';
import { Audio, Coach, sanitizeLivingCopy, speakLivingOutcome, type LivingProps } from './LivingCompanion';
import { FocusRow } from './LivingIndex';
import GlowingEffect from './ui/GlowingEffect';
import { PitchAccentBadge } from './ui/PitchAccentBadge';

const CHANNELS: Array<{ id: ImmersionChannel | 'all'; label: string; jp: string }> = [
  { id: 'all', label: 'All Feed', jp: 'すべて' },
  { id: 'x', label: 'X Posts', jp: 'ポスト' },
  { id: 'line', label: 'LINE Chats', jp: 'トーク' },
  { id: 'news', label: 'JP News', jp: '速報' },
  { id: 'anime', label: 'Anime & Games', jp: '物語' },
];

function ChannelIcon({ channel }: { channel: ImmersionChannel }) {
  if (channel === 'x') return <Sparkles size={14} />;
  if (channel === 'line') return <MessageCircle size={14} />;
  if (channel === 'news') return <Newspaper size={14} />;
  return <Tv size={14} />;
}

type InspectState = {
  surface: string;
  word?: Word;
  chars: string[];
};

export function LivingImmersionFeed({
  save,
  update,
  openCodex,
  initialSnippetId,
}: LivingProps & { openCodex: (ch: string) => void; initialSnippetId?: string }) {
  const [channel, setChannel] = useState<ImmersionChannel | 'all'>('all');
  const [sort, setSort] = useState<ImmersionSortMode>('i_plus_one');
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string>(() => initialSnippetId ?? '');
  const [showReading, setShowReading] = useState(false);
  const [showEnglish, setShowEnglish] = useState(false);
  const [inspected, setInspected] = useState<InspectState | null>(null);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(Date.now);
  // Freeze feed order whenever user answers a question so the active card never jumps from #1 to #18 mid-read!
  const [frozenOrder, setFrozenOrder] = useState<string[] | null>(null);

  const rawFeed = useMemo(
    () => getCalibratedImmersionFeed(save, { channel, sort, query }),
    [save, channel, sort, query]
  );
  useEffect(() => {
    setFrozenOrder(null);
  }, [channel, sort, query]);
  const feed = useMemo(() => {
    if (!frozenOrder) return rawFeed;
    const byId = new Map(rawFeed.map((item) => [item.snippet.id, item]));
    const ordered = frozenOrder.map((id) => byId.get(id)).filter((x): x is ImmersionCalibration => Boolean(x));
    for (const item of rawFeed) {
      if (!frozenOrder.includes(item.snippet.id)) ordered.push(item);
    }
    return ordered;
  }, [rawFeed, frozenOrder]);

  const stats = useMemo(() => {
    const all = getCalibratedImmersionFeed(save, { channel: 'all', sort: 'i_plus_one' });
    const sweet = all.filter((c) => c.fitBand === 'sweet_spot').length;
    const read = all.filter((c) => c.completed).length;
    return { total: IMMERSION_SNIPPETS.length, sweet, read };
  }, [save]);

  const activeItem: ImmersionCalibration | undefined =
    feed.find((c) => c.snippet.id === activeId) ?? feed[0];

  const activeSnippetId = activeItem?.snippet.id ?? '';
  useEffect(() => {
    setShowReading(false);
    setShowEnglish(false);
    setInspected(null);
    setPickedOption(null);
    setStartedAt(Date.now());
  }, [activeSnippetId]);

  const selectSnippet = (snippet: ImmersionSnippet) => {
    setActiveId(snippet.id);
  };

  const focus = save.living?.focus ?? [];

  const handleSelectOption = (origIdx: number) => {
    if (!activeItem || pickedOption !== null) return;
    // Pin both the active snippet AND the current feed order so re-sorting never jumps mid-read!
    setActiveId(activeItem.snippet.id);
    if (!frozenOrder) setFrozenOrder(feed.map((f) => f.snippet.id));
    const correct = origIdx === activeItem.snippet.question.correctIndex;
    setPickedOption(origIdx);
    const now = Date.now();
    const id = (save.living?.serial ?? 0) + 1;
    update((prev) =>
      recordImmersion(prev, activeItem.snippet.id, {
        id,
        now,
        correct,
        usedTranslation: showEnglish,
        usedFurigana: showReading,
        elapsedMs: now - startedAt,
      })
    );
    if (correct) {
      playSound(!showEnglish && !showReading ? 'perfect' : 'correct');
      speakLivingOutcome('match', id);
    } else {
      playSound('wrong');
      speakLivingOutcome('miss', id);
    }
  };

  const toggleCharsInFocus = (chars: string[]) => {
    const allSelected = chars.every((c) => focus.includes(c));
    update((prev) =>
      focusKanji(
        prev,
        allSelected ? focus.filter((c) => !chars.includes(c)) : [...focus, ...chars]
      )
    );
  };

  const newTargetSet = useMemo(
    () => new Set(activeItem?.newTargetKanji ?? []),
    [activeItem]
  );

  const fullAudioText = useMemo(
    () => (activeItem ? activeItem.snippet.lines.map((l) => l.jp).join(' ') : ''),
    [activeItem]
  );

  // Deterministically shuffle comprehension options per snippet (fixes 29/29 always-index-0 bias!)
  const shuffledOptions = useMemo(() => {
    if (!activeItem) return [];
    const opts = activeItem.snippet.question.options.map((text, origIndex) => ({ text, origIndex }));
    const seed = Array.from(activeItem.snippet.id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    for (let i = opts.length - 1; i > 0; i--) {
      const j = (seed * 31 + i * 17) % (i + 1);
      [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    // Guarantee the right answer isn't stuck at slot 0 for every snippet
    if (opts[0].origIndex === activeItem.snippet.question.correctIndex && seed % 3 !== 0) {
      const swap = (seed % 2) + 1;
      [opts[0], opts[swap]] = [opts[swap], opts[0]];
    }
    return opts;
  }, [activeItem]);

  // Preserve katakana loanwords inside `Show reading` instead of converting ラーメン -> らーめん
  const preserveKatakanaReading = (jp: string, reading: string): string => {
    const katakanaWords = jp.match(/[\u30a0-\u30ffー]{2,}/g) ?? [];
    if (katakanaWords.length === 0) return reading;
    const toHira = (s: string) =>
      s.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    let out = reading;
    for (const kw of [...new Set(katakanaWords)].sort((a, b) => b.length - a.length)) {
      out = out.replaceAll(toHira(kw), kw);
    }
    return out;
  };

  const activeCorrect =
    activeItem && pickedOption !== null
      ? pickedOption === activeItem.snippet.question.correctIndex
      : null;

  return (
    <div className="lj-immersion" data-testid="living-immersion-feed">
      {/* Compact Header + i+1 Calibration Bar */}
      <div className="lj-heading">
        <div>
          <span className="lj-kicker">Real-World Immersion · i+1 リーディング</span>
          <h1>Immersion Feed</h1>
          <span className="lj-muted">
            {stats.read}/{stats.total} read · {stats.sweet} in your i+1 sweet spot · Calibrated to your live kanji progress
          </span>
        </div>
        <div className="lj-inline">
          <select
            aria-label="Sort immersion feed"
            value={sort}
            onChange={(e) => setSort(e.target.value as ImmersionSortMode)}
          >
            <option value="i_plus_one">Best i+1 Match</option>
            <option value="unread">Unread First</option>
            <option value="tier">Foundation → Native</option>
          </select>
        </div>
      </div>

      {/* Channel Pills + Search */}
      <div className="lj-imm-controls">
        <div className="lj-inline" role="tablist" aria-label="Immersion channels">
          {CHANNELS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={channel === c.id}
              aria-pressed={channel === c.id}
              data-testid={`immersion-channel-${c.id}`}
              onClick={() => {
                setChannel(c.id);
                setInspected(null);
                setPickedOption(null);
              }}
            >
              <span>{c.label}</span>
              <span className="lj-imm-jp-pill" lang="ja">
                {c.jp}
              </span>
            </button>
          ))}
        </div>
        <label className="lj-search lj-imm-search">
          <Search size={16} />
          <input
            aria-label="Search immersion snippets"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topic, kanji, or 推し活..."
          />
        </label>
      </div>

      {!activeItem ? (
        <div className="lj-card squircle-panel">
          <p className="lj-muted">No snippets match that filter. Clear the search or pick All Feed.</p>
        </div>
      ) : (
        <div className="lj-imm-grid">
          {/* Left Rail: Calibrated Feed List */}
          <div className="lj-card squircle-panel lj-imm-rail-card">
            <GlowingEffect targetId="living-immersion-rail" targetLabel="Immersion · Feed List" />
            <div className="lj-heading">
              <span className="lj-kicker">Curated Feed ({feed.length})</span>
              <span className="lj-muted">Sorted by {sort === 'i_plus_one' ? 'your i+1 fit' : sort}</span>
            </div>
            <div className="lj-imm-list">
              {feed.map((item) => {
                const meta = IMMERSION_CHANNEL_META[item.snippet.channel];
                const isSelected = item.snippet.id === activeItem.snippet.id;
                return (
                  <button
                    key={item.snippet.id}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`immersion-item-${item.snippet.id}`}
                    className="lj-imm-list-btn"
                    onClick={() => selectSnippet(item.snippet)}
                  >
                    <div className="lj-imm-list-top">
                      <span
                        className="lj-imm-chan-dot"
                        style={{ color: meta.accentHex }}
                      >
                        <ChannelIcon channel={item.snippet.channel} />
                        <span>{item.snippet.metaTag}</span>
                      </span>
                      <span className="lj-imm-fit" data-fit={item.fitBand}>
                        {item.completed && <Check size={12} />}
                        {item.knownPct}% known
                      </span>
                    </div>
                    <strong className="lj-imm-list-title">{item.snippet.title}</strong>
                    <span className="lj-imm-list-preview" lang="ja">
                      {item.snippet.lines[0]?.jp}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Stage: Authentic Channel Reader + Micro-Gloss Inspector + Comprehension */}
          <div className="lj-imm-stage">
            <article
              key={activeItem.snippet.id}
              className="lj-card squircle-panel lj-imm-reader"
              data-channel={activeItem.snippet.channel}
              data-testid="living-immersion-reader"
            >
              <GlowingEffect targetId="living-immersion-reader" targetLabel="Immersion · Active Reader" />
              <span
                aria-hidden="true"
                className="lj-hairline"
                style={{
                  background: `linear-gradient(90deg, transparent, ${IMMERSION_CHANNEL_META[activeItem.snippet.channel].accentHex}, #38bdf8, transparent)`,
                }}
              />

              {/* Authentic Channel Header */}
              <div className="lj-imm-reader-head">
                <div className="lj-imm-author">
                  <span
                    className="lj-imm-avatar"
                    style={{
                      borderColor: `${IMMERSION_CHANNEL_META[activeItem.snippet.channel].accentHex}66`,
                      color: IMMERSION_CHANNEL_META[activeItem.snippet.channel].accentHex,
                    }}
                    lang="ja"
                  >
                    {sanitizeLivingCopy(activeItem.snippet.author).slice(0, 1)}
                  </span>
                  <div>
                    <div className="lj-imm-author-row">
                      <strong lang="ja">{sanitizeLivingCopy(activeItem.snippet.author)}</strong>
                      {activeItem.snippet.handle && (
                        <span className="lj-muted">{activeItem.snippet.handle.replace(/hinata/i, 'cafe_jp')}</span>
                      )}
                      <span className="lj-imm-tag">{activeItem.snippet.metaTag}</span>
                    </div>
                    <div className="lj-muted lj-imm-sub">
                      {activeItem.snippet.tier} · {activeItem.snippet.register} · {activeItem.snippet.timestamp}
                    </div>
                  </div>
                </div>
                <div className="lj-imm-fit-badge" data-fit={activeItem.fitBand} data-testid="immersion-fit-badge">
                  <span>{activeItem.fitLabel}</span>
                  <span>({activeItem.knownKanji.length}/{activeItem.allKanji.length} kanji)</span>
                </div>
              </div>

              {/* Channel Body: LINE bubbles OR X/News/Anime paragraphs with clickable modern word chips */}
              <div className={`lj-imm-body ${activeItem.snippet.channel === 'line' ? 'lj-imm-line-thread' : ''}`}>
                {activeItem.snippet.lines.map((line, li) => {
                  const tokens = tokenizeImmersionLine(
                    line.jp,
                    activeItem.snippet.highlights,
                    newTargetSet
                  );
                  const content = (
                    <>
                      {line.speaker && activeItem.snippet.channel !== 'line' && (
                        <span className="lj-imm-speaker" lang="ja">
                          {sanitizeLivingCopy(line.speaker)}
                        </span>
                      )}
                      <p className="lj-imm-jp-line" lang="ja">
                        {tokens.map((tok, ti) =>
                          tok.isHighlight ? (
                            <button
                              key={ti}
                              type="button"
                              data-sfx="custom"
                              data-testid={`immersion-word-${tok.text}`}
                              data-new={tok.hasNewKanji ? 'true' : 'false'}
                              data-active={inspected?.surface === tok.text ? 'true' : 'false'}
                              className="lj-imm-word-chip"
                              title={`Inspect 「${tok.text}」`}
                              onClick={() => {
                                playSound('choiceSelect');
                                setInspected({
                                  surface: tok.text,
                                  word: tok.word,
                                  chars: indexChars(tok.text),
                                });
                              }}
                            >
                              {tok.text}
                            </button>
                          ) : (
                            <span key={ti}>{tok.text}</span>
                          )
                        )}
                      </p>
                      {showReading && (
                        <p className="lj-imm-reading" lang="ja">
                          {preserveKatakanaReading(line.jp, line.reading)}
                        </p>
                      )}
                      {showEnglish && <p className="lj-imm-en">{line.en}</p>}
                    </>
                  );

                  if (activeItem.snippet.channel === 'line') {
                    return (
                      <div
                        key={li}
                        className="lj-imm-bubble"
                        data-side={line.side ?? 'left'}
                      >
                        {line.speaker && (
                          <div className="lj-imm-bubble-meta">
                            <span lang="ja">{line.speaker}</span>
                            {line.time && <span>{line.time}</span>}
                          </div>
                        )}
                        {content}
                      </div>
                    );
                  }
                  return (
                    <div key={li} className="lj-imm-block">
                      {content}
                    </div>
                  );
                })}

                {activeItem.snippet.hashtags && activeItem.snippet.hashtags.length > 0 && (
                  <div className="lj-imm-hashtags" lang="ja">
                    {activeItem.snippet.hashtags.map((h) => (
                      <span key={h}>{h}</span>
                    ))}
                  </div>
                )}
              </div>

              {/* Playback & Scaffold Controls */}
              <div className="lj-inline lj-imm-toolbar">
                <Audio text={fullAudioText} label="Play Japanese" onPlay={() => {}} />
                <button
                  type="button"
                  aria-pressed={showReading}
                  data-testid="immersion-toggle-reading"
                  onClick={() => setShowReading((v) => !v)}
                >
                  {showReading ? <EyeOff size={15} /> : <Eye size={15} />}
                  {showReading ? 'Hide reading' : 'Show reading'}
                </button>
                <button
                  type="button"
                  aria-pressed={showEnglish}
                  data-testid="immersion-toggle-english"
                  onClick={() => setShowEnglish((v) => !v)}
                >
                  <Languages size={15} />
                  {showEnglish ? 'Hide English' : 'English (assisted)'}
                </button>
              </div>

              {/* Inline Micro-Gloss Word Inspector (opens when any highlighted word is tapped!) */}
              {inspected && (
                <div className="lj-imm-inspector" data-testid="immersion-word-inspector">
                  <div className="lj-imm-inspector-head">
                    <div>
                      <strong lang="ja">{inspected.surface}</strong>
                      {inspected.word && (
                        <>
                          <span className="lj-imm-inspector-kana" lang="ja">
                            {inspected.word.reading}
                          </span>
                          <span className="lj-muted">
                            {inspected.word.usage
                              ? `${inspected.word.usage.part} · ${inspected.word.usage.register}`
                              : inspected.word.domain}
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label="Close word inspector"
                      onClick={() => setInspected(null)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <p className="lj-imm-inspector-meaning">
                    {inspected.word
                      ? inspected.word.meaning
                      : inspected.chars
                          .map((c) => `${c}: ${KANJI_BY_CHAR[c]?.meaning ?? ''}`)
                          .join(' · ')}
                  </p>
                  <div style={{ marginBottom: 8 }}>
                    <PitchAccentBadge
                      word={inspected.surface}
                      reading={inspected.word?.reading ?? inspected.surface}
                      compact
                    />
                  </div>
                  {inspected.word?.usage?.frame && (
                    <p className="lj-frame" lang="ja">
                      {inspected.word.usage.frame}
                    </p>
                  )}
                  <div className="lj-inline">
                    <Audio
                      text={inspected.word?.reading ?? inspected.surface}
                      label={`Hear ${inspected.surface}`}
                      onPlay={() => {}}
                    />
                    {(() => {
                      const entryId = normalizeFieldArchiveId(inspected.surface);
                      const inArchive = Boolean(
                        save.fieldArchive?.entries.some((e) => e.id === entryId)
                      );
                      const contextLine =
                        activeItem.snippet.lines.find((l) => l.jp.includes(inspected.surface)) ??
                        activeItem.snippet.lines[0];
                      return (
                        <button
                          type="button"
                          data-testid="immersion-harvest-word-btn"
                          className={inArchive ? 'is-harvested' : ''}
                          disabled={inArchive}
                          onClick={() => {
                            playSound('kanjiAcquainted');
                            update((prev) =>
                              harvestWordIntoFieldArchive(prev, {
                                surface: inspected.surface,
                                reading: inspected.word?.reading,
                                meaning: inspected.word?.meaning,
                                sourceSentence: contextLine?.jp,
                                sourceSentenceEn: contextLine?.en,
                                channel: activeItem.snippet.channel,
                              })
                            );
                          }}
                        >
                          <Feather size={14} />
                          {inArchive ? 'In Field Archive ✓' : '+ Collect to Field Archive'}
                        </button>
                      );
                    })()}
                    {inspected.chars.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleCharsInFocus(inspected.chars)}
                      >
                        <Bookmark size={14} />
                        {inspected.chars.every((c) => focus.includes(c))
                          ? 'In Recall Set'
                          : `Add ${inspected.chars.join('')} to Recall Set`}
                      </button>
                    )}
                    {inspected.chars[0] && (
                      <>
                        <button
                          type="button"
                          onClick={() => openCodex(inspected.chars[0])}
                        >
                          Open Codex ({inspected.chars[0]})
                        </button>
                        {(() => {
                          const targetChar = inspected.chars[0];
                          const noteText = `${inspected.surface}${inspected.word?.reading && inspected.word.reading !== inspected.surface ? ` (${inspected.word.reading})` : ''}: ${inspected.word?.meaning ?? KANJI_BY_CHAR[targetChar]?.meaning ?? activeItem.snippet.title}. Heard in ${activeItem.snippet.title} (${activeItem.snippet.channel}).`;
                          const isSaved = (save.savedAiriNotes ?? []).some(
                            (n) => n.char === targetChar && n.text.trim() === noteText.trim()
                          );
                          return (
                            <button
                              type="button"
                              data-testid="immersion-bookmark-note-btn"
                              onClick={() =>
                                update((prev) =>
                                  toggleSavedAiriNote(prev, {
                                    char: targetChar,
                                    meaning: KANJI_BY_CHAR[targetChar]?.meaning ?? activeItem.snippet.title,
                                    kind: 'living_note',
                                    jpLead: `「${inspected.surface}」`,
                                    text: noteText,
                                    sourceLabel: `i+1 ${activeItem.snippet.channel} · ${activeItem.snippet.title}`,
                                  })
                                )
                              }
                            >
                              <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
                              {isSaved ? 'Saved to Codex' : 'Save Note'}
                            </button>
                          );
                        })()}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* 1-Question Real-World Comprehension Check */}
              <div className="lj-imm-quiz">
                <div className="lj-kicker">
                  Comprehension Check {activeItem.completed ? '· Logged' : '· +8 XP unaided / +4 XP assisted'}
                </div>
                <h3>{sanitizeLivingCopy(activeItem.snippet.question.prompt)}</h3>
                <div className="lj-imm-options">
                  {shuffledOptions.map(({ text: opt, origIndex: oi }, displayIdx) => {
                    const isPicked = pickedOption === oi;
                    const isRight = oi === activeItem.snippet.question.correctIndex;
                    const stateAttr =
                      pickedOption === null
                        ? undefined
                        : isRight
                          ? 'correct'
                          : isPicked
                            ? 'wrong'
                            : 'dim';
                    return (
                      <button
                        key={oi}
                        type="button"
                        data-testid={`immersion-opt-${displayIdx}`}
                        data-state={stateAttr}
                        disabled={pickedOption !== null}
                        onClick={() => handleSelectOption(oi)}
                      >
                        {pickedOption !== null && isRight && <CheckCircle2 size={16} />}
                        <span>{sanitizeLivingCopy(opt)}</span>
                      </button>
                    );
                  })}
                </div>
                {pickedOption !== null && (
                  <div className="lj-result" role="status" data-testid="immersion-quiz-result">
                    <strong>
                      {activeCorrect
                        ? showEnglish || showReading
                          ? 'Understood · Assisted'
                          : 'Understood · Unaided'
                        : 'Check the Japanese line again'}
                    </strong>
                    <p>{sanitizeLivingCopy(activeItem.snippet.question.explanation)}</p>
                    {!activeCorrect && (
                      <button type="button" onClick={() => setPickedOption(null)}>
                        Try again
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Target "+1" Kanji Collect Strip */}
              {activeItem.newTargetKanji.length > 0 && (
                <div className="lj-collect">
                  <small>
                    New +1 kanji in this snippet; tap any character to add to your recall set:
                  </small>
                  <FocusRow {...{ save, update }} chars={activeItem.newTargetKanji.slice(0, 12)} />
                </div>
              )}
            </article>

            {/* AI.RI Deadpan Immersion Coach */}
            <Coach
              {...{ save, update }}
              badge={`i+1 · ${activeItem.knownPct}% known`}
              state={
                activeCorrect === true
                  ? 'match'
                  : activeCorrect === false
                    ? 'correct'
                    : inspected
                      ? 'study'
                      : 'guide'
              }
              seed={activeItem.snippet.id.length}
            >
              {activeCorrect === true
                ? 'Clean read. Real Japanese is faster when you parse whole chunks instead of translating word by word.'
                : activeCorrect === false
                  ? 'Re-read the highlighted words before looking at English. Tap any cyan chip to hear it and inspect its exact sense.'
                  : activeItem.fitBand === 'sweet_spot'
                    ? `This sits right in your i+1 zone: ${activeItem.knownPct}% familiar with ${activeItem.newTargetKanji.length} fresh kanji to absorb in context. Tap any cyan word chip for an instant gloss.`
                    : activeItem.fitBand === 'comfort'
                      ? 'Every kanji here is already in your memory. Try reading at full speed without toggling English.'
                      : `Stretch material (${activeItem.newTargetKanji.length} new kanji). Tap unfamiliar cyan chips to add them to your recall set as you read.`}
            </Coach>
          </div>
        </div>
      )}
    </div>
  );
}
