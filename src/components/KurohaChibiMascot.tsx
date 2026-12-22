import { useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Sparkles } from 'lucide-react';
import {
  CHIBI_STREAK_TARGET,
  ChibiMood,
  SameKanjiStreak,
} from '../data/betaMode2Mock';
import { R2_CDN_BASE_URL } from '../data/characterWorlds/sceneManifest';

const chibiAssetUrl = (fileName: string) => `${R2_CDN_BASE_URL}/chibis/${fileName}`;

const chibiThinkingImg = chibiAssetUrl('chibi_cel_kuroha_thinking.png');
const chibiMoyamoyaImg = chibiAssetUrl('chibi_cel_kuroha_moyamoya.png');
const chibiYoyuuImg = chibiAssetUrl('chibi_cel_kuroha_yoyuu.png');
const chibiDoyaImg = chibiAssetUrl('chibi_cel_kuroha_doya.png');
const chibiSparkleImg = chibiAssetUrl('chibi_cel_kuroha_sparkle.png');
const chibiKurohaExplainImg = chibiAssetUrl('chibi_cel_kuroha_explain.png');
const chibiKurohaKirakiraImg = chibiAssetUrl('chibi_cel_kuroha_kirakira.png');
const shioriThinkingImg = chibiAssetUrl('chibi_cel_shiori_thinking.png');
const shioriPanicImg = chibiAssetUrl('chibi_cel_shiori_panic.png');
const shioriDoyaImg = chibiAssetUrl('chibi_cel_shiori_doya.png');
const shioriBlushImg = chibiAssetUrl('chibi_cel_shiori_blush.png');
const shioriExplainImg = chibiAssetUrl('chibi_cel_shiori_explain.png');
const shioriKirakiraImg = chibiAssetUrl('chibi_cel_shiori_kirakira.png');
const hinaThinkingImg = chibiAssetUrl('chibi_cel_hina_thinking.png');
const hinaFlusteredImg = chibiAssetUrl('chibi_cel_hina_flustered.png');
const hinaPeaceImg = chibiAssetUrl('chibi_cel_hina_peace.png');
const hinaHypeImg = chibiAssetUrl('chibi_cel_hina_hype.png');
const hinaExplainImg = chibiAssetUrl('chibi_cel_hina_explain.png');
const hinaKirakiraImg = chibiAssetUrl('chibi_cel_hina_kirakira.png');

export type { ChibiMood };
export type ChibiSkin = 'kuroha' | 'hina' | 'shiori';

export interface ChibiOverrideBubble {
  jp: string;
  en: string;
  tag?: string;
}

interface ChibiMoodSpec {
  id: ChibiMood;
  jpLabel: string;
  shortLabel: string;
  triggerHint: string;
  lineJp: string;
  lineEn: string;
  image: string;
  animClass: string;
  accentHex: string;
  bubbleBorder: string;
  auraColor: string;
}

export const KUROHA_CHIBI_MOODS: Record<ChibiMood, ChibiMoodSpec> = {
  thinking: {
    id: 'thinking',
    jpLabel: '思考中',
    shortLabel: '思考中',
    triggerHint: 'Starting pose',
    lineJp: 'ふーん…どれかな？',
    lineEn: 'Hmm... which one is it?',
    image: chibiThinkingImg,
    animClass: 'chibi-anim-thinking',
    accentHex: '#e2e8f0',
    bubbleBorder: 'border-white/[0.14]',
    auraColor: 'rgba(244, 63, 94, 0.14)',
  },
  moyamoya: {
    id: 'moyamoya',
    jpLabel: 'モヤモヤ',
    shortLabel: 'モヤモヤ',
    triggerHint: 'Wrong answer',
    lineJp: 'うぅ…ちがうっぽい？',
    lineEn: 'Ugh... not that one?',
    image: chibiMoyamoyaImg,
    animClass: 'chibi-anim-moyamoya',
    accentHex: '#d8b4fe',
    bubbleBorder: 'border-[#a855f7]/45',
    auraColor: 'rgba(168, 85, 247, 0.22)',
  },
  yoyuu: {
    id: 'yoyuu',
    jpLabel: '余裕の笑み',
    shortLabel: '余裕',
    triggerHint: 'Right after a miss',
    lineJp: 'ほらね、できたでしょ。',
    lineEn: 'See? Knew you had it.',
    image: chibiYoyuuImg,
    animClass: 'chibi-anim-yoyuu',
    accentHex: '#68e6b0',
    bubbleBorder: 'border-[#2ec486]/45',
    auraColor: 'rgba(46, 196, 134, 0.18)',
  },
  doya: {
    id: 'doya',
    jpLabel: 'ドヤ顔',
    shortLabel: 'ドヤ顔',
    triggerHint: 'Perfect first try',
    lineJp: 'ふふん、一発じゃん！',
    lineEn: 'Heh, nailed it first try!',
    image: chibiDoyaImg,
    animClass: 'chibi-anim-doya',
    accentHex: '#f5d076',
    bubbleBorder: 'border-[#f5d076]/50',
    auraColor: 'rgba(245, 208, 118, 0.22)',
  },
  sparkle: {
    id: 'sparkle',
    jpLabel: '目を輝かせる',
    shortLabel: 'キラッ',
    triggerHint: 'Same kanji 3× in a row',
    lineJp: 'すごっ！！同じ漢字3連続だ！',
    lineEn: 'Whoa!! Same kanji 3× in a row!',
    image: chibiSparkleImg,
    animClass: 'chibi-anim-sparkle',
    accentHex: '#fda4af',
    bubbleBorder: 'border-[#fb7185]/55',
    auraColor: 'rgba(251, 113, 133, 0.28)',
  },
  explain: {
    id: 'explain',
    jpLabel: '解説中♪',
    shortLabel: '解説',
    triggerHint: 'Whole-word hint stance',
    lineJp: 'ふふ、言葉全体をイメージしてみてくださる？',
    lineEn: 'Heh, picture the whole word in this scene, desu wa♪',
    image: chibiKurohaExplainImg,
    animClass: 'chibi-anim-explain-kuroha',
    accentHex: '#fda4af',
    bubbleBorder: 'border-[#f43f5e]/55',
    auraColor: 'rgba(244, 63, 94, 0.26)',
  },
  kirakira: {
    id: 'kirakira',
    jpLabel: 'きらきら登場★',
    shortLabel: 'きらきら',
    triggerHint: 'Mode 2.5 magical entrance',
    lineJp: 'お呼びかしら？✨ クロハ参上ですわ！',
    lineEn: 'You summoned me? ✨ Kuroha has arrived!',
    image: chibiKurohaKirakiraImg,
    animClass: 'chibi-anim-kirakira-burst',
    accentHex: '#f5d076',
    bubbleBorder: 'border-[#f5d076]/70',
    auraColor: 'rgba(244, 63, 94, 0.34)',
  },
};

export const SHIORI_CHIBI_MOODS: Record<ChibiMood, ChibiMoodSpec> = {
  thinking: {
    id: 'thinking',
    jpLabel: '思考中',
    shortLabel: '思考中',
    triggerHint: 'Starting pose',
    lineJp: 'えっと…たしかこれ…',
    lineEn: 'Um... I think it is this one...',
    image: shioriThinkingImg,
    animClass: 'chibi-anim-thinking',
    accentHex: '#cbd5e1',
    bubbleBorder: 'border-white/[0.14]',
    auraColor: 'rgba(167, 139, 250, 0.16)',
  },
  moyamoya: {
    id: 'moyamoya',
    jpLabel: 'パニック',
    shortLabel: 'パニック',
    triggerHint: 'Wrong answer',
    lineJp: 'ひゃっ！？ち、ちがった…！',
    lineEn: 'Eep?! N-not that one...!',
    image: shioriPanicImg,
    animClass: 'chibi-anim-moyamoya',
    accentHex: '#c4b5fd',
    bubbleBorder: 'border-[#a78bfa]/50',
    auraColor: 'rgba(167, 139, 250, 0.24)',
  },
  yoyuu: {
    id: 'yoyuu',
    jpLabel: '安心',
    shortLabel: 'ドヤッ',
    triggerHint: 'Right after a miss',
    lineJp: 'ふぅ…よかった、合ってた。',
    lineEn: 'Phew... good, that was right.',
    image: shioriDoyaImg,
    animClass: 'chibi-anim-yoyuu',
    accentHex: '#68e6b0',
    bubbleBorder: 'border-[#2ec486]/45',
    auraColor: 'rgba(46, 196, 134, 0.18)',
  },
  doya: {
    id: 'doya',
    jpLabel: 'ドヤッ',
    shortLabel: 'ドヤッ',
    triggerHint: 'Perfect first try',
    lineJp: 'ふふっ…計算どおり。',
    lineEn: 'Heh... just as calculated.',
    image: shioriDoyaImg,
    animClass: 'chibi-anim-doya',
    accentHex: '#f5d076',
    bubbleBorder: 'border-[#f5d076]/50',
    auraColor: 'rgba(245, 208, 118, 0.22)',
  },
  sparkle: {
    id: 'sparkle',
    jpLabel: '照れキラッ',
    shortLabel: '照れキラッ',
    triggerHint: 'Same kanji 3× in a row',
    lineJp: 'うぅ…ほ、ほめすぎ…！',
    lineEn: 'Ugh... y-you are praising me too much...!',
    image: shioriBlushImg,
    animClass: 'chibi-anim-sparkle',
    accentHex: '#f9a8d4',
    bubbleBorder: 'border-[#f472b6]/55',
    auraColor: 'rgba(244, 114, 182, 0.26)',
  },
  explain: {
    id: 'explain',
    jpLabel: '解説モード',
    shortLabel: '解説',
    triggerHint: 'Whole-word hint stance',
    lineJp: 'えっと…単語全体で論理的に見るとね…！',
    lineEn: 'Um... logically speaking, for the whole word...!',
    image: shioriExplainImg,
    animClass: 'chibi-anim-explain-shiori',
    accentHex: '#c4b5fd',
    bubbleBorder: 'border-[#a78bfa]/55',
    auraColor: 'rgba(167, 139, 250, 0.28)',
  },
  kirakira: {
    id: 'kirakira',
    jpLabel: 'きらきら登場★',
    shortLabel: 'きらきら',
    triggerHint: 'Mode 2.5 magical entrance',
    lineJp: 'ひゃっ…呼んだ！？✨ し、栞だよっ！',
    lineEn: 'E-eep, you called?! ✨ S-Shiori is here!',
    image: shioriKirakiraImg,
    animClass: 'chibi-anim-kirakira-burst',
    accentHex: '#d8b4fe',
    bubbleBorder: 'border-[#c084fc]/70',
    auraColor: 'rgba(168, 85, 247, 0.36)',
  },
};

export const HINA_CHIBI_MOODS: Record<ChibiMood, ChibiMoodSpec> = {
  thinking: {
    id: 'thinking',
    jpLabel: '考え中',
    shortLabel: '考え中',
    triggerHint: 'Starting pose',
    lineJp: 'えーっと、どれだっけ？',
    lineEn: 'Hmm, wait—which one was it?',
    image: hinaThinkingImg,
    animClass: 'chibi-anim-thinking',
    accentHex: '#fde68a',
    bubbleBorder: 'border-white/[0.14]',
    auraColor: 'rgba(251, 146, 60, 0.16)',
  },
  moyamoya: {
    id: 'moyamoya',
    jpLabel: 'えっマジ!?',
    shortLabel: 'えっ!?',
    triggerHint: 'Wrong answer',
    lineJp: 'えっ、ちがうの！？やばっ！',
    lineEn: 'Wait, not that one?! Oh no!',
    image: hinaFlusteredImg,
    animClass: 'chibi-anim-moyamoya',
    accentHex: '#fdba74',
    bubbleBorder: 'border-[#fb923c]/50',
    auraColor: 'rgba(251, 146, 60, 0.24)',
  },
  yoyuu: {
    id: 'yoyuu',
    jpLabel: 'ナイス♪',
    shortLabel: 'ピース♪',
    triggerHint: 'Right after a miss',
    lineJp: 'おっ、バッチリじゃん！',
    lineEn: 'Ooh, totally nailed it!',
    image: hinaPeaceImg,
    animClass: 'chibi-anim-yoyuu',
    accentHex: '#68e6b0',
    bubbleBorder: 'border-[#2ec486]/45',
    auraColor: 'rgba(46, 196, 134, 0.18)',
  },
  doya: {
    id: 'doya',
    jpLabel: 'ピース♪',
    shortLabel: 'ピース♪',
    triggerHint: 'Perfect first try',
    lineJp: 'いえーい！一発クリアじゃん♪',
    lineEn: 'Yay! First-try clear!',
    image: hinaPeaceImg,
    animClass: 'chibi-anim-doya',
    accentHex: '#f5d076',
    bubbleBorder: 'border-[#f5d076]/55',
    auraColor: 'rgba(251, 191, 36, 0.24)',
  },
  sparkle: {
    id: 'sparkle',
    jpLabel: '神すぎっ★',
    shortLabel: '神すぎ★',
    triggerHint: 'Same kanji 3× in a row',
    lineJp: 'やばっ！！3連続とか神すぎ！！',
    lineEn: 'No way!! 3 in a row is unreal!!',
    image: hinaHypeImg,
    animClass: 'chibi-anim-sparkle',
    accentHex: '#fcd34d',
    bubbleBorder: 'border-[#fb923c]/60',
    auraColor: 'rgba(251, 146, 60, 0.3)',
  },
  explain: {
    id: 'explain',
    jpLabel: 'ヒントだよ☆',
    shortLabel: '解説',
    triggerHint: 'Whole-word hint stance',
    lineJp: '聞いて聞いて〜！この言葉ってさぁ♪',
    lineEn: 'Listen listen~! So this whole word is basically like♪',
    image: hinaExplainImg,
    animClass: 'chibi-anim-explain-hina',
    accentHex: '#fde68a',
    bubbleBorder: 'border-[#fb923c]/60',
    auraColor: 'rgba(251, 146, 60, 0.28)',
  },
  kirakira: {
    id: 'kirakira',
    jpLabel: 'きらきら登場★',
    shortLabel: 'きらきら',
    triggerHint: 'Mode 2.5 magical entrance',
    lineJp: 'じゃーん☆陽菜ちゃん登場〜っ！✨',
    lineEn: 'Ta-da☆ Hina to the rescue~! ✨',
    image: hinaKirakiraImg,
    animClass: 'chibi-anim-kirakira-burst',
    accentHex: '#fef08a',
    bubbleBorder: 'border-[#fbbf24]/75',
    auraColor: 'rgba(251, 191, 36, 0.36)',
  },
};

const KUROHA_MOOD_ORDER: ChibiMood[] = ['thinking', 'moyamoya', 'yoyuu', 'doya', 'sparkle', 'explain', 'kirakira'];
const HINA_MOOD_ORDER: ChibiMood[] = ['thinking', 'moyamoya', 'doya', 'sparkle', 'explain', 'kirakira'];
const SHIORI_MOOD_ORDER: ChibiMood[] = ['thinking', 'moyamoya', 'doya', 'sparkle', 'explain', 'kirakira'];

const SKIN_META: Record<ChibiSkin, { jpName: string; enName: string; nameColor: string }> = {
  kuroha: { jpName: 'クロハ', enName: 'Kuroha', nameColor: '#f43f5e' },
  hina: { jpName: '陽菜', enName: 'Hina', nameColor: '#fb923c' },
  shiori: { jpName: '栞', enName: 'Shiori', nameColor: '#a78bfa' },
};

interface KurohaChibiMascotProps {
  skin?: ChibiSkin;
  mood: ChibiMood;
  reactionNonce?: number;
  isManualOverride: boolean;
  sameKanjiStreak: SameKanjiStreak | null;
  overrideBubble?: ChibiOverrideBubble | null;
  compactControls?: boolean;
  layout?: 'sidebar' | 'mobile-banner';
  onSelectSkin?: (skin: ChibiSkin) => void;
  onSelectManualMood: (mood: ChibiMood) => void;
  onResetAuto: () => void;
}

/**
 * Frameless floating 2D cel-shaded anime chibi companion rendered directly on
 * the open screen outside the scene illustration — zero card border or box.
 * Supports switching between Kuroha, Hina, and Shiori skins, including Explaining & きらきら Mahou Shoujo poses.
 */
export function KurohaChibiMascot({
  skin = 'kuroha',
  mood,
  reactionNonce = 0,
  isManualOverride,
  sameKanjiStreak,
  overrideBubble = null,
  compactControls = false,
  layout = 'sidebar',
  onSelectSkin,
  onSelectManualMood,
  onResetAuto,
}: KurohaChibiMascotProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const moodMap =
    skin === 'shiori'
      ? SHIORI_CHIBI_MOODS
      : skin === 'hina'
      ? HINA_CHIBI_MOODS
      : KUROHA_CHIBI_MOODS;
  const moodOrder =
    skin === 'shiori'
      ? SHIORI_MOOD_ORDER
      : skin === 'hina'
      ? HINA_MOOD_ORDER
      : KUROHA_MOOD_ORDER;
  const skinMeta = SKIN_META[skin];
  const spec = moodMap[mood];
  const isHotStreak = (sameKanjiStreak?.count ?? 0) >= CHIBI_STREAK_TARGET;

  if (layout === 'mobile-banner') {
    const bubbleJp = overrideBubble ? overrideBubble.jp : `「${spec.lineJp}」`;
    const bubbleEn = overrideBubble ? overrideBubble.en : spec.lineEn;
    return (
      <div
        data-testid="mobile-chibi-banner"
        data-chibi-skin={skin}
        data-chibi-mood={mood}
        className={`lg:hidden w-full rounded-[16px] bg-[#121622]/92 border px-3 py-2.5 shadow-lg shadow-black/35 transition-colors duration-300 ${spec.bubbleBorder}`}
      >
        <button
          type="button"
          onClick={() => setMobileExpanded((v) => !v)}
          aria-expanded={mobileExpanded}
          className="w-full flex items-center gap-3 text-left cursor-pointer"
        >
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0.5 rounded-full blur-md opacity-70"
              style={{ background: spec.auraColor }}
            />
            <img
              key={`mob-${skin}-${mood}-${reactionNonce}`}
              src={spec.image}
              alt={`${skinMeta.enName} chibi — ${spec.jpLabel}`}
              referrerPolicy="no-referrer"
              className={`relative z-10 w-full h-full object-contain ${spec.animClass}`}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="font-[var(--font-jp)] text-[11px] font-bold shrink-0"
                  style={{ color: skinMeta.nameColor }}
                  lang="ja"
                >
                  {skinMeta.jpName}
                </span>
                <span aria-hidden="true" className="text-white/25 text-[10px]">
                  ·
                </span>
                <span
                  className="font-[var(--font-jp)] text-[11px] font-semibold truncate"
                  style={{ color: spec.accentHex }}
                  lang="ja"
                >
                  {spec.jpLabel}
                </span>
              </div>
              {mobileExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#8f99ad] shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#8f99ad] shrink-0" />
              )}
            </div>
            <div
              className={`font-[var(--font-jp)] text-xs text-white leading-snug mt-0.5 ${
                mobileExpanded ? '' : 'line-clamp-1'
              }`}
              lang="ja"
            >
              {bubbleJp}
            </div>
            <div
              className={`text-[11px] text-[#c5cedf] leading-snug mt-0.5 ${
                mobileExpanded ? '' : 'line-clamp-1'
              }`}
            >
              {bubbleEn}
            </div>
            {mobileExpanded && overrideBubble?.tag && (
              <div className="mt-1 text-[10px] font-mono text-[#f5d076]">{overrideBubble.tag}</div>
            )}
          </div>
        </button>

        {mobileExpanded && !compactControls && onSelectSkin && (
          <div className="mt-2.5 pt-2 border-t border-white/[0.07] flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#7c869b]">
              Companion
            </span>
            <div className="inline-flex items-center gap-1 p-0.5 rounded-[9px] bg-white/[0.04] border border-white/[0.08]">
              {(['kuroha', 'hina', 'shiori'] as ChibiSkin[]).map((s) => {
                const active = skin === s;
                const meta = SKIN_META[s];
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectSkin(s)}
                    className={`py-0.5 px-2 rounded-[7px] text-[11px] font-[var(--font-jp)] font-semibold transition-colors cursor-pointer ${
                      active ? 'bg-white/14 text-white' : 'text-[#8f99ad] hover:text-white'
                    }`}
                    style={active ? { color: meta.nameColor } : undefined}
                    lang="ja"
                  >
                    {meta.jpName}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <aside
      data-testid="kuroha-chibi-mascot"
      data-chibi-skin={skin}
      data-chibi-mood={mood}
      data-chibi-reaction-nonce={reactionNonce}
      aria-label={`${skinMeta.enName} chibi mascot companion`}
      className="flex flex-col items-center select-none lg:sticky lg:top-20 lg:pt-8"
    >
      {/* Floating Manga Speech Bubble above Companion */}
      <div
        className={`relative w-full max-w-[210px] rounded-[16px] bg-[#121622]/90 backdrop-blur-md border px-3 py-2 shadow-lg shadow-black/40 transition-colors duration-300 ${spec.bubbleBorder}`}
      >
        <div className="flex items-center justify-between gap-1.5 mb-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="font-[var(--font-jp)] text-[11px] font-bold"
              style={{ color: skinMeta.nameColor }}
              lang="ja"
            >
              {skinMeta.jpName}
            </span>
            <span aria-hidden="true" className="text-white/25 text-[10px]">
              ·
            </span>
            <span
              data-testid="chibi-mood-label"
              className="font-[var(--font-jp)] text-[11px] font-semibold truncate"
              style={{ color: spec.accentHex }}
              lang="ja"
            >
              {spec.jpLabel}
            </span>
          </div>

          {sameKanjiStreak && sameKanjiStreak.count > 0 && (
            <span
              data-testid="chibi-streak-badge"
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold tabular-nums shrink-0 ${
                isHotStreak
                  ? 'bg-[#fb7185]/22 text-[#ffe4e6]'
                  : 'bg-[#f5d076]/16 text-[#fef3c7]'
              }`}
              title={`Consecutive clean solves of 「${sameKanjiStreak.char}」 (${CHIBI_STREAK_TARGET}× triggers special streak reaction)`}
            >
              <Flame
                className={`w-2.5 h-2.5 ${isHotStreak ? 'text-[#fb7185]' : 'text-[#f5d076]'}`}
              />
              <span className="font-[var(--font-kanji)]" lang="ja">
                {sameKanjiStreak.char}
              </span>
              <span>×{sameKanjiStreak.count}</span>
            </span>
          )}
        </div>

        <div className="font-[var(--font-jp)] text-[13px] text-white leading-snug" lang="ja">
          {overrideBubble ? overrideBubble.jp : `「${spec.lineJp}」`}
        </div>
        <div className="text-[11px] text-[#c5cedf] leading-snug mt-1">
          {overrideBubble ? overrideBubble.en : spec.lineEn}
        </div>
        {overrideBubble?.tag && (
          <div className="mt-1 text-[10px] font-mono text-[#f5d076]">{overrideBubble.tag}</div>
        )}

        {/* Speech bubble tail pointing down to chibi */}
        <span
          aria-hidden="true"
          className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-3 h-3 rotate-45 bg-[#121622] border-r border-b border-white/[0.14]"
        />
      </div>

      {/* Frameless Floating Cel-Shaded Chibi Silhouette (NO box, NO border, NO frame — scales with Chibi Size slider!) */}
      <div
        className="relative mt-4 flex items-center justify-center transition-[width,height] duration-200"
        style={{
          width: 'clamp(132px, calc(10.75rem * var(--kurogane-chibi-scale, 1)), 340px)',
          height: 'clamp(132px, calc(10.75rem * var(--kurogane-chibi-scale, 1)), 340px)',
        }}
      >
        {/* Soft ambient air glow (edge-less, strictly atmospheric) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 rounded-full blur-2xl opacity-75 transition-all duration-500"
          style={{ background: spec.auraColor }}
        />

        {/* Mahou Shoujo きらきら Transformation Spinning Starlight Ring */}
        {mood === 'kirakira' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 140 140"
            className="pointer-events-none absolute -inset-3 w-[calc(100%+24px)] h-[calc(100%+24px)] z-0 opacity-90"
          >
            <circle
              cx="70"
              cy="70"
              r="58"
              fill="none"
              stroke={spec.accentHex}
              strokeWidth="1.4"
              strokeDasharray="10 6 3 6"
              strokeOpacity="0.65"
              className="aura-orbit-slow"
            />
            <path
              d="M22 26 L25 34 L33 37 L25 40 L22 48 L19 40 L11 37 L19 34 Z"
              fill="#fef08a"
              className="aura-twinkle"
            />
            <path
              d="M116 20 L118 26 L124 28 L118 30 L116 36 L114 30 L108 28 L114 26 Z"
              fill="#f9a8d4"
              className="aura-twinkle"
            />
            <path
              d="M114 102 L117 110 L125 113 L117 116 L114 124 L111 116 L103 113 L111 110 Z"
              fill="#7dd3fc"
              className="aura-twinkle"
            />
          </svg>
        )}

        <img
          key={`${skin}-${mood}-${reactionNonce}`}
          src={spec.image}
          alt={`${skinMeta.enName} chibi — ${spec.jpLabel} (${spec.triggerHint})`}
          referrerPolicy="no-referrer"
          className={`relative z-10 w-full h-full object-contain pointer-events-none ${spec.animClass}`}
          style={{
            filter:
              'drop-shadow(0 0 1.25px rgba(255, 245, 248, 0.36)) drop-shadow(0 12px 18px rgba(0, 0, 0, 0.68))',
          }}
        />

        {/* Floating Manga SFX Emotes hovering freely beside her head */}
        {mood === 'doya' && (
          <span
            aria-hidden="true"
            className="chibi-emote-drift pointer-events-none absolute z-20 -top-1 -right-2 font-[var(--font-jp)] text-xs font-bold tracking-wider text-[#f5d076] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
          >
            {skin === 'hina' ? 'ピース♪' : 'ドヤッ✦'}
          </span>
        )}
        {mood === 'sparkle' && (
          <>
            <Sparkles
              aria-hidden="true"
              className="chibi-emote-drift pointer-events-none absolute z-20 -top-1 -left-1 w-4 h-4 text-[#f5d076] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
            />
            <span
              aria-hidden="true"
              className="chibi-emote-drift pointer-events-none absolute z-20 -top-1 -right-2 font-[var(--font-jp)] text-xs font-bold text-[#fda4af] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
            >
              {skin === 'shiori' ? '照れっ★' : skin === 'hina' ? '神すぎ★' : 'キラッ★'}
            </span>
          </>
        )}
        {mood === 'explain' && (
          <span
            aria-hidden="true"
            className="chibi-emote-drift pointer-events-none absolute z-20 -top-1 -right-2 font-[var(--font-jp)] text-xs font-bold text-[#fde68a] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
          >
            {skin === 'shiori' ? '解説！' : skin === 'hina' ? 'ポイント☆' : '解説しますわ♪'}
          </span>
        )}
        {mood === 'kirakira' && (
          <>
            <Sparkles
              aria-hidden="true"
              className="chibi-emote-drift pointer-events-none absolute z-20 -top-2 -left-2 w-5 h-5 text-[#fef08a] drop-shadow-[0_2px_8px_rgba(250,204,21,0.9)]"
            />
            <span
              aria-hidden="true"
              className="chibi-emote-drift pointer-events-none absolute z-20 -top-2 -right-3 font-[var(--font-jp)] text-xs font-bold text-[#f9a8d4] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
            >
              きらきら★
            </span>
          </>
        )}
        {mood === 'moyamoya' && (
          <span
            aria-hidden="true"
            className="chibi-emote-drift pointer-events-none absolute z-20 -top-1 -left-3 font-[var(--font-jp)] text-[11px] font-semibold text-[#d8b4fe] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
          >
            {skin === 'shiori' ? 'パニック!!' : skin === 'hina' ? 'えっマジ!?' : 'モヤモヤ…'}
          </span>
        )}
        {mood === 'yoyuu' && (
          <span
            aria-hidden="true"
            className="chibi-emote-drift pointer-events-none absolute z-20 -top-1 -right-1 font-[var(--font-jp)] text-xs font-semibold text-[#68e6b0] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
          >
            {skin === 'shiori' ? '安心♪' : skin === 'hina' ? 'ナイス♪' : '余裕♪'}
          </span>
        )}
      </div>

      {/* Subtle floating ground shadow directly beneath her shoes */}
      <div
        aria-hidden="true"
        className="w-20 h-2 -mt-1.5 rounded-full bg-black/55 blur-[4px] pointer-events-none"
      />

      {/* Minimalist floating skin & pose switcher underneath */}
      {!compactControls && (
      <div className="mt-3.5 w-full max-w-[210px] space-y-2">
        {onSelectSkin && (
          <div
            role="group"
            aria-label="Chibi companion skin"
            className="grid grid-cols-3 gap-1 p-0.5 rounded-[10px] bg-white/[0.04] border border-white/[0.08]"
          >
            {(['kuroha', 'hina', 'shiori'] as ChibiSkin[]).map((s) => {
              const active = skin === s;
              const meta = SKIN_META[s];
              return (
                <button
                  key={s}
                  type="button"
                  data-testid={`chibi-skin-${s}`}
                  aria-pressed={active}
                  title={`${meta.enName} (${meta.jpName}) chibi skin`}
                  onClick={() => onSelectSkin(s)}
                  className={`py-1 px-1.5 rounded-[8px] text-[11px] font-[var(--font-jp)] font-semibold transition-colors cursor-pointer truncate ${
                    active
                      ? 'bg-white/14 text-white'
                      : 'text-[#8f99ad] hover:text-white'
                  }`}
                  style={active ? { color: meta.nameColor } : undefined}
                  lang="ja"
                >
                  {meta.jpName}
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-0.5 text-[10px] font-mono text-[#7c869b]">
            <span className="uppercase tracking-wider">
              {isManualOverride ? 'Test Pose' : 'Live Sync'}
            </span>
            {isManualOverride && (
              <button
                type="button"
                onClick={onResetAuto}
                className="text-[#f5d076] hover:underline cursor-pointer"
              >
                Auto
              </button>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-1">
            {moodOrder.map((m) => {
              const item = moodMap[m];
              const isActive =
                mood === m ||
                ((skin === 'shiori' || skin === 'hina') && mood === 'yoyuu' && m === 'doya');
              return (
                <button
                  key={m}
                  type="button"
                  data-testid={`chibi-btn-${m}`}
                  aria-pressed={isActive}
                  title={`${item.jpLabel} — ${item.triggerHint}`}
                  onClick={() => onSelectManualMood(m)}
                  className={`px-2 py-1 rounded-[8px] text-[11px] font-[var(--font-jp)] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white/14 text-white font-semibold'
                      : 'bg-white/[0.04] text-[#8f99ad] hover:text-white hover:bg-white/[0.09]'
                  }`}
                  style={isActive ? { color: item.accentHex } : undefined}
                  lang="ja"
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      )}
    </aside>
  );
}

