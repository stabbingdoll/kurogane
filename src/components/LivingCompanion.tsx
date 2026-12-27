import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Volume2 } from 'lucide-react';
import { AiriCompanion } from './ui/AiriCompanion';
import { setAiriPreferredOutfit } from '../engine/storage';
import type { AiriSpeechPacket } from '../engine/airiFormula';
import type { PlayerSaveData } from '../types/kanji';
import { speakAiriVoice, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import type { AiriVoiceEmotion } from '../engine/airiVoiceDirector';
import type { Route } from '../data/livingPlans';

export type LivingProps = { save: PlayerSaveData; update: Dispatch<SetStateAction<PlayerSaveData>> };

/**
 * Clean standalone arc metadata — 100% decoupled from Mode 2.
 */
export function formatArcDisplay(arcIndex: number): {
  name: string;
  title: string;
  description: string;
  tierLabel: string;
} {
  if (arcIndex === 1) {
    return {
      name: 'Café & Errands',
      title: '街歩き',
      description: 'Order food & drinks, mention allergies, pay smoothly, and shop with confidence.',
      tierLabel: 'Tier 2 · Daily Life',
    };
  }
  if (arcIndex === 2) {
    return {
      name: 'Everyday Life',
      title: '日常会話',
      description: 'Borrow things, explain symptoms at a clinic, ask for Wi-Fi, and chat naturally.',
      tierLabel: 'Tier 3 · Everyday',
    };
  }
  if (arcIndex === 3) {
    return {
      name: 'Transit & Polite',
      title: '移動と敬語',
      description: 'Navigate trains, check into hotels, make bookings, and master polite Japanese.',
      tierLabel: 'Tier 4 · Polite',
    };
  }
  return {
    name: 'Core Survival',
    title: '基本会話',
    description: 'Start here: introduce yourself, ask prices, shop at konbini, and say where you are.',
    tierLabel: 'Tier 1 · Start Here',
  };
}

export function formatPartnerRole(route: Pick<Route, 'id' | 'who' | 'register'>): string {
  if (route.id === 'ask' || route.id === 'tickets' || route.id === 'lost' || route.id === 'pickup') {
    return 'Station Staff';
  }
  if (route.id === 'drinks' || route.id === 'share' || route.id === 'restaurant_seat' || route.id === 'allergy_food') {
    return 'Café / Dining';
  }
  if (route.id === 'price_ask' || route.id === 'menu_point' || route.id === 'konbini_bag' || route.id === 'pay_method' || route.id === 'shop_size') {
    return 'Shop Clerk';
  }
  if (route.id === 'clinic_symptom') return 'Clinic / Pharmacy';
  if (route.id === 'hotel_checkin' || route.id === 'phone_reserve') return 'Front Desk';
  if (route.id === 'courtesy' || route.id === 'negotiate' || route.id === 'work_confirm' || route.id === 'soft_request') {
    return 'Coordinator';
  }
  if (route.id === 'notice') return 'Notice Board';
  return route.who;
}

/**
 * Keeps copy clean & standalone (defensive safeguard for any legacy text).
 */
export function sanitizeLivingCopy(text: string): string {
  return text.replaceAll('—', ',');
}

export function Audio({
  text,
  label = 'Play Japanese',
  emotion = 'normal',
  compact = false,
  onPlay,
}: {
  text: string;
  label?: string;
  emotion?: AiriVoiceEmotion;
  compact?: boolean;
  onPlay?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button
        type="button"
        data-sfx="custom"
        className={compact ? 'lj-audio lj-mini-btn' : 'lj-audio'}
        aria-label={label}
        title={label}
        onClick={() => {
          const isSentence = /[。、？！?!]/.test(text) || text.trim().length >= 8;
          const ok = speakAiriVoice(text, {
            force: true,
            emotion,
            voisonaPresetId: 'dictionary_crisp',
            speechKind: isSentence ? 'sentence' : 'isolated_vocab',
          });
          setFailed(!ok);
          if (ok) onPlay?.();
        }}
      >
        <Volume2 size={compact ? 13 : 17} />
        {onPlay && <span>{label}</span>}
      </button>
      {failed && <span role="status">Voice unavailable. Use the text version.</span>}
    </>
  );
}

/**
 * Paired JP <-> EN Bilingual Voice Banks (Single Source of Truth — Zero Bleached Translations!).
 */
export interface BilingualAiriLine {
  jp: string;
  en: string;
}

export const MATCH_VOICE_LINES: readonly BilingualAiriLine[] = [
  {
    jp: '正解。予想通りの結果。その調子で、次も進めよう。',
    en: 'Correct. Just the result I expected. Keep that pace and move on to the next one.',
  },
  {
    jp: '確認済み。ちゃんと、通じるよ。',
    en: 'Checked. That comes across cleanly.',
  },
  {
    jp: 'いいね、自然だよ。',
    en: 'Nice, that sounds natural.',
  },
  {
    jp: '計算通り。悪くないね。',
    en: 'Just as calculated. Not bad at all.',
  },
  {
    jp: 'そう、そのまま使えるよ。',
    en: 'Right, you can use that verbatim.',
  },
];

export const MISS_VOICE_LINES: readonly BilingualAiriLine[] = [
  {
    jp: '不正解。問題ない。間違えた箇所が分かったなら、それでいい。次は、きっと合う。',
    en: 'Not quite. No problem; if you see where it slipped, that is enough. Next time it will click.',
  },
  {
    jp: 'そこ、少しズレてるよ。もう一回、見て。',
    en: 'That part is slightly off. Take one more look.',
  },
  {
    jp: 'ん、形を、見直してみて。',
    en: 'Hmm, double-check the shape of the sentence.',
  },
  {
    jp: '焦らなくていいよ。ヒントを、確認しよう。',
    en: 'No need to rush. Let’s check the clue together.',
  },
];

export const SUMMARY_VOICE_LINES: readonly BilingualAiriLine[] = [
  {
    jp: '見事。本当に、よくやった。めったに言わないけれど、今のは、少し嬉しい。',
    en: 'Well done. You really worked hard here. I rarely say this, but that made me a little glad.',
  },
  {
    jp: 'お疲れ様。記録しておいたよ。',
    en: 'Good work. I logged your progress.',
  },
  {
    jp: '確認完了。また時間を空けて、確かめようね。',
    en: 'Check complete. Let’s revisit this after a break to lock it in.',
  },
];

export const THINKING_VOICE_LINES: readonly BilingualAiriLine[] = [
  {
    jp: '……少し待って。表現を確認しているよ。',
    en: 'Hold on a moment. Checking your wording, particles, and register...',
  },
  {
    jp: '……なるほど。言い回し、見てみるね。',
    en: 'I see. Looking closely at how your phrasing lands...',
  },
  {
    jp: '……確認中。焦らなくていいよ。',
    en: 'Checking now. No need to rush...',
  },
];

/**
 * Speaks a short, natural Japanese kuudere reaction when Auto-Voice is enabled.
 * Always routes to VoiSona Ui's calibrated presets (`calm_correct` / `calm_miss` / `rare_praise`).
 */
export function speakLivingOutcome(kind: 'match' | 'miss' | 'summary', seed = 0): void {
  const idx = Math.abs(seed);
  if (kind === 'summary') {
    const line = SUMMARY_VOICE_LINES[idx % SUMMARY_VOICE_LINES.length];
    speakAiriVoice(line.jp, {
      emotion: 'happy',
      voisonaPresetId: idx % SUMMARY_VOICE_LINES.length === 0 ? 'rare_praise' : 'calm_correct',
    });
  } else if (kind === 'match') {
    speakAiriVoice(MATCH_VOICE_LINES[idx % MATCH_VOICE_LINES.length].jp, {
      emotion: 'happy',
      voisonaPresetId: 'calm_correct',
    });
  } else {
    speakAiriVoice(MISS_VOICE_LINES[idx % MISS_VOICE_LINES.length].jp, {
      emotion: 'normal',
      voisonaPresetId: 'calm_miss',
    });
  }
}

type CoachState = 'guide' | 'match' | 'correct' | 'study' | 'review';
type CoachProps = LivingProps & {
  children: string;
  state?: CoachState;
  badge?: string;
  lead?: string;
  /** Optional full spoken JP script wired to the bubble's Repeat Voice button */
  repeatSpeechJp?: string;
  repeatSpeechPresetId?: string;
  seed?: number;
  thinking?: boolean;
};

const COACH_PERSONAS: Record<
  CoachState,
  { archetype: AiriSpeechPacket['archetype']; leads: readonly BilingualAiriLine[] }
> = {
  match: {
    archetype: 'origami',
    leads: [
      { jp: '……確認済み。意味がちゃんと通じたよ。', en: 'Checked. Your meaning came across cleanly.' },
      { jp: '計算通り。自然な返答だね。', en: 'Right on target. That was a natural reply.' },
      { jp: '……悪くない。そのまま使えるよ。', en: 'Not bad at all. You can use that just as it is.' },
    ],
  },
  correct: {
    archetype: 'tsukiko',
    leads: [
      { jp: '……そこ、少しズレてるよ。', en: 'That spot is slightly off.' },
      { jp: '焦らなくていい。ここを見直して。', en: 'No need to rush. Look closely right here.' },
      { jp: '……形を一つ整えよう。', en: 'Let’s tidy up one part of the structure.' },
    ],
  },
  review: {
    archetype: 'mashiro',
    leads: [
      { jp: '……別の言い方もあるよ。', en: 'There is another way to say this too.' },
      { jp: '記録外の表現だね。例文と比べてみて。', en: 'That phrasing is outside the script. Compare it against the example.' },
    ],
  },
  study: {
    archetype: 'kanade',
    leads: [
      { jp: '……まずは形を覚えよう。', en: 'First, let’s get comfortable with the shape.' },
      { jp: '例文を確認して。次は自分で書けるよ。', en: 'Check the example closely. Next time you will write it yourself.' },
    ],
  },
  guide: {
    archetype: 'rei',
    leads: [
      { jp: '……状況をよく見て。', en: 'Look carefully at the situation.' },
      { jp: '落ち着いて組み立てよう。', en: 'Let’s build it calmly piece by piece.' },
      { jp: '……言葉の繋がりを意識して。', en: 'Pay attention to how the pieces link together.' },
    ],
  },
};

export function Coach({
  save,
  update,
  children,
  state = 'guide',
  badge,
  lead,
  repeatSpeechJp,
  repeatSpeechPresetId,
  seed = 0,
  thinking = false,
}: CoachProps) {
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    setNonce((n) => n + 1);
  }, [children, lead, state]);
  useEffect(() => () => stopJapaneseSpeech(), []);

  const matched = state === 'match';
  const persona = COACH_PERSONAS[state];
  const autoPair = persona.leads[Math.abs(seed + children.length) % persona.leads.length];

  const speech: AiriSpeechPacket = {
    mood: matched
      ? 'quiet_approve'
      : state === 'correct'
        ? 'thinking_scan'
        : state === 'review'
          ? 'curious_tilt'
          : state === 'study'
            ? 'gentle_care'
            : 'explain_holo',
    archetype: persona.archetype,
    contextClass: 'steady_climb',
    tag: badge ?? 'Living Japanese',
    jpLead: lead ?? autoPair.jp,
    enBody: children.replace(/\s*—\s*/g, ', '),
    reactionOutcome:
      matched ? 'correct' : state === 'correct' ? 'wrong' : state === 'study' ? 'hint' : 'neutral',
  };

  const activeThink = THINKING_VOICE_LINES[Math.abs(seed) % THINKING_VOICE_LINES.length];

  return (
    <div className="living-companion">
      <AiriCompanion
        outfit={save.airiMemory?.preferredOutfit ?? 'tactical_operator'}
        onSelectOutfit={(o) => update((prev) => setAiriPreferredOutfit(prev, o))}
        speech={speech}
        repeatSpeechJp={repeatSpeechJp}
        repeatSpeechPresetId={repeatSpeechPresetId}
        thinking={
          thinking
            ? {
                active: true,
                event: 'living_evaluate',
                bubbleJp: '……日本語、確認中',
                leadJp: activeThink.jp,
                cueEn: activeThink.en,
                tag: 'Smart Japanese Grader',
              }
            : null
        }
        reactionNonce={nonce}
        knowledgeBadge={badge}
        hideInlineNotes
        layout="rail"
      />
    </div>
  );
}

const SETTING_CARDS: Record<
  string,
  { kanji: string; sub: string; place: string; accent: string }
> = {
  // Tier 1 · Core Survival (8)
  locate: { kanji: '駅前', sub: 'えきまえ', place: 'Station Plaza', accent: '#38bdf8' },
  ask: { kanji: '案内', sub: 'あんない', place: 'Information Gate', accent: '#38bdf8' },
  wait: { kanji: '改札', sub: 'かいさつ', place: 'Ticket Gate', accent: '#38bdf8' },
  greet_name: { kanji: '挨拶', sub: 'あいさつ', place: 'First Greeting', accent: '#34d399' },
  price_ask: { kanji: '売場', sub: 'うりば', place: 'Shop Counter', accent: '#34d399' },
  menu_point: { kanji: '注文', sub: 'ちゅうもん', place: 'Order Counter', accent: '#34d399' },
  konbini_bag: { kanji: '店頭', sub: 'てんとう', place: 'Convenience Store', accent: '#34d399' },
  time_now: { kanji: '営業', sub: 'えいぎょう', place: 'Store Hours', accent: '#38bdf8' },

  // Tier 2 · Café & Errands (10)
  time: { kanji: '時計', sub: 'とけい', place: 'Meeting Clock', accent: '#60a5fa' },
  invite: { kanji: '予定', sub: 'よてい', place: 'Weekend Plan', accent: '#38bdf8' },
  drinks: { kanji: '喫茶', sub: 'きっさ', place: 'Neighborhood Café', accent: '#f59e0b' },
  share: { kanji: '菓子', sub: 'かし', place: 'Bakery Counter', accent: '#fb923c' },
  photos: { kanji: '写真', sub: 'しゃしん', place: 'City Street', accent: '#f59e0b' },
  rain: { kanji: '雨宿', sub: 'あまやど', place: 'Covered Arcade', accent: '#60a5fa' },
  restaurant_seat: { kanji: '食堂', sub: 'しょくどう', place: 'Restaurant Host', accent: '#f59e0b' },
  allergy_food: { kanji: '献立', sub: 'こんだて', place: 'Menu & Preferences', accent: '#fb923c' },
  pay_method: { kanji: '会計', sub: 'かいけい', place: 'Checkout Register', accent: '#f59e0b' },
  shop_size: { kanji: '試着', sub: 'しちゃく', place: 'Apparel Shop', accent: '#fb923c' },

  // Tier 3 · Everyday Life (10)
  arrive: { kanji: '連絡', sub: 'れんらく', place: 'Arrival Text', accent: '#818cf8' },
  delay: { kanji: '電車', sub: 'でんしゃ', place: 'Delayed Rail', accent: '#f59e0b' },
  notice: { kanji: '掲示', sub: 'けいじ', place: 'Notice Board', accent: '#34d399' },
  books: { kanji: '図書', sub: 'としょ', place: 'Study Library', accent: '#c084fc' },
  pens: { kanji: '文具', sub: 'ぶんぐ', place: 'Stationery Shop', accent: '#a78bfa' },
  charge: { kanji: '充電', sub: 'じゅうでん', place: 'Desk Corner', accent: '#c084fc' },
  laundry: { kanji: '洗濯', sub: 'せんたく', place: 'Coin Laundromat', accent: '#818cf8' },
  clinic_symptom: { kanji: '薬局', sub: 'やっきょく', place: 'Clinic & Pharmacy', accent: '#c084fc' },
  wifi_seat: { kanji: '電源', sub: 'でんげん', place: 'Work Café', accent: '#818cf8' },
  small_talk: { kanji: '週末', sub: 'しゅうまつ', place: 'Casual Break', accent: '#a78bfa' },

  // Tier 4 · Transit & Polite (10)
  courtesy: { kanji: '敬語', sub: 'けいご', place: 'Polite Reply', accent: '#c084fc' },
  negotiate: { kanji: '相談', sub: 'そうだん', place: 'Schedule Shift', accent: '#c084fc' },
  tickets: { kanji: '切符', sub: 'きっぷ', place: 'Ticket Counter', accent: '#fb7185' },
  transferTrain: { kanji: '乗換', sub: 'のりかえ', place: 'Transit Board', accent: '#fb7185' },
  lost: { kanji: '窓口', sub: 'まどぐち', place: 'Lost & Found Desk', accent: '#f43f5e' },
  pickup: { kanji: '受取', sub: 'うけとり', place: 'Station Office', accent: '#fb7185' },
  hotel_checkin: { kanji: '宿泊', sub: 'しゅくはく', place: 'Hotel Front Desk', accent: '#fb7185' },
  phone_reserve: { kanji: '予約', sub: 'よやく', place: 'Phone Booking', accent: '#f43f5e' },
  work_confirm: { kanji: '報告', sub: 'ほうこく', place: 'Team Check-in', accent: '#c084fc' },
  soft_request: { kanji: '依頼', sub: 'いらい', place: 'Polite Favor', accent: '#f43f5e' },

  // Tier 3 · Social Fluency (+5)
  share_opinion: { kanji: '意見', sub: 'いけん', place: 'Draft Review', accent: '#818cf8' },
  hearsay_impression: { kanji: '評判', sub: 'ひょうばん', place: 'Weather & Buzz', accent: '#38bdf8' },
  try_and_prep: { kanji: '準備', sub: 'じゅんび', place: 'Ahead of Time', accent: '#34d399' },
  regret_slip: { kanji: '遺失', sub: 'いしつ', place: 'Forgotten Item', accent: '#f59e0b' },
  favor_gratitude: { kanji: '感謝', sub: 'かんしゃ', place: 'Favors & Thanks', accent: '#a78bfa' },

  // Tier 3 · Media & Culture (+6)
  news_headline: { kanji: '経済', sub: 'けいざい', place: 'News Headline', accent: '#f59e0b' },
  anime_review: { kanji: '余韻', sub: 'よいん', place: 'Film & Anime Critique', accent: '#c084fc' },
  transit_alert: { kanji: '運行', sub: 'うんこう', place: 'Transit Alert', accent: '#fb7185' },
  sns_reply: { kanji: '投稿', sub: 'とうこう', place: 'Timeline Reply', accent: '#38bdf8' },
  article_summary: { kanji: '要約', sub: 'ようやく', place: 'Article Digest', accent: '#34d399' },
  compare_reviews: { kanji: '比較', sub: 'ひかく', place: 'Reviews & Trade-offs', accent: '#60a5fa' },

  // Tier 4 · Register & Workplace (+5)
  formal_cause: { kanji: '延期', sub: 'えんき', place: 'Official Notice', accent: '#f59e0b' },
  reschedule_polite: { kanji: '調整', sub: 'ちょうせい', place: 'Polite Reschedule', accent: '#c084fc' },
  gentle_doublecheck: { kanji: '確認', sub: 'かくにん', place: 'Final Check', accent: '#34d399' },
  keigo_workplace: { kanji: '敬意', sub: 'けいい', place: 'Client Correspondence', accent: '#fb7185' },
  formal_closing: { kanji: '結語', sub: 'けつご', place: 'Email Closing', accent: '#818cf8' },

  // Tier 4 · Advanced Nuance (+6)
  diplomatic_disagree: { kanji: '観点', sub: 'かんてん', place: 'Balanced Debate', accent: '#f43f5e' },
  subtle_unease: { kanji: '言語', sub: 'げんご', place: 'Nuance Critique', accent: '#c084fc' },
  weigh_tradeoffs: { kanji: '判断', sub: 'はんだん', place: 'Priority Call', accent: '#f59e0b' },
  inner_growth: { kanji: '葛藤', sub: 'かっとう', place: 'Growth Reflection', accent: '#34d399' },
  explain_context: { kanji: '経緯', sub: 'けいい', place: 'Delicate Handover', accent: '#60a5fa' },
  reframe_paraphrase: { kanji: '核心', sub: 'かくしん', place: 'Clear Reframing', accent: '#38bdf8' },
};

/**
 * Clean, standalone typographic Japanese Setting Card — completely decoupled from Mode 2.
 */
export function Scene({
  routeId,
  title,
  register,
}: {
  routeId?: string;
  who?: string;
  title: string;
  register?: string;
}) {
  const card = (routeId && SETTING_CARDS[routeId]) || {
    kanji: '会話',
    sub: 'かいわ',
    place: 'Daily Scene',
    accent: '#38bdf8',
  };
  return (
    <div
      className="lj-setting-card"
      data-testid="living-setting-card"
      style={{ '--setting-accent': card.accent } as React.CSSProperties}
    >
      <div className="lj-setting-glyph" lang="ja">
        <span>{card.kanji}</span>
        <small>{card.sub}</small>
      </div>
      <div className="lj-setting-meta">
        <span className="lj-setting-place">{card.place}</span>
        <strong>{title}</strong>
        {register && <small>{register}</small>}
      </div>
    </div>
  );
}
