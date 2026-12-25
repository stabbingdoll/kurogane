import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Volume2 } from 'lucide-react';
import { AiriCompanion } from './ui/AiriCompanion';
import { setAiriPreferredOutfit } from '../engine/storage';
import type { AiriSpeechPacket } from '../engine/airiFormula';
import type { PlayerSaveData } from '../types/kanji';
import { speakAiriVoice, stopJapaneseSpeech } from '../utils/japaneseSpeech';
import { getSceneAsset } from '../data/characterWorlds/sceneAssetRegistry';
import type { BetaSceneKey } from '../data/betaMode2Mock';
import type { AiriVoiceEmotion } from '../engine/airiVoiceDirector';

export type LivingProps = { save: PlayerSaveData; update: Dispatch<SetStateAction<PlayerSaveData>> };

export function Audio({
  text,
  label = 'Play Japanese',
  rate,
  emotion = 'normal',
  onPlay,
}: {
  text: string;
  label?: string;
  rate?: number;
  emotion?: AiriVoiceEmotion;
  onPlay?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button
        type="button"
        data-sfx="custom"
        className="lj-audio"
        aria-label={label}
        title={label}
        onClick={() => {
          const ok = speakAiriVoice(text, { force: true, rate, emotion });
          setFailed(!ok);
          if (ok) onPlay?.();
        }}
      >
        <Volume2 size={17} />
        {(onPlay || rate) && <span>{label}</span>}
      </button>
      {failed && <span role="status">Voice unavailable. Use the text version.</span>}
    </>
  );
}

const MATCH_VOICE_LINES = [
  '確認済み。ちゃんと通じるよ。',
  'いいね、自然だよ。',
  '計算通り。悪くないね。',
  'そう、そのまま使えるよ。',
] as const;

const MISS_VOICE_LINES = [
  'そこ、少しズレてるよ。もう一回見て。',
  'ん、形を見直してみて。',
  '焦らなくていいよ。ヒントを確認しよう。',
] as const;

const SUMMARY_VOICE_LINES = [
  'お疲れ様。記録しておいたよ。',
  '確認完了。また時間を空けて確かめようね。',
] as const;

/**
 * Speaks a short, natural Japanese kuudere reaction when Auto-Voice is enabled.
 * Always defaults to crisp NORMAL / HAPPY styles (never ASMR whisper).
 */
export function speakLivingOutcome(kind: 'match' | 'miss' | 'summary', seed = 0): void {
  const idx = Math.abs(seed);
  if (kind === 'summary') {
    speakAiriVoice(SUMMARY_VOICE_LINES[idx % SUMMARY_VOICE_LINES.length], { emotion: 'happy' });
  } else if (kind === 'match') {
    speakAiriVoice(MATCH_VOICE_LINES[idx % MATCH_VOICE_LINES.length], { emotion: 'happy' });
  } else {
    speakAiriVoice(MISS_VOICE_LINES[idx % MISS_VOICE_LINES.length], { emotion: 'normal' });
  }
}

type CoachState = 'guide' | 'match' | 'correct' | 'study' | 'review';
type CoachProps = LivingProps & {
  children: string;
  state?: CoachState;
  badge?: string;
  lead?: string;
  seed?: number;
};

const COACH_PERSONAS: Record<
  CoachState,
  { archetype: AiriSpeechPacket['archetype']; leads: readonly string[] }
> = {
  match: {
    archetype: 'origami',
    leads: ['……確認済み。意味が通じた。', '計算通り。自然な返答だね。', '……悪くない。そのまま使えるよ。'],
  },
  correct: {
    archetype: 'tsukiko',
    leads: ['……そこ、少しズレてますよ。', '焦らなくていい。ここを見直して。', '……形を一つ整えよう。'],
  },
  review: {
    archetype: 'mashiro',
    leads: ['……別の言い方もあるよ。', '記録外の表現だね。例文と比べてみて。'],
  },
  study: {
    archetype: 'kanade',
    leads: ['……まずは形を覚えよう。', '例文を確認して。次は自分で書けるよ。'],
  },
  guide: {
    archetype: 'rei',
    leads: ['……状況をよく見て。', '落ち着いて組み立てよう。', '……言葉の繋がりを意識して。'],
  },
};

export function Coach({ save, update, children, state = 'guide', badge, lead, seed = 0 }: CoachProps) {
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    setNonce((n) => n + 1);
  }, [children, lead, state]);
  useEffect(() => () => stopJapaneseSpeech(), []);

  const matched = state === 'match';
  const persona = COACH_PERSONAS[state];
  const autoLead = persona.leads[Math.abs(seed + children.length) % persona.leads.length];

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
    jpLead: lead ?? autoLead,
    enBody: children.replaceAll('—', ','),
    reactionOutcome:
      matched ? 'correct' : state === 'correct' ? 'wrong' : state === 'study' ? 'hint' : 'neutral',
  };

  return (
    <div className="living-companion">
      <AiriCompanion
        outfit={save.airiMemory?.preferredOutfit ?? 'tactical_operator'}
        onSelectOutfit={(o) => update((prev) => setAiriPreferredOutfit(prev, o))}
        speech={speech}
        reactionNonce={nonce}
        knowledgeBadge={badge}
        hideInlineNotes
      />
    </div>
  );
}

export function Scene({ scene, who, title }: { scene: BetaSceneKey; who: string; title: string }) {
  const asset = getSceneAsset(scene);
  const [failed, setFailed] = useState('');
  return (
    <div className="lj-scene" style={{ background: asset?.fallbackGradient }}>
      {asset && failed !== asset.image ? (
        <img
          src={asset.image}
          alt={who + ' · ' + title}
          onError={() => setFailed(asset.image)}
        />
      ) : (
        <div>
          <b lang="ja">会話</b>
          <span>
            {who} · {title}
          </span>
        </div>
      )}
    </div>
  );
}
