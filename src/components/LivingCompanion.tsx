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
 * Clean standalone arc metadata · 100% decoupled from Mode 2.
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
  return text.replaceAll('\u2014', ',');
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
 * Paired JP <-> EN Bilingual Voice Banks (Single Source of Truth, zero bleached translations).
 */
export interface BilingualAiriLine {
  jp: string;
  en: string;
}

export const MATCH_VOICE_LINES: readonly BilingualAiriLine[] = [
  { jp: '正解。次。', en: 'Correct. Next.' },
  { jp: '確認済み。', en: 'Confirmed.' },
  { jp: '計算通り。', en: 'Right on target.' },
  { jp: '迷いなし。', en: 'No hesitation.' },
  { jp: '一撃。', en: 'Clean hit.' },
  { jp: '鋭いね。', en: 'Sharp.' },
  { jp: '自然だよ。', en: 'That sounds natural.' },
  { jp: 'そのまま使える。', en: 'Usable verbatim.' },
  { jp: '悪くないね。', en: 'Not bad at all.' },
  { jp: '合格。', en: 'Pass.' },
  { jp: '完璧。', en: 'Spotless.' },
  { jp: '誤差ゼロ。', en: 'Zero error.' },
  { jp: 'きれいに入った。', en: 'Landed cleanly.' },
  { jp: '問題なし。', en: 'No issues.' },
  { jp: '的確だね。', en: 'Precise.' },
  { jp: 'うん、合ってる。', en: 'Yes, that is right.' },
  { jp: '見事。', en: 'Well done.' },
  { jp: '……見直した。', en: '...I am mildly impressed.' },
  { jp: '流石だね。', en: 'Sharp as ever.' },
  { jp: 'ブレてない。', en: 'Steady and accurate.' },
  { jp: '記録更新。', en: 'Logged.' },
  { jp: 'いい返答。', en: 'Clean reply.' },
  { jp: 'ちゃんと通じる。', en: 'Comes across cleanly.' },
  { jp: 'その調子。', en: 'Keep that pace.' },
  { jp: '正確だね。', en: 'Exact.' },
  { jp: '予想通り。', en: 'Just as expected.' },
  { jp: 'ばっちり。', en: 'Locked in.' },
  { jp: '仕留めたな。', en: 'Nailed it.' },
];

export const MISS_VOICE_LINES: readonly BilingualAiriLine[] = [
  { jp: '不正解。次。', en: 'Incorrect. Again.' },
  { jp: 'ん、違う。', en: 'Hmm, not quite.' },
  { jp: '甘い。', en: 'Too soft.' },
  { jp: 'そっちじゃない。', en: 'Not that one.' },
  { jp: '惜しい、ズレた。', en: 'Close, slightly off.' },
  { jp: '外れ。戻せ。', en: 'Miss. Reset.' },
  { jp: '形を見ろ。', en: 'Check the shape.' },
  { jp: 'ここ、見直せ。', en: 'Re-check this part.' },
  { jp: '助詞が違う。', en: 'Wrong particle.' },
  { jp: '語順を確認。', en: 'Check the word order.' },
  { jp: '焦りすぎ。', en: 'Too fast.' },
  { jp: '誤差。すぐ直せ。', en: 'Small slip. Fix it.' },
  { jp: 'ううん、別。', en: 'No, a different one.' },
  { jp: 'ちょっとズレた。', en: 'Just a bit off.' },
  { jp: '落ち着いて。', en: 'Stay calm.' },
  { jp: 'もう一歩。', en: 'One step closer.' },
  { jp: 'ヒント見ろ。', en: 'Check the clue.' },
  { jp: '惜しいね。', en: 'Almost had it.' },
  { jp: 'そこじゃない。', en: 'Not that slot.' },
  { jp: '並び、変えろ。', en: 'Swap the order.' },
  { jp: '確認し直せ。', en: 'Double-check it.' },
  { jp: 'ブレーキ。見ろ。', en: 'Slow down. Look.' },
  { jp: '違うみたい。', en: 'Does not fit.' },
  { jp: '待って、逆だ。', en: 'Wait, flipped.' },
  { jp: '切り替えて、次。', en: 'Reset and retry.' },
  { jp: '浅い。もう一回。', en: 'Shallow. Try again.' },
];

export const SUMMARY_VOICE_LINES: readonly BilingualAiriLine[] = [
  { jp: '見事。少し嬉しい。', en: 'Well done. That made me a little glad.' },
  { jp: 'お疲れ。記録した。', en: 'Good work. Progress logged.' },
  { jp: '確認完了。また次。', en: 'Check complete. See you next round.' },
  { jp: '綺麗に締めたね。', en: 'Clean finish.' },
  { jp: '……見直したよ。', en: '...You impressed me.' },
];

export const THINKING_VOICE_LINES: readonly BilingualAiriLine[] = [
  { jp: '確認中。待って。', en: 'Checking your wording...' },
  { jp: '言い回し、見てる。', en: 'Inspecting how your phrasing lands...' },
  { jp: '判定中。少し待て。', en: 'Evaluating now...' },
];

const lastLivingVoiceIdx: Record<'match' | 'miss' | 'summary', number> = {
  match: -1,
  miss: -1,
  summary: -1,
};

/**
 * Speaks a crisp, varied Japanese kuudere reaction when Auto-Voice is enabled,
 * avoiding consecutive repeats and favoring shorter hits.
 */
export function speakLivingOutcome(kind: 'match' | 'miss' | 'summary', seed = 0): void {
  const pool =
    kind === 'summary'
      ? SUMMARY_VOICE_LINES
      : kind === 'match'
        ? MATCH_VOICE_LINES
        : MISS_VOICE_LINES;
  let idx = Math.abs(seed + Math.floor(Math.random() * pool.length)) % pool.length;
  if (idx === lastLivingVoiceIdx[kind] && pool.length > 1) {
    idx = (idx + 1) % pool.length;
  }
  lastLivingVoiceIdx[kind] = idx;
  const line = pool[idx];
  if (kind === 'summary') {
    speakAiriVoice(line.jp, {
      emotion: 'happy',
      voisonaPresetId: idx === 0 || idx === 4 ? 'rare_praise' : 'calm_correct',
    });
  } else if (kind === 'match') {
    speakAiriVoice(line.jp, {
      emotion: 'happy',
      voisonaPresetId: idx === 16 || idx === 17 || idx === 27 ? 'rare_praise' : 'calm_correct',
    });
  } else {
    speakAiriVoice(line.jp, {
      emotion: 'normal',
      voisonaPresetId: idx === 2 || idx === 10 || idx === 25 ? 'deadpan_tease' : 'calm_miss',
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
      { jp: '正解。次。', en: 'Correct. Next.' },
      { jp: '確認済み。', en: 'Confirmed.' },
      { jp: '計算通り。', en: 'Right on target.' },
      { jp: '迷いなし。', en: 'No hesitation.' },
      { jp: '自然だよ。', en: 'Natural.' },
      { jp: 'そのまま使える。', en: 'Usable as-is.' },
      { jp: '合格。', en: 'Pass.' },
      { jp: '完璧。', en: 'Spotless.' },
      { jp: '的確だね。', en: 'Precise.' },
      { jp: '……少し見直した。', en: '...Mildly impressed.' },
      { jp: 'きれいに入った。', en: 'Clean lock.' },
      { jp: '問題なし。', en: 'No issues.' },
    ],
  },
  correct: {
    archetype: 'tsukiko',
    leads: [
      { jp: '不正解。もう一回。', en: 'Incorrect. Once more.' },
      { jp: 'ん、違う。', en: 'Hmm, not quite.' },
      { jp: 'そっちじゃない。', en: 'Not that one.' },
      { jp: '惜しい、ズレた。', en: 'Close, slightly off.' },
      { jp: '形を見て。', en: 'Check the shape.' },
      { jp: 'ここ、見直して。', en: 'Re-check here.' },
      { jp: '助詞を見て。', en: 'Check the particle.' },
      { jp: '語順を確認して。', en: 'Check word order.' },
      { jp: '焦りすぎ。', en: 'Too fast.' },
      { jp: '誤差。すぐ直せる。', en: 'Small slip.' },
      { jp: 'ブレーキ。見て。', en: 'Slow down. Look.' },
      { jp: '並びを変えて。', en: 'Adjust the order.' },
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
    enBody: children.replace(/\s*\u2014\s*/g, ', '),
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
 * Clean, standalone typographic Japanese Setting Card, completely decoupled from Mode 2.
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
