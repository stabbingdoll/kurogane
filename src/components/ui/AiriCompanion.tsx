import { ReactNode, useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  EyeOff,
  History,
  Layers,
  Lock,
  MessageCircle,
  Shirt,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AIRI_ARCHETYPE_LABELS,
  AIRI_MAX_COACHING_STEPS,
  AIRI_MOOD_META,
  AIRI_MOOD_ORDER,
  AIRI_OUTFITS,
  AIRI_OUTFIT_ORDER,
  AiriCoachingStepNumber,
  AiriSpeechPacket,
  getAiriSpriteUrl,
} from '../../engine/airiFormula';
import {
  AIRI_CHIBI_TAP_LINES,
  AIRI_OUTFIT_VOICE_LINES,
  pickFreshAiriVoiceLine,
} from '../../engine/airiLivingVoices';
import {
  AIRI_AUTO_VOICE_CHANGE_EVENT,
  AIRI_MOOD_VOICE_MAP,
  type AiriVoiceEmotion,
  getAiriMoodVoiceEmotion,
  getAiriMoodVoiSonaPresetId,
  loadAiriAutoVoiceEnabled,
  pickAiriPoseVoiceLine,
  sanitizeJpLeadForSpeech,
  saveAiriAutoVoiceEnabled,
} from '../../engine/airiVoiceDirector';
import {
  AIRI_SHOP_ACTIONS,
  type AiriShopActionId,
  LUMEN_CURRENCY_NAME,
  LUMEN_CURRENCY_SYMBOL,
  type MeaningPosTag,
  POS_TAG_META,
} from '../../engine/airi/airiTacticalEconomy';
import {
  type AiriEngineMeta,
  type AiriResponseMode,
  type AiriThinkingState,
  formatAiriModelLabel,
} from '../../engine/airi/airiModelMeta';
import { useColorMode } from '../../engine/colorMode';
import { playSound } from '../../engine/soundEngine';
import { AiriMoodId, AiriOutfitId, SavedAiriNote } from '../../types/kanji';
import {
  getJapaneseSpeechLiveState,
  type JapaneseSpeechLiveState,
  speakAiriVoice,
  stopJapaneseSpeech,
  subscribeJapaneseSpeechState,
} from '../../utils/japaneseSpeech';
import GlowingEffect from './GlowingEffect';
import { FlameHoverOverlay } from './FlameButton';
import { LumenCounter, LumenIcon } from './LumenIcon';
import { getLumenHintSealTier } from '../../engine/lumenAlchemySeal';

/**
 * Highlights inline Japanese kanji/kana runs cleanly (e.g. 「内」, 「金属」, うわさ)
 * AND makes every Japanese kanji/word chip interactive — tap any kanji or word AI.RI mentions
 * to hear her pronounce it aloud in her active voicebank!
 */
export function renderWithBoostedKanji(text: string): ReactNode {
  // Match `「JP」(hiragana)` as a single atomic unit so parenthetical readings stay cleanly attached inside one speaker chip!
  const parts = text.split(
    /(「[^」]+」\s*\([\u3040-\u30ffー・]+\)|「[^」]+」|[\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf]+)/g
  );
  return parts.map((part, i) => {
    if (!part) return null;
    const isJp = /[\u3040-\u30ff\u4e00-\u9faf\u3400-\u4dbf]/.test(part);
    if (!isJp) return part;

    const comboMatch = part.match(/^「([^」]+)」\s*\(([\u3040-\u30ffー・]+)\)$/);
    const isBracketed = Boolean(comboMatch) || (part.startsWith('「') && part.endsWith('」'));
    const inner = comboMatch ? comboMatch[1] : isBracketed ? part.slice(1, -1) : part;
    const inlineReading = comboMatch ? comboMatch[2] : undefined;

    // Keep masked cloze slots like 「あん + [ ? ]」 or partial onset hints like 「し…」 styled
    // cleanly WITHOUT a speaker icon so learners don't click incomplete fragments for audio!
    const isIncompleteFragment =
      inner.includes('[ ? ]') || inner.includes('?') || inner.includes('…');
    if (isIncompleteFragment) {
      return (
        <span
          key={i}
          lang="ja"
          className="kurogane-inline-jp inline-flex items-center font-[var(--font-jp)] font-semibold text-white align-baseline leading-tight mx-[1px] px-1.5 py-[1px] rounded-[5px] bg-white/[0.06] border border-white/[0.10]"
        >
          {inner}
        </span>
      );
    }

    // Do NOT turn grammar-label prefixes (`な-adjective`, `い-adjective`, `する-verb`)
    // or bare single kana inside English pronunciation notes (`(read お)`) into audio chips!
    const prevSeg = parts[i - 1] ?? '';
    const nextRawSeg = parts[i + 1] ?? '';
    const isHyphenGrammarTerm = !isBracketed && /^-(?:adj|adjective|verb|noun|form)/i.test(nextRawSeg);
    const isBareInlineGlossKana =
      !isBracketed &&
      /^[\u3040-\u309f]$/.test(inner) &&
      /\b(?:read|pronounced|sounds like)\s*$/i.test(prevSeg);
    if (isHyphenGrammarTerm || isBareInlineGlossKana) {
      return <span key={i}>{part}</span>;
    }

    // Peek ahead for an immediate parenthetical reading like 「案内」 (あんない, ...)
    // so tapping the kanji word speaks its exact verified reading!
    let speakTarget = inlineReading ? inlineReading.split('・')[0] || inner : inner;
    const nextSeg = parts[i + 1] ?? '';
    const nextNextSeg = parts[i + 2] ?? '';
    if (
      !inlineReading &&
      isBracketed &&
      /^\s*\(\s*$/.test(nextSeg) &&
      /^[\u3040-\u30ffー・]+$/.test(nextNextSeg.trim())
    ) {
      speakTarget = nextNextSeg.trim().split('・')[0] || inner;
    }

    return (
      <button
        key={i}
        type="button"
        data-testid="airi-speak-jp-chip"
        data-speak-text={speakTarget}
        data-sfx="custom"
        lang="ja"
        title={`Click to hear AI.RI pronounce 「${inner}」${inlineReading ? ` (${inlineReading})` : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          speakAiriVoice(speakTarget, {
            emotion: 'normal',
            voisonaPresetId: 'dictionary_crisp',
            speechKind: 'isolated_vocab',
            fallbackText: inlineReading ? inlineReading.split('・')[0] : undefined,
            force: true,
          });
        }}
        className={`kurogane-inline-jp group inline-flex items-center gap-1 font-[var(--font-jp)] font-semibold text-white align-baseline leading-tight transition-colors cursor-pointer ${
          isBracketed
            ? 'mx-[1px] px-1.5 py-[1px] rounded-[5px] bg-white/[0.08] hover:bg-[#38bdf8]/22 border border-white/[0.12] hover:border-[#38bdf8]/55 hover:text-[#e0f2fe]'
            : 'mx-[1px] px-1 py-[0.5px] rounded-[4px] bg-white/[0.04] hover:bg-[#38bdf8]/18 hover:text-[#bae6fd]'
        }`}
      >
        <span>{inner}</span>
        {inlineReading && inlineReading !== inner && (
          <span className="text-[10px] font-normal text-[#7dd3fc]">{inlineReading}</span>
        )}
        <Volume2
          className={`w-2.5 h-2.5 text-[#7dd3fc] shrink-0 transition-opacity ${
            isBracketed ? 'opacity-65 group-hover:opacity-100' : 'opacity-40 group-hover:opacity-100'
          }`}
        />
      </button>
    );
  });
}

/**
 * Automatically detects bullet points (`- `, `• `), numbered step lists (`1) `, `1. `),
 * and labeled insight sections (`Roleplay:`, `Where you hear this:`, `AI.RI's note:`)
 * inside AI.RI's dialogue and upgrades them into clean, scannable structured UI blocks
 * instead of cramming everything into one flat paragraph!
 */
export function renderStructuredAiriBody(text: string, isLight: boolean): ReactNode {
  const raw = text.trim();
  if (!raw) return null;

  // Split inline numbered sequences like `1) ... 2) ... 3) ...` cleanly into separate step rows
  const normalized = raw.replace(/\s+(?=(?:\d{1,2}\)|\d{1,2}\.\s))/g, '\n');
  const lines = normalized
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const hasListStructure =
    lines.length > 1 ||
    lines.some(
      (l) =>
        /^(\d{1,2}[.)]|[-•*])\s+/.test(l) ||
        /^(Roleplay|Where you'll hear this|Commonly heard|Real Japan|Scenario|Step \d+|Ai\.ri's note|Ai\.ri's take|Kurogane sync|Trap watch|Key words|Goal):/i.test(
          l
        )
    );

  if (!hasListStructure) {
    return (
      <p
        data-testid="airi-en-body"
        className={`text-xs sm:text-[13px] leading-[1.65] break-words ${
          isLight ? 'text-slate-800' : 'text-[#dce3f0]'
        }`}
      >
        {renderWithBoostedKanji(raw)}
      </p>
    );
  }

  return (
    <div data-testid="airi-en-body" className="space-y-1.5">
      {lines.map((line, idx) => {
        const stepMatch = line.match(/^(\d{1,2})[.)]\s+(.*)$/);
        if (stepMatch) {
          const num = stepMatch[1].padStart(2, '0');
          return (
            <div
              key={idx}
              data-testid="airi-structured-step"
              className={`flex items-start gap-2 rounded-[9px] border px-2.5 py-1.5 text-xs leading-[1.55] ${
                isLight
                  ? 'bg-sky-50/75 border-sky-200/80 text-slate-800'
                  : 'bg-white/[0.03] border-white/[0.08] text-[#dce3f0]'
              }`}
            >
              <span
                className={`mt-0.5 inline-flex items-center justify-center min-w-[20px] h-[18px] px-1 rounded-[5px] font-mono text-[9.5px] font-bold shrink-0 ${
                  isLight
                    ? 'bg-sky-200/80 text-sky-900'
                    : 'bg-[#38bdf8]/18 text-[#7dd3fc] border border-[#38bdf8]/35'
                }`}
              >
                {num}
              </span>
              <span className="min-w-0 flex-1 break-words">
                {renderWithBoostedKanji(stepMatch[2])}
              </span>
            </div>
          );
        }

        const bulletMatch = line.match(/^[-•*]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div
              key={idx}
              data-testid="airi-structured-bullet"
              className={`flex items-start gap-2 pl-1 text-xs leading-[1.55] ${
                isLight ? 'text-slate-800' : 'text-[#dce3f0]'
              }`}
            >
              <span
                aria-hidden="true"
                className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#38bdf8] shrink-0"
              />
              <span className="min-w-0 flex-1 break-words">
                {renderWithBoostedKanji(bulletMatch[1])}
              </span>
            </div>
          );
        }

        const labelMatch = line.match(
          /^(Roleplay|Where you'll hear this|Commonly heard|Real Japan|Scenario|Ai\.ri's note|Ai\.ri's take|Kurogane sync|Trap watch|Key words|Goal):\s*(.*)$/i
        );
        if (labelMatch) {
          const tag = labelMatch[1];
          const isSignature = /ai\.ri/i.test(tag);
          const isRoleplay = /roleplay/i.test(tag);
          const isSync = /kurogane sync/i.test(tag);
          const isTrap = /trap watch/i.test(tag);
          return (
            <div
              key={idx}
              data-testid="airi-structured-section"
              className={`rounded-[10px] border border-l-2 px-3 py-2 text-[12.5px] leading-[1.58] space-y-0.5 ${
                isSignature
                  ? isLight
                    ? 'bg-purple-50/85 border-purple-200 border-l-purple-500 text-slate-800'
                    : 'bg-[#a855f7]/[0.09] border-[#c084fc]/25 border-l-[#c084fc] text-[#e9d5ff]'
                  : isSync
                    ? isLight
                      ? 'bg-emerald-50/85 border-emerald-200 border-l-emerald-500 text-slate-800'
                      : 'bg-[#10b981]/[0.08] border-[#34d399]/25 border-l-[#34d399] text-[#d1fae5]'
                    : isTrap
                      ? isLight
                        ? 'bg-amber-50/90 border-amber-200 border-l-amber-500 text-slate-800'
                        : 'bg-[#f59e0b]/[0.09] border-[#fbbf24]/28 border-l-[#fbbf24] text-[#fef3c7]'
                      : isRoleplay
                        ? isLight
                          ? 'bg-sky-50/80 border-sky-200/90 border-l-sky-500 text-slate-800'
                          : 'bg-[#38bdf8]/[0.05] border-[#38bdf8]/20 border-l-[#38bdf8] text-[#dce3f0]'
                        : isLight
                          ? 'bg-slate-100/80 border-slate-200 border-l-slate-400 text-slate-800'
                          : 'bg-white/[0.025] border-white/[0.08] border-l-white/30 text-[#d5deed]'
              }`}
            >
              <span
                className={`inline-block font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] ${
                  isSignature
                    ? isLight
                      ? 'text-purple-700'
                      : 'text-[#d8b4fe]'
                    : isSync
                      ? isLight
                        ? 'text-emerald-700'
                        : 'text-[#6ee7b7]'
                      : isTrap
                        ? isLight
                          ? 'text-amber-700'
                          : 'text-[#fcd34d]'
                        : isRoleplay
                          ? isLight
                            ? 'text-sky-700'
                            : 'text-[#7dd3fc]'
                          : isLight
                            ? 'text-slate-600'
                            : 'text-[#94a3b8]'
                }`}
              >
                {tag}
              </span>
              <p className="m-0 break-words">{renderWithBoostedKanji(labelMatch[2])}</p>
            </div>
          );
        }

        return (
          <p
            key={idx}
            className={`text-xs sm:text-[13px] leading-[1.6] break-words ${
              isLight ? 'text-slate-800' : 'text-[#dce3f0]'
            }`}
          >
            {renderWithBoostedKanji(line)}
          </p>
        );
      })}
    </div>
  );
}

export interface AiriCoachingNoteItem {
  step: AiriCoachingStepNumber;
  shortLabel: string;
  hintText: string;
  speech: AiriSpeechPacket;
}

export interface AiriBoughtHintEntry {
  id: string;
  actionId?: AiriShopActionId;
  /** Exact remaining target (meaning or hiragana) this hint focused on, preventing duplicate repeats */
  focusTarget?: string;
  badgeLabel: string;
  text: string;
  speech?: AiriSpeechPacket;
  posTags?: MeaningPosTag[];
  costPaid?: number;
  isGeminiDeep?: boolean;
  isBonusAutoElim?: boolean;
  modelLabel?: string;
  compoundChip?: { word: string; reading: string };
}

interface AiriBoughtHintsTrayProps {
  entries: AiriBoughtHintEntry[];
  deepGeminiLoading?: boolean;
  deepModelLabel?: string;
  onCancelDeepGemini?: () => void;
  onRecallEntry?: (entry: AiriBoughtHintEntry) => void;
  kanjiChar?: string;
  kanjiMeaning?: string;
  savedNotes?: SavedAiriNote[];
  onToggleSaveNote?: (
    note: Omit<SavedAiriNote, 'id' | 'savedAt'> & { id?: string }
  ) => void;
}

/**
 * Standalone Bought Hints Tray positioned directly BELOW the Kanji Card
 * in Mode 1 so bought insights, Part-of-Speech pills, and Upgraded Deep Gemini
 * clues fill the space under the card cleanly without crowding AI.RI's panel.
 */
export function AiriBoughtHintsTray({
  entries,
  deepGeminiLoading = false,
  deepModelLabel = 'Gemini Deep',
  onCancelDeepGemini,
  onRecallEntry,
  kanjiChar,
  kanjiMeaning,
  savedNotes = [],
  onToggleSaveNote,
}: AiriBoughtHintsTrayProps) {
  if (entries.length === 0 && !deepGeminiLoading) return null;

  return (
    <div
      data-testid="airi-bought-hints-below-card"
      className="relative squircle-panel p-3.5 bg-[#06080f]/95 border border-[#38bdf8]/24 space-y-2.5 animate-fade-up"
    >
      <GlowingEffect targetId="mode1-bought-hints-tray" targetLabel="Mode 1 · Bought Hints Tray" />
      <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="w-3 h-3" />
          Bought Tactical Hints ({entries.length})
        </span>
        {entries.some((e) => e.isGeminiDeep) && (
          <span className="px-1.5 py-0.5 rounded-full bg-[#a855f7]/15 border border-[#c084fc]/40 text-[#e9d5ff] text-[9px]">
            ✦ Deep Gemini Active
          </span>
        )}
      </div>

      <div className="space-y-2">
        {entries.map((entry) => (
          <div
            key={entry.id}
            data-testid={`bought-hint-item-${entry.actionId ?? entry.id}`}
            onClick={() => onRecallEntry?.(entry)}
            className={`rounded-[11px] border px-3 py-2.5 space-y-1.5 transition-colors ${
              onRecallEntry ? 'cursor-pointer hover:border-[#38bdf8]/45' : ''
            } ${
              entry.isGeminiDeep
                ? 'border-[#c084fc]/40 bg-[#120b1f]/80 shadow-[0_0_20px_-12px_rgba(168,85,247,0.55)]'
                : entry.isBonusAutoElim
                  ? 'border-[#34d399]/35 bg-[#071813]/75'
                  : 'border-white/[0.08] bg-white/[0.025]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border font-semibold ${
                    entry.isGeminiDeep
                      ? 'bg-[#a855f7]/18 border-[#c084fc]/45 text-[#f3e8ff]'
                      : entry.isBonusAutoElim
                        ? 'bg-[#34d399]/15 border-[#34d399]/40 text-[#6ee7b7]'
                        : 'bg-[#38bdf8]/12 border-[#38bdf8]/28 text-[#7dd3fc]'
                  }`}
                >
                  {entry.isGeminiDeep && <Sparkles className="w-2.5 h-2.5" />}
                  {entry.badgeLabel}
                  {typeof entry.costPaid === 'number' && entry.costPaid > 0
                    ? ` · ${entry.costPaid}${LUMEN_CURRENCY_SYMBOL}`
                    : entry.isBonusAutoElim
                      ? ' · FREE BONUS'
                      : ''}
                </span>
                {entry.modelLabel && (
                  <span className="text-[9px] font-mono text-[#c4b5fd] opacity-90">
                    {entry.modelLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {entry.compoundChip && (
                  <button
                    type="button"
                    data-testid="airi-speak-compound-chip"
                    data-sfx="custom"
                    title={`Hear AI.RI pronounce 「${entry.compoundChip.word}」`}
                    onClick={(e) => {
                      e.stopPropagation();
                      speakAiriVoice(entry.compoundChip!.word, {
                        emotion: 'normal',
                        voisonaPresetId: 'dictionary_crisp',
                        speechKind: 'isolated_vocab',
                        fallbackText: entry.compoundChip!.reading || undefined,
                        force: true,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-white/[0.06] hover:bg-[#38bdf8]/20 border border-white/[0.10] hover:border-[#38bdf8]/50 text-[11px] font-[var(--font-jp)] text-white transition-colors cursor-pointer"
                    lang="ja"
                  >
                    <Volume2 className="w-2.5 h-2.5 text-[#7dd3fc] shrink-0" />
                    <span className="font-semibold">{entry.compoundChip.word}</span>
                    {entry.compoundChip.reading && (
                      <span className="text-[#7dd3fc] text-[10px]">{entry.compoundChip.reading}</span>
                    )}
                  </button>
                )}
                {onToggleSaveNote && kanjiChar && (entry.isGeminiDeep || entry.actionId === 'sense_map' || entry.actionId === 'scene_clue' || entry.actionId === 'word_sound') && (() => {
                  const isSaved = savedNotes.some(
                    (n) => n.char === kanjiChar && n.text.trim() === entry.text.trim()
                  );
                  return (
                    <button
                      type="button"
                      data-testid={`bought-hint-save-${entry.actionId ?? entry.id}`}
                      data-sfx="custom"
                      aria-pressed={isSaved}
                      title={
                        isSaved
                          ? 'Saved to Kanji Codex (click to remove)'
                          : 'Bookmark this hint to review later in Kanji Codex'
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        playSound(isSaved ? 'uiClick' : 'choiceSelect');
                        onToggleSaveNote({
                          char: kanjiChar,
                          meaning: kanjiMeaning || '',
                          kind: 'deep_hint',
                          jpLead: entry.speech?.jpLead || '……確認済み。',
                          text: entry.text,
                          modelLabel: entry.modelLabel || entry.badgeLabel,
                        });
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-mono font-semibold border transition-colors cursor-pointer ${
                        isSaved
                          ? 'bg-[#f5d076]/20 border-[#f5d076]/55 text-[#fde68a]'
                          : 'bg-white/[0.05] hover:bg-[#f5d076]/15 border-white/[0.12] hover:border-[#f5d076]/45 text-[#cbd5e1] hover:text-[#fde68a]'
                      }`}
                    >
                      <Bookmark className={`w-2.5 h-2.5 ${isSaved ? 'fill-current' : ''}`} />
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>
                  );
                })()}
              </div>
            </div>

            {entry.posTags && entry.posTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {entry.posTags.map((tag) => {
                  const meta = POS_TAG_META[tag];
                  return (
                    <span
                      key={tag}
                      data-testid={`pos-tag-${tag.toLowerCase()}`}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${meta.bgClass} ${meta.borderClass}`}
                      style={{ color: meta.colorHex }}
                    >
                      {meta.shortLabel}
                    </span>
                  );
                })}
              </div>
            )}

            <p className="text-xs leading-[1.65] text-[#dce3f0] break-words">
              {renderWithBoostedKanji(entry.text)}
            </p>
          </div>
        ))}

        {deepGeminiLoading && (
          <div
            data-testid="bought-hint-deep-gemini-loading"
            className="rounded-[11px] border border-[#c084fc]/40 bg-[#120b1f]/85 px-3 py-2.5 space-y-2 animate-fade-up"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#a855f7]/20 border border-[#c084fc]/45 text-[#f3e8ff] font-semibold">
                <Sparkles className="w-2.5 h-2.5 animate-pulse" />
                Upgraded Gemini Hint · {deepModelLabel}
              </span>
              <div className="flex items-center gap-2">
                {onCancelDeepGemini && (
                  <button
                    type="button"
                    data-testid="bought-hint-deep-gemini-cancel"
                    data-sfx="custom"
                    onClick={onCancelDeepGemini}
                    className="px-2 py-0.5 rounded-full text-[9.5px] font-mono font-semibold border border-white/[0.15] bg-white/[0.04] hover:bg-white/[0.12] text-[#cbd5e1] hover:text-white transition-colors cursor-pointer"
                  >
                    Cancel (+6{LUMEN_CURRENCY_SYMBOL})
                  </button>
                )}
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="airi-think-dot" />
                  <span className="airi-think-dot" />
                  <span className="airi-think-dot" />
                </span>
              </div>
            </div>
            <p className="text-[11px] text-[#c4b5fd]">
              Deep-thinking module analyzing your board, choices, and history...
            </p>
            <div className="space-y-1.5" aria-hidden="true">
              <div className="h-2 w-[90%] rounded-full airi-shimmer-bar" />
              <div className="h-2 w-[66%] rounded-full airi-shimmer-bar" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface AiriCompanionProps {
  outfit: AiriOutfitId;
  onSelectOutfit: (outfit: AiriOutfitId) => void;
  speech: AiriSpeechPacket | null;
  thinking?: AiriThinkingState | null;
  reactionNonce: number;
  coachingNotes?: AiriCoachingNoteItem[];
  knowledgeBadge?: string;
  nextPromptLabel?: string;
  maxHints?: number;
  hintsAllowed?: boolean;
  /** True during round-first Active Recall typing when hints are paused to prove independent recall. */
  activeRecallMode?: boolean;
  canRequestHint?: boolean;
  onRequestHint?: () => void;
  canEliminateNoise?: boolean;
  onEliminateNoise?: () => void;
  eliminatedCount?: number;
  onRecallNote?: (note: AiriCoachingNoteItem) => void;
  attemptsLeft?: number;
  hasAttemptedOnce?: boolean;
  resolved?: boolean;
  sessionCount?: number;
  onOpenSessionHistory?: () => void;
  engineMeta?: AiriEngineMeta;
  responseMode?: AiriResponseMode;
  onToggleResponseMode?: () => void;
  /** Dynamic Tactical Lumen Shop Mode (reusable hints, replaces linear 1-4 hints in Mode 1!) */
  shopMode?: boolean;
  insightPoints?: number;
  pointDeltaBanner?: { delta: number; label: string; key: number } | null;
  actionUseCounts?: Partial<Record<AiriShopActionId, number>>;
  onBuyShopAction?: (actionId: AiriShopActionId, triggerEl?: HTMLElement | null) => void;
  canRuleOutDecoys?: boolean;
  deepGeminiAvailable?: boolean;
  deepGeminiLoading?: boolean;
  hideInlineNotes?: boolean;
  boughtHintsCountOnCard?: number;
  autoDecoyBonusUsed?: boolean;
  /** Tailors shop labels & costs for Hiragana boards + FREE first-contact clue + interactive Study Sparks! */
  isHiraganaPrompt?: boolean;
  freeFirstClueAvailable?: boolean;
  canStudyFirst?: boolean;
  /** Exact Lumen spark awarded by Study First (0 in Discovery / repeat; 1 on first Guided/Adaptive study) */
  studyFirstRewardAmount?: number;
  onOpenStudyFirst?: () => void;
  canTraceCharge?: boolean;
  traceChargeOpen?: boolean;
  onToggleTraceCharge?: () => void;
  /** Optional full Japanese briefing script for the explicit Repeat Voice button */
  repeatSpeechJp?: string;
  repeatSpeechPresetId?: string;
  /** 'wide' (default Mode 1 horizontal split) or 'rail' (zero-void Living companion rail: chibi+JP hero strip on top, full-width briefing below) */
  layout?: 'wide' | 'rail' | 'workshop';
  /** Compact optional Upgraded Deep Gemini button for arenas without full shop (Mode 3 / Rescue) */
  onRequestSimpleDeepHint?: () => void;
  simpleDeepHintLabel?: string;
  simpleDeepHintDisabled?: boolean;
}

export function AiriCompanion({
  outfit,
  onSelectOutfit,
  speech,
  thinking = null,
  reactionNonce,
  coachingNotes = [],
  knowledgeBadge,
  nextPromptLabel = 'Ask AI.RI',
  maxHints = AIRI_MAX_COACHING_STEPS,
  hintsAllowed = true,
  activeRecallMode = false,
  canRequestHint = false,
  onRequestHint,
  canEliminateNoise = false,
  onEliminateNoise,
  eliminatedCount = 0,
  onRecallNote,
  attemptsLeft,
  hasAttemptedOnce,
  resolved,
  sessionCount = 0,
  onOpenSessionHistory,
  engineMeta,
  responseMode = 'offline',
  onToggleResponseMode,
  shopMode = false,
  insightPoints = 0,
  pointDeltaBanner = null,
  actionUseCounts = {},
  onBuyShopAction,
  canRuleOutDecoys = false,
  deepGeminiAvailable = false,
  deepGeminiLoading = false,
  hideInlineNotes = false,
  boughtHintsCountOnCard = 0,
  autoDecoyBonusUsed = false,
  isHiraganaPrompt = false,
  freeFirstClueAvailable = false,
  canStudyFirst = false,
  studyFirstRewardAmount = 0,
  onOpenStudyFirst,
  canTraceCharge = false,
  traceChargeOpen = false,
  onToggleTraceCharge,
  repeatSpeechJp,
  repeatSpeechPresetId,
  layout = 'wide',
  onRequestSimpleDeepHint,
  simpleDeepHintLabel = '✦ Upgraded Gemini Hint',
  simpleDeepHintDisabled = false,
}: AiriCompanionProps) {
  const { resolvedTheme } = useColorMode();
  const isLight = resolvedTheme === 'light';
  const isRailLayout = layout === 'rail';

  const [manualMood, setManualMood] = useState<AiriMoodId | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [poseDrawerOpen, setPoseDrawerOpen] = useState(false);
  const [poseClickSeed, setPoseClickSeed] = useState(0);
  const [chibiBounce, setChibiBounce] = useState(false);
  const [hoveredShopId, setHoveredShopId] = useState<string | null>(null);
  const [autoVoiceOn, setAutoVoiceOn] = useState<boolean>(() => loadAiriAutoVoiceEnabled());
  const [liveSpeech, setLiveSpeech] = useState<JapaneseSpeechLiveState>(() =>
    getJapaneseSpeechLiveState()
  );

  useEffect(() => {
    const unsub = subscribeJapaneseSpeechState((st) => setLiveSpeech(st));
    const onVoiceToggle = (ev: Event) => {
      const next = (ev as CustomEvent<boolean>).detail;
      if (typeof next === 'boolean') setAutoVoiceOn(next);
    };
    window.addEventListener(AIRI_AUTO_VOICE_CHANGE_EVENT, onVoiceToggle);
    return () => {
      unsub();
      window.removeEventListener(AIRI_AUTO_VOICE_CHANGE_EVENT, onVoiceToggle);
    };
  }, []);

  // Drive thinking strictly from `thinking?.active` so an unrelated offline click
  // can NEVER leave a stale ghost thinking box behind when `thinking` is null.
  const isThinking = Boolean(thinking?.active);
  const isSpeaking = liveSpeech.active;
  const speakingEmotion: AiriVoiceEmotion = liveSpeech.emotion;
  const activeMood: AiriMoodId =
    manualMood ?? (isThinking ? 'neural_sync' : speech?.mood ?? 'idle_deadpan');
  const moodMeta = AIRI_MOOD_META[activeMood];
  const outfitMeta = AIRI_OUTFITS[outfit];
  const archetypeMeta = AIRI_ARCHETYPE_LABELS[speech?.archetype ?? 'origami'];
  const spriteUrl = getAiriSpriteUrl(outfit, activeMood);
  const showHoloRing =
    isThinking ||
    isSpeaking ||
    activeMood === 'neural_sync' ||
    activeMood === 'aura_focus' ||
    activeMood === 'crucible_stance' ||
    activeMood === 'noise_dismiss' ||
    activeMood === 'solemn_vow' ||
    activeMood === 'explain_holo' ||
    activeMood === 'sparkle_surge' ||
    activeMood === 'tactical_alert';

  const speakingAnimClass =
    speakingEmotion === 'happy'
      ? 'airi-anim-speaking-happy'
      : speakingEmotion === 'alert'
        ? 'airi-anim-speaking-alert'
        : speakingEmotion === 'whisper'
          ? 'airi-anim-speaking-whisper'
          : 'airi-anim-speaking';

  const primaryLabel = formatAiriModelLabel(engineMeta?.primaryModel);
  const activeLabel = formatAiriModelLabel(engineMeta?.activeModel || engineMeta?.primaryModel);
  const isGeminiModeActive = Boolean(engineMeta?.serverConfigured) && responseMode === 'gemini';
  const showCoachingCardSection =
    !hideInlineNotes && (coachingNotes.length > 0 || Boolean(isThinking && thinking?.pendingStep));
  const isHintLoading = Boolean(isThinking && thinking?.pendingStep);

  // Preload active outfit's core expressions so pose swaps NEVER flash blank!
  useEffect(() => {
    const coreMoods: AiriMoodId[] = [
      'idle_deadpan',
      'neural_sync',
      'thinking_scan',
      'aura_focus',
      'explain_holo',
      'shared_memory',
      'noise_dismiss',
      'crucible_stance',
      'quiet_sigh',
      'solemn_vow',
      'curious_tilt',
      'deadpan_tease',
      'tactical_alert',
    ];
    coreMoods.forEach((m) => {
      const img = new Image();
      img.src = getAiriSpriteUrl(outfit, m);
    });
  }, [outfit]);

  return (
    <aside
      data-testid="airi-companion-panel"
      data-airi-outfit={outfit}
      data-airi-mood={activeMood}
      data-airi-layout={layout}
      className={`relative squircle-card p-4 space-y-3 overflow-visible ${
        isLight
          ? 'bg-white/95 border-slate-200'
          : 'bg-[#06070c]/95 border-white/[0.11]'
      }`}
    >
      <GlowingEffect targetId="mode1-airi-companion" targetLabel="Mode 1 · AI.RI Companion" />

      {/* Ice-Cyan Hairline Top Accent */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-5 right-5 h-[1.5px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${moodMeta.accentHex}, #38bdf8, transparent)`,
        }}
      />

      {/* Compact Identity, Personal Knowledge Tracker & Controls Header */}
      <div className="airi-identity-row flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              backgroundColor: moodMeta.accentHex,
              boxShadow: `0 0 8px ${moodMeta.accentHex}`,
            }}
          />
          <span className={`font-[var(--font-jp)] text-xs font-semibold truncate ${isLight ? 'text-slate-900' : 'text-white'}`} lang="ja">
            白神 アイリ
          </span>
          <span className={`text-[10px] font-mono uppercase tracking-[0.14em] shrink-0 ${isLight ? 'text-sky-700' : 'text-[#7dd3fc]'}`}>
            AI.RI
          </span>
          {knowledgeBadge && !isRailLayout && (
            <span
              data-testid="airi-knowledge-badge"
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 ${
                isLight
                  ? 'bg-slate-100 border-slate-300 text-slate-700'
                  : 'bg-white/[0.05] border-white/[0.10] text-[#b4bfd2]'
              }`}
            >
              {knowledgeBadge}
            </span>
          )}
          {shopMode ? (
            <span
              data-testid="airi-engine-status"
              title={
                deepGeminiAvailable
                  ? engineMeta?.usedFallbackModel
                    ? `Instant Offline replies by default. ${primaryLabel} is on quota/load cooldown; Upgraded Deep Gemini Hint is routing straight to ${activeLabel} (${engineMeta?.thinkingLevel ?? 'MEDIUM'} thinking) with 0ms wait.`
                    : `Instant Offline replies by default. Upgraded Deep Gemini Hint powered by ${activeLabel} (${engineMeta?.thinkingLevel ?? 'MEDIUM'} thinking).`
                  : 'Instant Offline compositional engine active.'
              }
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider border shrink-0 ${
                deepGeminiAvailable
                  ? engineMeta?.usedFallbackModel
                    ? 'bg-amber-400/12 border-amber-400/38 text-amber-200'
                    : 'bg-[#a855f7]/12 border-[#c084fc]/35 text-[#e9d5ff]'
                  : 'bg-white/[0.04] border-white/[0.09] text-[#8f99ad]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  deepGeminiLoading
                    ? 'bg-[#c084fc] animate-pulse'
                    : deepGeminiAvailable
                      ? engineMeta?.usedFallbackModel
                        ? 'bg-amber-300'
                        : 'bg-[#38bdf8]'
                      : 'bg-[#64748b]'
                }`}
              />
              <span>
                {deepGeminiAvailable
                  ? `Offline · ${activeLabel}${
                      engineMeta?.thinkingLevel && engineMeta.thinkingLevel !== 'NONE'
                        ? ` ${engineMeta.thinkingLevel}`
                        : ''
                    }`
                  : 'Offline Instant'}
              </span>
            </span>
          ) : engineMeta?.serverConfigured && onToggleResponseMode ? (
            <button
              type="button"
              data-testid="airi-mode-toggle"
              data-sfx="custom"
              aria-pressed={isGeminiModeActive}
              onClick={() => {
                playSound('uiClick');
                onToggleResponseMode();
              }}
              title={
                isGeminiModeActive
                  ? engineMeta.usedFallbackModel
                    ? `Live Gemini mode (${activeLabel} fallback from ${primaryLabel} · reason: ${engineMeta.reason}). Thinking: ${engineMeta.thinkingLevel}. Click to switch to Offline Mode.`
                    : `Live ${activeLabel} active (Thinking: ${engineMeta.thinkingLevel}${
                        engineMeta.lastLatencyMs
                          ? ` · ${engineMeta.cached ? 'cached' : `${engineMeta.lastLatencyMs}ms`}`
                          : ''
                      }). Click to toggle Offline Mode.`
                  : `Offline compositional engine active (0ms). Click to switch back to Live ${primaryLabel}.`
              }
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider border transition-all cursor-pointer shrink-0 ${
                isGeminiModeActive
                  ? engineMeta.usedFallbackModel
                    ? 'bg-amber-400/12 hover:bg-amber-400/20 border-amber-400/40 text-amber-200'
                    : 'bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border-[#38bdf8]/45 text-[#7dd3fc]'
                  : 'bg-white/[0.05] hover:bg-white/[0.11] border-white/[0.14] text-[#a5b0c4] hover:text-white'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isThinking
                    ? 'bg-[#67e8f9] animate-pulse'
                    : isGeminiModeActive
                      ? engineMeta.usedFallbackModel
                        ? 'bg-amber-300'
                        : 'bg-[#38bdf8]'
                      : 'bg-[#64748b]'
                }`}
              />
              <span data-testid="airi-engine-status">
                {isGeminiModeActive
                  ? engineMeta.usedFallbackModel
                    ? `${activeLabel} (Fallback)`
                    : activeLabel
                  : 'Offline Mode'}
              </span>
            </button>
          ) : layout !== 'wide' && !engineMeta ? null : (
            <span
              data-testid="airi-engine-status"
              title={
                engineMeta?.serverStatus === 'checking'
                  ? 'Checking server Gemini availability...'
                  : engineMeta?.reason === 'missing_api_key'
                    ? `Offline compositional engine active (GEMINI_API_KEY not configured in .env; target model: ${primaryLabel})`
                    : `Offline compositional engine active (${engineMeta?.reason ?? 'local'})`
              }
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider bg-white/[0.04] border border-white/[0.09] text-[#7c869b] shrink-0"
            >
              <Cpu className="w-2.5 h-2.5 shrink-0" />
              <span>
                {engineMeta?.serverStatus === 'checking' ? 'Syncing Engine' : 'Offline Engine'}
              </span>
            </span>
          )}

          {/* Live / Most Recent VoiSona / VOICEVOX / Neural Voice Style Tag */}
          {liveSpeech.lastVoiceLabel && (
            <span
              data-testid="airi-active-voice-tag"
              data-voice-engine={liveSpeech.lastEngine ?? 'neural'}
              data-voice-emotion={liveSpeech.lastEmotion ?? 'normal'}
              data-voice-preset={liveSpeech.lastPresetId ?? ''}
              title={`Last spoken voice (${(liveSpeech.lastEngine ?? 'neural').toUpperCase()} · ${liveSpeech.lastPresetId ?? liveSpeech.lastEmotion ?? 'normal'}): ${liveSpeech.lastVoiceLabel}`}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9.5px] font-[var(--font-jp)] border shrink-0 transition-all ${
                isLight
                  ? liveSpeech.lastEmotion === 'happy'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : liveSpeech.lastEmotion === 'alert'
                      ? 'bg-rose-50 border-rose-300 text-rose-900'
                      : liveSpeech.lastEmotion === 'whisper'
                        ? 'bg-purple-50 border-purple-300 text-purple-900'
                        : 'bg-pink-50 border-pink-300 text-pink-900'
                  : liveSpeech.lastEmotion === 'happy'
                    ? 'bg-[#10b981]/14 border-[#34d399]/40 text-[#a7f3d0]'
                    : liveSpeech.lastEmotion === 'alert'
                      ? 'bg-[#fb7185]/14 border-[#fb7185]/45 text-[#fecdd3]'
                      : liveSpeech.lastEmotion === 'whisper'
                        ? 'bg-[#a855f7]/14 border-[#c4b5fd]/40 text-[#e9d5ff]'
                        : liveSpeech.lastEngine === 'voisona'
                          ? 'bg-[#c084fc]/14 border-[#c084fc]/45 text-[#f3e8ff]'
                          : 'bg-[#f472b6]/12 border-[#f472b6]/38 text-[#fbcfe8]'
              }`}
              lang="ja"
            >
              <Volume2 className={`w-2.5 h-2.5 shrink-0 ${isSpeaking ? 'animate-pulse' : 'opacity-80'}`} />
              <span className={`${isRailLayout ? 'max-w-[165px]' : 'max-w-[220px]'} truncate`}>
                {isRailLayout
                  ? liveSpeech.lastVoiceLabel.replace(/^VoiSona\s*·\s*雨衣\s*\(Ui\)\s*·\s*/i, '雨衣 · ')
                  : liveSpeech.lastVoiceLabel}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="airi-voice-toggle"
            data-sfx="custom"
            aria-pressed={autoVoiceOn}
            title={
              autoVoiceOn
                ? 'AI.RI auto-voice is ON (speaks choices, hint quips & mood reactions). Click to mute.'
                : 'AI.RI auto-voice is muted (you can still click any kanji or pose to hear her). Click to enable.'
            }
            onClick={() => {
              const next = !autoVoiceOn;
              setAutoVoiceOn(next);
              saveAiriAutoVoiceEnabled(next);
              if (!next) {
                stopJapaneseSpeech();
              } else {
                speakAiriVoice('音声オン。準備はできた。いつも通り、進めよう。', {
                  emotion: 'normal',
                  voisonaPresetId: 'default_deadpan',
                  force: true,
                });
              }
            }}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-[7px] border text-[10px] font-mono transition-colors cursor-pointer ${
              autoVoiceOn
                ? isSpeaking
                  ? 'bg-[#38bdf8]/22 border-[#38bdf8]/60 text-[#bae6fd]'
                  : 'bg-[#38bdf8]/12 hover:bg-[#38bdf8]/20 border-[#38bdf8]/35 text-[#7dd3fc]'
                : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.10] text-[#7c869b] hover:text-white'
            }`}
          >
            {autoVoiceOn ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
            <span>{autoVoiceOn ? 'Voice' : 'Muted'}</span>
          </button>

          <button
            type="button"
            data-testid="airi-wardrobe-toggle"
            aria-label={layout === 'workshop' ? 'Dress AI.RI' : undefined}
            aria-expanded={wardrobeOpen}
            data-sfx="custom"
            title={`Change AI.RI outfit (${outfitMeta.name})`}
            onClick={() => {
              playSound('uiClick');
              setWardrobeOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-[7px] border text-[10px] font-mono transition-colors cursor-pointer ${
              wardrobeOpen
                ? 'bg-[#38bdf8]/18 border-[#38bdf8]/50 text-[#7dd3fc]'
                : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.10] text-[#9aa5ba] hover:text-white'
            }`}
          >
            <Shirt className="w-3 h-3" />
            <span>{layout === 'workshop' ? 'Dress' : outfitMeta.shortName}</span>
          </button>

          {onOpenSessionHistory && (
            <button
              type="button"
              data-testid="airi-open-history-btn"
              data-sfx="custom"
              title="Open Session History & AI.RI Archive"
              onClick={() => {
                playSound('modalOpen');
                onOpenSessionHistory();
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[7px] border bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.10] text-[10px] font-mono text-[#9aa5ba] hover:text-white transition-colors cursor-pointer"
            >
              <History className="w-3 h-3 text-[#38bdf8]" />
              <span>Log{sessionCount > 0 ? ` (${sessionCount})` : ''}</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable 7-Outfit Wardrobe Strip */}
      {wardrobeOpen && (
        <div
          data-testid="airi-outfit-bar"
          className="grid grid-cols-4 sm:grid-cols-7 gap-1 p-1 rounded-[10px] bg-black/50 border border-white/[0.09] animate-fade-up"
          role="group"
          aria-label="AI.RI outfits"
        >
          {AIRI_OUTFIT_ORDER.map((id) => {
            const meta = AIRI_OUTFITS[id];
            const active = outfit === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`airi-outfit-${id}`}
                data-sfx="custom"
                aria-pressed={active}
                title={`${meta.name}: ${meta.tagline}`}
                onClick={() => {
                  playSound('choiceSelect');
                  setManualMood(null);
                  onSelectOutfit(id);
                  const outfitLine = pickFreshAiriVoiceLine(
                    `outfit_${id}`,
                    AIRI_OUTFIT_VOICE_LINES[id]
                  );
                  speakAiriVoice(outfitLine.text, {
                    emotion: outfitLine.emotion,
                    voisonaPresetId: outfitLine.voisonaPresetId,
                    force: true,
                  });
                }}
                className={`py-1.5 px-1 rounded-[7px] text-[10px] font-mono font-semibold transition-all cursor-pointer truncate ${
                  active
                    ? 'bg-[#38bdf8]/22 text-white border border-[#38bdf8]/55 shadow-[0_0_12px_-4px_rgba(56,189,248,0.6)]'
                    : 'text-[#8f99ad] hover:text-white hover:bg-white/[0.06] border border-transparent'
                }`}
              >
                {meta.shortName}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Split: Wide (Chibi Left + Full Bubble Right) OR Rail (Chibi + Live JP Hero Strip on Top -> Full-Width Briefing Below, Zero Dead Space!) */}
      <div
        className={`airi-rail-hero-split flex flex-col sm:flex-row ${
          isRailLayout ? 'items-center gap-3' : 'items-center sm:items-start gap-3.5 sm:gap-4'
        }`}
      >
        {/* Frameless Mode-2.0-Style Chibi Stage (scales smoothly with Chibi Size slider + Tap to talk!) */}
        <div className="relative shrink-0 flex flex-col items-center select-none pt-1">
          <div
            role="button"
            tabIndex={0}
            data-testid="airi-chibi-tap-btn"
            aria-label="Tap AI.RI to talk"
            title="Tap AI.RI to hear her speak"
            onClick={() => {
              setChibiBounce(true);
              window.setTimeout(() => setChibiBounce(false), 320);
              const line = pickFreshAiriVoiceLine('chibi_tap', AIRI_CHIBI_TAP_LINES);
              speakAiriVoice(line.text, {
                emotion: line.emotion,
                voisonaPresetId: line.voisonaPresetId,
                force: true,
              });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const line = pickFreshAiriVoiceLine('chibi_tap', AIRI_CHIBI_TAP_LINES);
                speakAiriVoice(line.text, {
                  emotion: line.emotion,
                  voisonaPresetId: line.voisonaPresetId,
                  force: true,
                });
              }
            }}
            className={`relative flex items-center justify-center transition-[width,height,transform] duration-200 cursor-pointer focus:outline-none ${
              chibiBounce ? 'scale-[0.95]' : 'hover:scale-[1.03]'
            }`}
            style={
              layout === 'workshop'
                ? {
                    width: 'var(--rescue-companion-size)',
                    height: 'var(--rescue-companion-size)',
                  }
                : isRailLayout
                ? {
                    width: 'clamp(112px, calc(8.2rem * var(--kurogane-chibi-scale, 1)), 195px)',
                    height: 'clamp(112px, calc(8.2rem * var(--kurogane-chibi-scale, 1)), 195px)',
                  }
                : {
                    width: 'clamp(132px, calc(10.75rem * var(--kurogane-chibi-scale, 1)), 340px)',
                    height: 'clamp(132px, calc(10.75rem * var(--kurogane-chibi-scale, 1)), 340px)',
                  }
            }
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-1 rounded-full blur-xl transition-colors duration-300"
              style={{ background: moodMeta.auraColor }}
            />

            {showHoloRing && (
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <circle
                  cx="60"
                  cy="62"
                  r="48"
                  fill="none"
                  stroke={moodMeta.accentHex}
                  strokeWidth="1.2"
                  strokeDasharray="10 6 3 6"
                  strokeOpacity="0.6"
                  className="aura-orbit-slow"
                />
              </svg>
            )}

            <img
              src={spriteUrl}
              decoding="sync"
              alt={`AI.RI Shirokami chibi (${outfitMeta.name}, ${moodMeta.jpLabel})`}
              data-testid="airi-chibi-img"
              data-reaction-nonce={reactionNonce}
              data-airi-thinking={isThinking ? 'true' : 'false'}
              data-airi-speaking={isSpeaking ? 'true' : 'false'}
              data-airi-voice-emotion={isSpeaking ? speakingEmotion : 'idle'}
              className={`relative z-10 w-full h-full object-contain pointer-events-none ${
                isSpeaking
                  ? speakingAnimClass
                  : isThinking
                    ? 'airi-anim-thinking-live'
                    : moodMeta.animClass
              }`}
              style={
                isThinking || isSpeaking
                  ? undefined
                  : {
                      filter:
                        'drop-shadow(0 0 1.2px rgba(224, 242, 254, 0.35)) drop-shadow(0 12px 18px rgba(0, 0, 0, 0.72))',
                    }
              }
            />

            {isSpeaking ? (
              <div
                data-testid="airi-speaking-wave"
                data-emotion={speakingEmotion}
                aria-live="polite"
                className="pointer-events-none absolute z-20 -top-2 -right-2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#07111e]/94 border shadow-[0_6px_18px_-6px_rgba(56,189,248,0.65)]"
                style={{
                  borderColor:
                    speakingEmotion === 'happy'
                      ? 'rgba(104, 230, 176, 0.65)'
                      : speakingEmotion === 'alert'
                        ? 'rgba(251, 113, 133, 0.65)'
                        : speakingEmotion === 'whisper'
                          ? 'rgba(196, 181, 253, 0.65)'
                          : 'rgba(56, 189, 248, 0.65)',
                }}
              >
                <span className="inline-flex items-end gap-[2px] h-3.5" aria-hidden="true">
                  <span
                    className="airi-voice-eq-bar"
                    style={{
                      backgroundColor:
                        speakingEmotion === 'happy'
                          ? '#68e6b0'
                          : speakingEmotion === 'alert'
                            ? '#fb7185'
                            : speakingEmotion === 'whisper'
                              ? '#c4b5fd'
                              : '#7dd3fc',
                    }}
                  />
                  <span
                    className="airi-voice-eq-bar"
                    style={{
                      backgroundColor:
                        speakingEmotion === 'happy'
                          ? '#f5d076'
                          : speakingEmotion === 'alert'
                            ? '#fbbf24'
                            : speakingEmotion === 'whisper'
                              ? '#a78bfa'
                              : '#38bdf8',
                    }}
                  />
                  <span
                    className="airi-voice-eq-bar"
                    style={{
                      backgroundColor:
                        speakingEmotion === 'happy'
                          ? '#68e6b0'
                          : speakingEmotion === 'alert'
                            ? '#fb7185'
                            : speakingEmotion === 'whisper'
                              ? '#c4b5fd'
                              : '#7dd3fc',
                    }}
                  />
                  <span
                    className="airi-voice-eq-bar"
                    style={{
                      backgroundColor:
                        speakingEmotion === 'happy'
                          ? '#f5d076'
                          : speakingEmotion === 'alert'
                            ? '#fbbf24'
                            : speakingEmotion === 'whisper'
                              ? '#a78bfa'
                              : '#38bdf8',
                    }}
                  />
                </span>
                <span
                  className="font-[var(--font-jp)] text-[10px] font-semibold tracking-wide text-white"
                  lang="ja"
                >
                  {speakingEmotion === 'happy'
                    ? '楽々'
                    : speakingEmotion === 'alert'
                      ? '警戒'
                      : speakingEmotion === 'whisper'
                        ? '内緒話'
                        : '発話'}
                </span>
              </div>
            ) : isThinking ? (
              <div
                data-testid="airi-thinking-bubble"
                aria-live="polite"
                className="airi-thinking-bubble-float pointer-events-none absolute z-20 -top-2 -right-2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#07111e]/92 border border-[#38bdf8]/45 shadow-[0_6px_18px_-6px_rgba(56,189,248,0.55)]"
              >
                <span
                  className="font-[var(--font-jp)] text-[10px] font-semibold tracking-wide text-[#bae6fd]"
                  lang="ja"
                >
                  {thinking?.bubbleJp || '……解析中'}
                </span>
                <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                  <span className="airi-think-dot" />
                  <span className="airi-think-dot" />
                  <span className="airi-think-dot" />
                </span>
              </div>
            ) : (
              <span
                aria-hidden="true"
                className={`chibi-emote-drift pointer-events-none absolute z-20 -top-1.5 -right-1 font-[var(--font-jp)] text-[10px] font-bold tracking-wide px-1.5 py-0.5 rounded-full border ${
                  isLight
                    ? 'bg-slate-900/90 border-slate-700 text-white shadow-sm'
                    : 'bg-black/75 border-white/10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]'
                }`}
                style={isLight ? undefined : { color: moodMeta.accentHex }}
                lang="ja"
              >
                {moodMeta.emoteJp}
              </span>
            )}
          </div>

          <div
            aria-hidden="true"
            className="h-2 -mt-1.5 rounded-full bg-black/60 blur-[4px] pointer-events-none transition-[width] duration-200"
            style={{
              width: 'clamp(76px, calc(6.2rem * var(--kurogane-chibi-scale, 1)), 170px)',
            }}
          />

          <button
            type="button"
            data-testid="airi-poses-toggle"
            data-sfx="custom"
            onClick={() => {
              playSound('uiClick');
              setPoseDrawerOpen((v) => !v);
            }}
            className="mt-1.5 inline-flex items-center gap-0.5 text-[10px] font-mono text-[#7c869b] hover:text-[#cbd5e1] cursor-pointer"
          >
            <span>{manualMood ? `Pose: ${moodMeta.shortLabel}` : `${AIRI_MOOD_ORDER.length} Poses`}</span>
            {poseDrawerOpen ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
        </div>

        {/* Persistent Speech Bubble & Conversational Coaching Controls */}
        <div className="min-w-0 flex-1 w-full space-y-2.5">
          <div
            data-testid="airi-speech-bubble"
            data-airi-outcome={isThinking ? 'thinking' : speech?.reactionOutcome ?? 'neutral'}
            data-airi-thinking={isThinking ? 'true' : 'false'}
            className={`relative rounded-[14px] border p-3.5 space-y-2 transition-all duration-200 ${
              isLight ? 'bg-slate-50/90' : 'bg-[#0a0d14]/92'
            } ${
              isThinking
                ? 'border-[#38bdf8]/45 shadow-[0_0_22px_-12px_rgba(56,189,248,0.5)]'
                : speech?.reactionOutcome === 'correct'
                  ? 'border-[#2ec486]/50 shadow-[0_0_20px_-10px_rgba(46,196,134,0.45)]'
                  : speech?.reactionOutcome === 'wrong'
                    ? 'border-[#fb7185]/45 shadow-[0_0_20px_-10px_rgba(251,113,133,0.4)]'
                    : speech?.reactionOutcome === 'partial'
                      ? 'border-[#38bdf8]/50 shadow-[0_0_20px_-10px_rgba(56,189,248,0.4)]'
                      : moodMeta.borderClass
            }`}
          >
            <GlowingEffect targetId="mode1-airi-speech-bubble" targetLabel="Mode 1 · AI.RI Speech Bubble" targetKind="glow" />
            {/* Telemetry Tag & Archetype */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span
                data-testid="airi-context-tag"
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                  isLight ? 'bg-sky-100 border-sky-300 text-sky-900' : ''
                }`}
                style={
                  isLight
                    ? undefined
                    : {
                        borderColor: `${isThinking ? '#38bdf8' : moodMeta.accentHex}45`,
                        backgroundColor: `${isThinking ? '#38bdf8' : moodMeta.accentHex}14`,
                        color: isThinking ? '#7dd3fc' : moodMeta.accentHex,
                      }
                }
              >
                <Sparkles className={`w-2.5 h-2.5 shrink-0 ${isThinking ? 'animate-pulse' : ''}`} />
                {isThinking ? thinking?.tag || 'Thinking' : speech?.tag || 'Observing'}
              </span>
              <span
                className={`text-[10px] font-mono ${isLight ? 'text-slate-600' : 'opacity-80'}`}
                style={isLight ? undefined : { color: isThinking ? '#7dd3fc' : archetypeMeta.color }}
              >
                {isThinking
                  ? `${activeLabel}${
                      engineMeta?.thinkingLevel && engineMeta.thinkingLevel !== 'NONE'
                        ? ` · ${engineMeta.thinkingLevel}`
                        : ''
                    }`
                  : hasAttemptedOnce && !resolved && typeof attemptsLeft === 'number'
                    ? `${attemptsLeft} left`
                    : archetypeMeta.name}
              </span>
            </div>

            {isThinking ? (
              /* Composed In-Character Thinking State (NEVER flashes offline text first!) */
              <div
                data-testid="airi-thinking-box"
                className="space-y-2.5 py-0.5 animate-fade-up"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="font-[var(--font-jp)] text-xs sm:text-[13px] font-semibold leading-snug text-[#7dd3fc]"
                    lang="ja"
                  >
                    {thinking?.leadJp || '……確認中。'}
                  </span>
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="airi-think-dot" />
                    <span className="airi-think-dot" />
                    <span className="airi-think-dot" />
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#94a3b8]">
                  {thinking?.cueEn || 'Reading the active board quietly.'}
                </p>
                <div className="space-y-1.5 pt-0.5" aria-hidden="true">
                  <div className="h-2 w-[88%] rounded-full airi-shimmer-bar" />
                  <div className="h-2 w-[64%] rounded-full airi-shimmer-bar" />
                </div>
              </div>
            ) : speech ? (
              /* Inner Speech Content keyed on reactionNonce -> subtle fade pulse while chibi NEVER flickers! */
              <div key={reactionNonce} className="space-y-2 animate-fade-up">
                {/* JP Mother-Baseline Line + Explicit Repeat Voice Button */}
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <button
                    type="button"
                    data-testid="airi-jp-lead"
                    data-sfx="custom"
                    title="Click to hear AI.RI speak this line"
                    onClick={() => {
                      const clean = sanitizeJpLeadForSpeech(repeatSpeechJp || speech.jpLead);
                      if (clean) {
                        speakAiriVoice(clean, {
                          emotion: getAiriMoodVoiceEmotion(speech.mood),
                          voisonaPresetId:
                            repeatSpeechPresetId || getAiriMoodVoiSonaPresetId(speech.mood),
                          force: true,
                        });
                      }
                    }}
                    className={`group inline-flex items-center gap-1.5 text-left font-[var(--font-jp)] ${
                      isRailLayout ? 'text-[13px]' : 'text-xs sm:text-[13px]'
                    } font-semibold leading-snug hover:brightness-110 transition-all cursor-pointer ${
                      isLight ? 'text-sky-800' : ''
                    }`}
                    style={isLight ? undefined : { color: moodMeta.accentHex }}
                    lang="ja"
                  >
                    <span>{speech.jpLead}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="airi-repeat-voice-btn"
                    data-sfx="custom"
                    title="Repeat AI.RI's spoken voice line"
                    onClick={() => {
                      const clean = sanitizeJpLeadForSpeech(repeatSpeechJp || speech.jpLead);
                      if (clean) {
                        speakAiriVoice(clean, {
                          emotion: getAiriMoodVoiceEmotion(speech.mood),
                          voisonaPresetId:
                            repeatSpeechPresetId || getAiriMoodVoiSonaPresetId(speech.mood),
                          force: true,
                        });
                      }
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-mono border shrink-0 transition-colors cursor-pointer ${
                      isLight
                        ? 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-800'
                        : 'bg-[#38bdf8]/10 hover:bg-[#38bdf8]/22 border-[#38bdf8]/35 text-[#bae6fd]'
                    }`}
                  >
                    <Volume2 className="w-2.5 h-2.5 shrink-0" />
                    <span>Repeat</span>
                  </button>
                </div>

                {/* Scannable Structured EN Dialogue (inside bubble on 'wide'; promoted to full-width panel below hero strip on 'rail' for zero wasted space!) */}
                {!isRailLayout && renderStructuredAiriBody(speech.enBody, isLight)}

                {isRailLayout && (
                  <p className={`text-[11px] leading-snug ${isLight ? 'text-slate-500' : 'text-[#8492aa]'}`}>
                    Tap AI.RI or any Japanese chip below to hear AI.RI pronounce it.
                  </p>
                )}

                {/* Dedicated, Evenly Aligned Next-Meaning Callout Block (Multi-Meaning Single-Choice Flow!) */}
                {speech.nextTileCue && (
                  <div
                    data-testid="airi-next-tile-cue"
                    className="rounded-[10px] border border-[#38bdf8]/25 bg-[#0d1422]/85 px-3 py-2.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#7dd3fc] font-semibold">
                        {speech.nextTileCue.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-[#38bdf8]/12 border border-[#38bdf8]/30 text-[#bae6fd]">
                        {speech.nextTileCue.relationBadge}
                      </span>
                    </div>
                    <p className="text-xs leading-[1.6] text-[#cbd5e1] break-words">
                      {renderWithBoostedKanji(speech.nextTileCue.text)}
                    </p>
                  </div>
                )}

                {/* Highlighted Compound Word Pill (clickable to hear AI.RI pronounce!) */}
                {speech.compoundChip && (
                  <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="airi-speak-compound-chip"
                      data-sfx="custom"
                      title={`Click to hear AI.RI pronounce 「${speech.compoundChip.word}」`}
                      onClick={() =>
                        speakAiriVoice(speech.compoundChip!.word, {
                          emotion: 'normal',
                          voisonaPresetId: 'dictionary_crisp',
                          speechKind: 'isolated_vocab',
                          fallbackText: speech.compoundChip!.reading || undefined,
                          force: true,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#38bdf8]/10 hover:bg-[#38bdf8]/22 border border-[#38bdf8]/30 hover:border-[#38bdf8]/60 text-xs font-[var(--font-jp)] text-white transition-colors cursor-pointer"
                      lang="ja"
                    >
                      <Volume2 className="w-3 h-3 text-[#7dd3fc] shrink-0" />
                      <span className="font-semibold">{speech.compoundChip.word}</span>
                      {speech.compoundChip.reading && (
                        <span className="text-[11px] text-[#7dd3fc]">{speech.compoundChip.reading}</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Interactive Reusable Lumen Tactical Shop (Mode 1) OR Standard Conversational Controls */}
          {!resolved && shopMode && onBuyShopAction ? (
            <div
              data-testid="airi-tactical-shop"
              className="relative rounded-[12px] border border-[#38bdf8]/20 bg-[#050811]/70 p-3 space-y-2.5 overflow-visible"
            >
              <GlowingEffect targetId="airi-tactical-shop" targetLabel="Mode 1 · Hint Panel" targetKind="glow" />
              {hintsAllowed ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                    <div className="inline-flex items-center gap-1.5">
                      <LumenIcon variant="balance" balanceAnchorId="shop" size={32} />
                      <span
                        data-testid="airi-insight-points"
                        className="text-sm font-bold text-[#e0f2fe] tabular-nums inline-flex items-baseline gap-1"
                      >
                        <LumenCounter value={insightPoints} />
                        <span className="text-[11px] font-semibold text-[#7dd3fc]">{LUMEN_CURRENCY_NAME}</span>
                      </span>
                      {pointDeltaBanner && (
                        <span
                          key={pointDeltaBanner.key}
                          data-testid="airi-point-delta"
                          className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold animate-pop ${
                            pointDeltaBanner.delta >= 0
                              ? 'bg-[#34d399]/18 text-[#6ee7b7] border border-[#34d399]/35'
                              : 'bg-[#fb7185]/16 text-[#fda4af] border border-[#fb7185]/35'
                          }`}
                        >
                          {pointDeltaBanner.delta >= 0
                            ? `+${pointDeltaBanner.delta}`
                            : pointDeltaBanner.delta}{' '}
                          {pointDeltaBanner.label}
                        </span>
                      )}
                    </div>
                    <span className="text-[9.5px] text-[#7c869b]">
                      {!autoDecoyBonusUsed && boughtHintsCountOnCard < 3
                        ? `3rd hint auto-clears decoys (${boughtHintsCountOnCard}/3)`
                        : 'All hints reusable · clues appear below card'}
                    </span>
                  </div>

                  {/* Spacious 2-column grid so EVERY label stays 100% readable (zero "Se..." / "Sc..." clipping!) */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'sense_map', icon: Layers },
                        { id: 'scene_clue', icon: Compass },
                        { id: 'word_sound', icon: BookOpen },
                        { id: 'rule_out', icon: EyeOff },
                        { id: 'deep_gemini', icon: Sparkles },
                      ] as const
                    ).map(({ id, icon: Icon }) => {
                      const spec = AIRI_SHOP_ACTIONS[id];
                      const usedCount = actionUseCounts[id] ?? 0;
                      const isFreeFirst = id === 'sense_map' && freeFirstClueAvailable && usedCount === 0;
                      const effectiveCost = isFreeFirst
                        ? 0
                        : isHiraganaPrompt && id === 'word_sound'
                          ? 3
                          : spec.cost;
                      const displayLabel = isHiraganaPrompt
                        ? id === 'sense_map'
                          ? 'Meaning Hook'
                          : id === 'scene_clue'
                            ? 'Word Bridge'
                            : id === 'word_sound'
                              ? 'Sound Shape'
                              : spec.shortLabel
                        : spec.shortLabel;
                      const displayDesc = isHiraganaPrompt
                        ? id === 'sense_map'
                          ? 'Explains the kanji meanings, what you already know, and what each missing hiragana version means.'
                          : id === 'scene_clue'
                            ? 'Shows an everyday Japanese compound with only the target sound masked ([ ? ]).'
                            : id === 'word_sound'
                              ? 'Reveals the kana row, starting sound, length, and verb/vowel ending without spoiling.'
                              : spec.description
                        : spec.description;
                      const canAfford = insightPoints >= effectiveCost;
                      const isRuleOutBlocked = id === 'rule_out' && !canRuleOutDecoys;
                      const isDeepBusy = id === 'deep_gemini' && deepGeminiLoading;
                      const disabled = !canAfford || isRuleOutBlocked || isDeepBusy;
                      const isPremium = Boolean(spec.isPremiumGemini);

                      return (
                        <button
                          key={id}
                          type="button"
                          data-testid={`airi-shop-${id}`}
                          data-sfx="custom"
                          disabled={disabled}
                          title={`${displayLabel} (${isFreeFirst ? 'FREE' : `${effectiveCost} ${LUMEN_CURRENCY_NAME}`}): ${displayDesc}`}
                          onMouseEnter={() => setHoveredShopId(id)}
                          onMouseLeave={() => setHoveredShopId((cur) => (cur === id ? null : cur))}
                          onFocus={() => setHoveredShopId(id)}
                          onBlur={() => setHoveredShopId((cur) => (cur === id ? null : cur))}
                          onClick={(e) => {
                            setManualMood(null);
                            onBuyShopAction(id, e.currentTarget);
                          }}
                          className={`relative isolate rounded-[9px] px-2.5 py-2 border text-left transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-default overflow-visible ${
                            isPremium ? 'col-span-2' : ''
                          } ${
                            isPremium
                              ? 'bg-gradient-to-r from-[#a855f7]/22 via-[#6366f1]/18 to-[#38bdf8]/22 border-[#c084fc]/55 text-[#f5f3ff] shadow-[0_0_16px_-6px_rgba(168,85,247,0.55)]'
                              : isFreeFirst
                                ? 'bg-[#34d399]/12 border-[#34d399]/45 text-[#d1fae5]'
                                : usedCount > 0
                                  ? 'bg-[#38bdf8]/10 border-[#38bdf8]/38 text-white'
                                  : 'bg-white/[0.04] border-white/[0.11] text-[#dce3f0]'
                          }`}
                        >
                          <GlowingEffect
                            targetId={`airi-shop-${id}`}
                            targetLabel={`Hint · ${spec.shortLabel}`}
                            targetKind="flame"
                          />
                          <FlameHoverOverlay
                            targetId={`airi-shop-${id}`}
                            disabled={disabled}
                            optInOnly
                          />
                          <div className="relative z-10 flex items-center justify-between gap-1.5 min-w-0 overflow-visible">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold min-w-0 truncate">
                              <Icon
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isPremium
                                    ? `text-[#d8b4fe] ${isDeepBusy ? 'animate-pulse' : ''}`
                                    : isFreeFirst
                                      ? 'text-[#6ee7b7]'
                                      : 'text-[#7dd3fc]'
                                }`}
                              />
                              <span>
                                {isDeepBusy
                                  ? 'Gemini Thinking...'
                                  : isPremium
                                    ? `✦ ${displayLabel}`
                                    : displayLabel}
                              </span>
                              {usedCount > 0 && !isDeepBusy && (
                                <span
                                  data-testid={`airi-shop-count-${id}`}
                                  className="px-1 py-0 rounded text-[9px] font-mono bg-white/[0.10] text-[#bae6fd]"
                                >
                                  ×{usedCount}
                                </span>
                              )}
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold shrink-0 overflow-visible">
                              {isFreeFirst ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] text-[#052e16] bg-[#6ee7b7]">
                                  FREE
                                </span>
                              ) : (
                                <span
                                  className={
                                    canAfford
                                      ? isPremium
                                        ? 'text-[#e9d5ff]'
                                        : 'text-[#bae6fd]'
                                      : 'text-[#fb7185]'
                                  }
                                >
                                  {effectiveCost}
                                </span>
                              )}
                              <LumenIcon
                                variant="price"
                                sealTier={getLumenHintSealTier(id)}
                                size={24}
                                hovered={hoveredShopId === id && !disabled}
                              />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Interactive Pedagogy Recharge Sparks (Zero Dead-End Guessing!) */}
                  {(canStudyFirst || canTraceCharge) && (
                    <div className="pt-2 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-[#8f99ad]">
                        Learn &amp; Recharge Lumen:
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canStudyFirst && onOpenStudyFirst && (
                          <button
                            type="button"
                            data-testid="airi-study-first-btn"
                            data-sfx="custom"
                            onMouseEnter={() => setHoveredShopId('study_first')}
                            onMouseLeave={() => setHoveredShopId((cur) => (cur === 'study_first' ? null : cur))}
                            onFocus={() => setHoveredShopId('study_first')}
                            onBlur={() => setHoveredShopId((cur) => (cur === 'study_first' ? null : cur))}
                            onClick={onOpenStudyFirst}
                            className="relative isolate inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-[10.5px] font-semibold bg-[#34d399]/14 border border-[#34d399]/40 text-[#a7f3d0] cursor-pointer overflow-visible"
                          >
                            <GlowingEffect targetId="airi-study-first-btn" targetLabel="Hint · Study First" targetKind="flame" />
                            <FlameHoverOverlay targetId="airi-study-first-btn" optInOnly />
                            <BookOpen className="w-3 h-3" />
                            {studyFirstRewardAmount > 0 ? (
                              <>
                                <span>Study First &amp; Re-Queue (+{studyFirstRewardAmount}</span>
                                <LumenIcon
                                  variant="reward"
                                  size={14}
                                  phaseOffset={1.3}
                                  hovered={hoveredShopId === 'study_first'}
                                />
                                <span>)</span>
                              </>
                            ) : (
                              <span>Study First &amp; Re-Queue</span>
                            )}
                          </button>
                        )}
                        {canTraceCharge && onToggleTraceCharge && (
                          <button
                            type="button"
                            data-testid="airi-trace-charge-btn"
                            data-sfx="custom"
                            onMouseEnter={() => setHoveredShopId('trace_charge')}
                            onMouseLeave={() => setHoveredShopId((cur) => (cur === 'trace_charge' ? null : cur))}
                            onFocus={() => setHoveredShopId('trace_charge')}
                            onBlur={() => setHoveredShopId((cur) => (cur === 'trace_charge' ? null : cur))}
                            onClick={onToggleTraceCharge}
                            className={`relative isolate inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-[10.5px] font-semibold border cursor-pointer overflow-visible ${
                              traceChargeOpen
                                ? 'bg-[#f5d076]/20 border-[#f5d076]/55 text-[#fef3c7]'
                                : 'bg-white/[0.04] border-white/[0.12] text-[#fde68a]'
                            }`}
                          >
                            <GlowingEffect targetId="airi-trace-charge-btn" targetLabel="Hint · Trace Kanji (+4)" targetKind="flame" />
                            <FlameHoverOverlay targetId="airi-trace-charge-btn" optInOnly />
                            <span>✎ {traceChargeOpen ? 'Close Trace Pad' : 'Trace Kanji (+4'}</span>
                            {!traceChargeOpen && (
                              <>
                                <LumenIcon
                                  variant="reward"
                                  size={14}
                                  phaseOffset={4.7}
                                  hovered={hoveredShopId === 'trace_charge'}
                                />
                                <span>)</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono border ${
                      activeRecallMode
                        ? 'border-[#f5d076]/40 bg-[#f5d076]/12 text-[#fef3c7]'
                        : 'border-[#fb7185]/35 bg-[#fb7185]/10 text-[#fda4af]'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    {activeRecallMode
                      ? 'Active Recall · Hints Paused'
                      : 'Hard Crucible · Lumen Shop Locked'}
                  </span>
                  <span className="text-[10px] font-mono text-[#8f99ad]">
                    {activeRecallMode ? 'Independent memory check' : 'Instant offline telemetry active'}
                  </span>
                </div>
              )}
            </div>
          ) : !resolved && (onRequestHint || onRequestSimpleDeepHint) ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {hintsAllowed ? (
                  <>
                    {onRequestHint && (
                      <button
                        type="button"
                        data-testid="airi-ask-hint-btn"
                        data-sfx="custom"
                        disabled={!canRequestHint || isHintLoading}
                        onClick={() => {
                          setManualMood(null);
                          onRequestHint();
                        }}
                        className={`squircle-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border transition-all cursor-pointer disabled:opacity-45 disabled:cursor-default ${
                          speech?.isLastAttemptStandout && canRequestHint
                            ? 'bg-[#f59e0b]/20 hover:bg-[#f59e0b]/30 border-[#fbbf24]/70 text-white shadow-[0_0_18px_-4px_rgba(245,158,11,0.65)]'
                            : speech?.suggestHint && canRequestHint
                              ? 'bg-[#38bdf8]/22 hover:bg-[#38bdf8]/32 border-[#67e8f9]/70 text-white shadow-[0_0_18px_-4px_rgba(56,189,248,0.68)]'
                              : 'bg-[#38bdf8]/12 hover:bg-[#38bdf8]/22 border-[#38bdf8]/35 text-[#7dd3fc]'
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{isHintLoading ? 'Composing clue...' : nextPromptLabel}</span>
                        <span className="font-mono text-[10px] opacity-80">
                          ({coachingNotes.length}/{maxHints})
                        </span>
                      </button>
                    )}

                    {onRequestSimpleDeepHint && (
                      <button
                        type="button"
                        data-testid="airi-simple-deep-hint-btn"
                        data-sfx="custom"
                        disabled={simpleDeepHintDisabled || deepGeminiLoading}
                        onClick={() => {
                          setManualMood(null);
                          onRequestSimpleDeepHint();
                        }}
                        className="squircle-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border bg-gradient-to-r from-[#a855f7]/20 to-[#38bdf8]/20 hover:from-[#a855f7]/30 hover:to-[#38bdf8]/30 border-[#c084fc]/50 text-[#f3e8ff] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-default"
                      >
                        <Sparkles className={`w-3.5 h-3.5 text-[#d8b4fe] ${deepGeminiLoading ? 'animate-pulse' : ''}`} />
                        <span>{deepGeminiLoading ? 'Gemini Thinking...' : simpleDeepHintLabel}</span>
                      </button>
                    )}

                    {onEliminateNoise && (
                      <button
                        type="button"
                        data-testid="airi-eliminate-noise-btn"
                        data-sfx="custom"
                        disabled={!canEliminateNoise}
                        title="Ask AI.RI to clear 1 to 2 wrong choices and explain why they do not fit"
                        onClick={() => {
                          setManualMood(null);
                          onEliminateNoise();
                        }}
                        className="squircle-btn inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-medium border bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.12] text-[#b4bfd2] hover:text-white transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default"
                      >
                        <EyeOff className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" />
                        <span>
                          {eliminatedCount > 0 ? `Rule out more` : 'Rule out noise'}
                        </span>
                      </button>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono border border-[#fb7185]/35 bg-[#fb7185]/10 text-[#fda4af]">
                    <Lock className="w-3 h-3" />
                    Hard Mode · Coaching Locked
                  </span>
                )}
              </div>

              {/* Quick Recall Tabs so nothing AI.RI said is EVER lost! */}
              {!hideInlineNotes && coachingNotes.length > 1 && onRecallNote && (
                <div className="flex items-center gap-1">
                  {coachingNotes.map((note) => {
                    const isViewing = !isThinking && speech?.enBody === note.hintText;
                    return (
                      <button
                        key={note.step}
                        type="button"
                        data-testid={`airi-recall-step-${note.step}`}
                        data-sfx="custom"
                        title={`Re-read Step ${note.step}: ${note.shortLabel}`}
                        onClick={() => {
                          playSound('uiClick');
                          setManualMood(null);
                          onRecallNote(note);
                        }}
                        className={`px-2 py-1 rounded-[7px] text-[10px] font-mono border transition-colors cursor-pointer ${
                          isViewing
                            ? 'bg-[#38bdf8]/20 border-[#38bdf8]/55 text-white font-semibold'
                            : 'bg-white/[0.04] hover:bg-white/[0.10] border-white/[0.10] text-[#9aa5ba] hover:text-white'
                        }`}
                      >
                        {note.step}·{note.shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Rail Layout: Full-Width Structured Briefing Panel spans 100% under the Chibi + JP Lead Hero Strip — ZERO Dead Vertical Void! */}
      {isRailLayout && !isThinking && speech?.enBody && (
        <div
          key={`rail-body-${reactionNonce}`}
          data-testid="airi-rail-full-briefing"
          className="animate-fade-up"
        >
          {renderStructuredAiriBody(speech.enBody, isLight)}
        </div>
      )}

      {/* Persistent Structured Coaching Notes (Clean, Distinct, Scannable Clue Cards + Shimmer Loading Skeleton!) */}
      {showCoachingCardSection && (
        <div
          data-testid="airi-revealed-hints"
          className="rounded-[12px] border border-[#38bdf8]/22 bg-[#080b12]/90 p-3 space-y-2.5 animate-fade-up"
        >
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="w-3 h-3" />
              AI.RI Coaching Notes ({coachingNotes.length} / {maxHints})
            </span>
          </div>
          <div className="space-y-2">
            {coachingNotes.map((note) => (
              <div
                key={note.step}
                data-testid={`airi-hint-line-${note.step}`}
                className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] px-3 py-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#38bdf8]/12 border border-[#38bdf8]/28 text-[#7dd3fc] font-semibold">
                    Step {note.step} · {note.shortLabel}
                  </span>
                  {note.speech.compoundChip && (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-white/[0.05] border border-white/[0.10] text-[11px] font-[var(--font-jp)] text-white"
                      lang="ja"
                    >
                      <span className="font-semibold">{note.speech.compoundChip.word}</span>
                      {note.speech.compoundChip.reading && (
                        <span className="text-[#7dd3fc] text-[10px]">
                          {note.speech.compoundChip.reading}
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-[1.65] text-[#dce3f0] break-words">
                  {renderWithBoostedKanji(note.hintText)}
                </p>
              </div>
            ))}

            {isHintLoading && thinking?.pendingStep && (
              <div
                data-testid="airi-hint-loading-card"
                className="rounded-[10px] border border-[#38bdf8]/30 bg-[#0b1320]/80 px-3 py-2.5 space-y-2 animate-fade-up"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#38bdf8]/15 border border-[#38bdf8]/35 text-[#7dd3fc] font-semibold">
                    Step {thinking.pendingStep} · {thinking.pendingStepLabel || 'Preparing'}
                  </span>
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="airi-think-dot" />
                    <span className="airi-think-dot" />
                    <span className="airi-think-dot" />
                  </span>
                </div>
                <div className="space-y-1.5" aria-hidden="true">
                  <div className="h-2 w-[90%] rounded-full airi-shimmer-bar" />
                  <div className="h-2 w-[62%] rounded-full airi-shimmer-bar" />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Optional Collapsible 12-Expression Pose Previewer */}
      {poseDrawerOpen && (
        <div
          data-testid="airi-pose-drawer"
          className="pt-2 border-t border-white/[0.08] space-y-1.5 animate-fade-up"
        >
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8994a9]">
            <span>Expression &amp; Voice Preview ({outfitMeta.name}) · Tap any pose to hear mood TTS</span>
            {manualMood && (
              <button
                type="button"
                onClick={() => setManualMood(null)}
                className="text-[#7dd3fc] hover:underline cursor-pointer"
              >
                Back to Live Sync
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {AIRI_MOOD_ORDER.map((m) => {
              const info = AIRI_MOOD_META[m];
              const voiceProfile = AIRI_MOOD_VOICE_MAP[m];
              const active = activeMood === m;
              return (
                <button
                  key={m}
                  type="button"
                  data-testid={`airi-pose-${m}`}
                  data-voice-emotion={voiceProfile.emotion}
                  data-sfx="custom"
                  title={`${info.jpLabel} · Voice mood: ${voiceProfile.styleLabelJp} (click to pose & speak)`}
                  onClick={() => {
                    const nextSeed = poseClickSeed + 1;
                    setPoseClickSeed(nextSeed);
                    setManualMood(m);
                    const sample = pickAiriPoseVoiceLine(m, nextSeed);
                    speakAiriVoice(sample.text, {
                      emotion: sample.emotion,
                      voisonaPresetId: sample.voisonaPresetId,
                      force: true,
                    });
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10px] font-[var(--font-jp)] transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/15 text-white font-semibold'
                      : 'bg-white/[0.04] text-[#8f99ad] hover:text-white hover:bg-white/[0.09]'
                  }`}
                  style={active ? { color: info.accentHex } : undefined}
                  lang="ja"
                >
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        voiceProfile.emotion === 'happy'
                          ? '#68e6b0'
                          : voiceProfile.emotion === 'alert'
                            ? '#fb7185'
                            : voiceProfile.emotion === 'whisper'
                              ? '#c4b5fd'
                              : '#7dd3fc',
                    }}
                  />
                  <span>{info.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
