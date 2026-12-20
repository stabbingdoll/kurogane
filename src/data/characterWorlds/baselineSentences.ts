/**
 * =============================================================================
 * MODE 2.0 TIER 1 BASELINE SENTENCE ENGINE (APPROACHABLE N5/N4 ENTRY)
 * =============================================================================
 *
 * Generates concise, natural Tier 1 entry sentences for new or recovering kanji
 * before the adaptive engine escalates players to full Tier 2 VN dialogue in
 * `src/data/characterWorlds/sentenceLibrary.ts`.
 *
 * EXTENDING LATER:
 * Append a new `BaselinePair` to any POS/heroine bank below using `T(...)`,
 * `P(...)`, `TARGET(chunk)`, and `PUNCT(...)`. Every generated sentence is
 * automatically validated against `SCENE_VISUAL_AUDIT` (`sceneKey: null` if
 * no matching artwork exists).
 */
import { BetaSentenceToken, BetaSentenceVariant } from '../betaMode2Mock';
import { StarterCharacterId } from './sceneManifest';
import { checkSentenceSceneContradictions, SceneVisualAuditEntry } from './sceneVisualAudit';
import {
  formatEnglishGerund,
  inferSemanticBucket,
  inferWordPos,
  SentenceTargetInput,
  WordTokensFactory,
} from './sentenceLibrary';

function formatEnglishAdj(meaning: string): string {
  return meaning.split(/[;,/]/)[0]?.trim().toLowerCase() || meaning.trim().toLowerCase();
}

function formatEnglishNoun(meaning: string): string {
  const base = meaning.split(/[;,/]/)[0]?.trim() || meaning.trim();
  return base.replace(/^to\s+/i, '').toLowerCase();
}

type BaselineSlot =
  | { kind: 'target'; chunk: number }
  | {
      kind: 'tok';
      text: string;
      reading: string;
      romaji: string;
      gloss: string;
      chunk: number;
      p?: boolean;
      punct?: boolean;
    };

const T = (
  text: string,
  reading: string,
  romaji: string,
  gloss: string,
  chunk: number
): BaselineSlot => ({ kind: 'tok', text, reading, romaji, gloss, chunk });

const P = (text: string, romaji: string, gloss: string, chunk: number): BaselineSlot => ({
  kind: 'tok',
  text,
  reading: text,
  romaji,
  gloss,
  chunk,
  p: true,
});

const PUNCT = (text: string, chunk: number): BaselineSlot => ({
  kind: 'tok',
  text,
  reading: text,
  romaji: '',
  gloss: '',
  chunk,
  punct: true,
});

const TARGET = (chunk: number): BaselineSlot => ({ kind: 'target', chunk });

interface BaselinePair {
  id: string;
  casualTokens: BaselineSlot[];
  politeTokens: BaselineSlot[];
  casualEn: (meaning: string) => string;
  politeEn: (meaning: string) => string;
}

function materialize(
  slots: BaselineSlot[],
  wordTokens: WordTokensFactory
): { tokens: BetaSentenceToken[]; fullNative: string; fullHiragana: string } {
  const tokens: BetaSentenceToken[] = [];
  for (const s of slots) {
    if (s.kind === 'target') {
      tokens.push(...wordTokens(s.chunk));
    } else {
      tokens.push({
        kanjiForm: s.text,
        hiragana: s.reading,
        romaji: s.romaji,
        gloss: s.gloss,
        chunk: s.chunk,
        isParticle: s.p,
        isPunct: s.punct,
      });
    }
  }
  return {
    tokens,
    fullNative: tokens.map((t) => t.kanjiForm).join(''),
    fullHiragana: tokens.map((t) => t.hiragana || t.kanjiForm).join(''),
  };
}

function buildBaselinePair(
  characterId: StarterCharacterId,
  bucket: ReturnType<typeof inferSemanticBucket>,
  pos: ReturnType<typeof inferWordPos>,
  variantIdx: number
): BaselinePair {
  if (characterId === 'kuroha') {
    if (pos === 'i_adj') {
      return {
        id: 'base-kuroha-iadj',
        casualTokens: [T('とても', 'とても', 'totemo', 'very', 0), TARGET(0), T('わね', 'わね', 'wa ne', 'isn’t it', 1), PUNCT('。', 1)],
        politeTokens: [T('とても', 'とても', 'totemo', 'very', 0), TARGET(0), T('ですね', 'ですね', 'desu ne', 'is (polite)', 1), PUNCT('。', 1)],
        casualEn: (m) => `It is very ${formatEnglishAdj(m)}, isn’t it?`,
        politeEn: (m) => `It really is quite ${formatEnglishAdj(m)}.`,
      };
    }
    if (pos === 'na_adj') {
      return {
        id: 'base-kuroha-naadj',
        casualTokens: [T('とても', 'とても', 'totemo', 'very', 0), TARGET(0), T('ね', 'ね', 'ne', 'isn’t it', 1), PUNCT('。', 1)],
        politeTokens: [T('とても', 'とても', 'totemo', 'very', 0), TARGET(0), T('ですね', 'ですね', 'desu ne', 'is (polite)', 1), PUNCT('。', 1)],
        casualEn: (m) => `How ${formatEnglishAdj(m)} it is.`,
        politeEn: (m) => `It is very ${formatEnglishAdj(m)}.`,
      };
    }
    if (pos === 'verb') {
      if (bucket === 'verb_state') {
        return {
          id: 'base-kuroha-vstate',
          casualTokens: [T('きれいに', 'きれいに', 'kirei ni', 'neatly', 0), TARGET(0), T('のね', 'のね', 'no ne', 'doesn’t it', 1), PUNCT('。', 1)],
          politeTokens: [T('きれいに', 'きれいに', 'kirei ni', 'neatly', 0), TARGET(0), T('のですね', 'のですね', 'no desu ne', 'does (polite)', 1), PUNCT('。', 1)],
          casualEn: (m) => `Seeing it ${formatEnglishGerund(m)} is so nice.`,
          politeEn: (m) => `It looks lovely ${formatEnglishGerund(m)}.`,
        };
      }
      return {
        id: 'base-kuroha-vact',
        casualTokens: [T('ゆっくり', 'ゆっくり', 'yukkuri', 'calmly', 0), TARGET(0), T('わ', 'わ', 'wa', 'assertion', 1), PUNCT('。', 1)],
        politeTokens: [T('ゆっくり', 'ゆっくり', 'yukkuri', 'calmly', 0), TARGET(0), T('つもりです', 'つもりです', 'tsumori desu', 'plan to', 1), PUNCT('。', 1)],
        casualEn: (m) => `I am going to take my time ${formatEnglishGerund(m)}.`,
        politeEn: (m) => `I intend to take my time ${formatEnglishGerund(m)}.`,
      };
    }
    if (pos === 'time') {
      return {
        id: 'base-kuroha-time',
        casualTokens: [TARGET(0), P('は', 'wa', 'topic', 0), T('静か', 'しずか', 'shizuka', 'quiet', 1), T('ね', 'ね', 'ne', 'isn’t it', 1), PUNCT('。', 1)],
        politeTokens: [TARGET(0), P('は', 'wa', 'topic', 0), T('静かです', 'しずかです', 'shizuka desu', 'is quiet', 1), PUNCT('。', 1)],
        casualEn: (m) => `${formatEnglishNoun(m)} is so peaceful.`,
        politeEn: (m) => `It is very quiet during ${formatEnglishNoun(m)}.`,
      };
    }
    if (bucket === 'food_drink') {
      return {
        id: 'base-kuroha-food',
        casualTokens: [T('この', 'この', 'kono', 'this', 0), TARGET(0), P('は', 'wa', 'topic', 0), T('おいしいわ', 'おいしいわ', 'oishii wa', 'is delicious', 1), PUNCT('。', 1)],
        politeTokens: [T('この', 'この', 'kono', 'this', 0), TARGET(0), P('は', 'wa', 'topic', 0), T('おいしいです', 'おいしいです', 'oishii desu', 'is delicious', 1), PUNCT('。', 1)],
        casualEn: (m) => `This ${formatEnglishNoun(m)} is delicious.`,
        politeEn: (m) => `This ${formatEnglishNoun(m)} tastes wonderful.`,
      };
    }
    if (bucket === 'action_suru') {
      return {
        id: 'base-kuroha-suru',
        casualTokens: [T('毎日', 'まいにち', 'mainichi', 'every day', 0), TARGET(1), P('を', 'o', 'object', 1), T('するわ', 'するわ', 'suru wa', 'do', 1), PUNCT('。', 1)],
        politeTokens: [T('毎日', 'まいにち', 'mainichi', 'every day', 0), TARGET(1), P('を', 'o', 'object', 1), T('します', 'します', 'shimasu', 'do (polite)', 1), PUNCT('。', 1)],
        casualEn: (m) => `I make time for ${formatEnglishNoun(m)} every day.`,
        politeEn: (m) => `I do ${formatEnglishNoun(m)} every day.`,
      };
    }
    if (variantIdx % 2 === 1) {
      return {
        id: 'base-kuroha-noun-2',
        casualTokens: [T('その', 'その', 'sono', 'that', 0), TARGET(0), P('は', 'wa', 'topic', 0), T('大切', 'たいせつ', 'taisetsu', 'important', 1), T('ね', 'ね', 'ne', 'isn’t it', 1), PUNCT('。', 1)],
        politeTokens: [T('その', 'その', 'sono', 'that', 0), TARGET(0), P('は', 'wa', 'topic', 0), T('大切です', 'たいせつです', 'taisetsu desu', 'is important', 1), PUNCT('。', 1)],
        casualEn: (m) => `That ${formatEnglishNoun(m)} matters a lot.`,
        politeEn: (m) => `That ${formatEnglishNoun(m)} is very important.`,
      };
    }
    return {
      id: 'base-kuroha-noun-1',
      casualTokens: [T('この', 'この', 'kono', 'this', 0), TARGET(0), P('が', 'ga', 'subject', 0), T('好きよ', 'すきよ', 'suki yo', 'like', 1), PUNCT('。', 1)],
      politeTokens: [T('この', 'この', 'kono', 'this', 0), TARGET(0), P('が', 'ga', 'subject', 0), T('好きです', 'すきです', 'suki desu', 'like (polite)', 1), PUNCT('。', 1)],
      casualEn: (m) => `I really like this ${formatEnglishNoun(m)}.`,
      politeEn: (m) => `I am fond of this ${formatEnglishNoun(m)}.`,
    };
  }

  if (characterId === 'hina') {
    if (pos === 'i_adj') {
      return {
        id: 'base-hina-iadj',
        casualTokens: [T('これ', 'これ', 'kore', 'this', 0), PUNCT('、', 0), TARGET(1), T('よ', 'よ', 'yo', 'emphasis', 1), PUNCT('！', 1)],
        politeTokens: [T('これ', 'これ', 'kore', 'this', 0), PUNCT('、', 0), TARGET(1), T('ですね', 'ですね', 'desu ne', 'is (polite)', 1), PUNCT('！', 1)],
        casualEn: (m) => `This is so ${formatEnglishAdj(m)}!`,
        politeEn: (m) => `This is really ${formatEnglishAdj(m)}!`,
      };
    }
    if (pos === 'na_adj') {
      return {
        id: 'base-hina-naadj',
        casualTokens: [T('すごく', 'すごく', 'sugoku', 'super', 0), TARGET(0), T('だよ', 'だよ', 'da yo', 'is', 1), PUNCT('！', 1)],
        politeTokens: [T('とても', 'とても', 'totemo', 'very', 0), TARGET(0), T('ですね', 'ですね', 'desu ne', 'is (polite)', 1), PUNCT('！', 1)],
        casualEn: (m) => `It’s super ${formatEnglishAdj(m)}!`,
        politeEn: (m) => `It’s really ${formatEnglishAdj(m)}!`,
      };
    }
    if (pos === 'verb') {
      if (bucket === 'verb_state') {
        return {
          id: 'base-hina-vstate',
          casualTokens: [T('すごく', 'すごく', 'sugoku', 'super', 0), TARGET(0), T('ね', 'ね', 'ne', 'right', 1), PUNCT('！', 1)],
          politeTokens: [T('とても', 'とても', 'totemo', 'very', 0), TARGET(0), T('ですね', 'ですね', 'desu ne', 'right (polite)', 1), PUNCT('！', 1)],
          casualEn: (m) => `It’s really ${formatEnglishGerund(m)}!`,
          politeEn: (m) => `It really stands out ${formatEnglishGerund(m)}!`,
        };
      }
      return {
        id: 'base-hina-vact',
        casualTokens: [T('今から', 'いまから', 'ima kara', 'right now', 0), TARGET(1), T('よ', 'よ', 'yo', 'assertion', 1), PUNCT('！', 1)],
        politeTokens: [T('今から', 'いまから', 'ima kara', 'right now', 0), TARGET(1), T('つもりです', 'つもりです', 'tsumori desu', 'plan to', 1), PUNCT('！', 1)],
        casualEn: (m) => `I’m about to start ${formatEnglishGerund(m)}!`,
        politeEn: (m) => `I’m planning on ${formatEnglishGerund(m)} right now!`,
      };
    }
    if (pos === 'time') {
      return {
        id: 'base-hina-time',
        casualTokens: [TARGET(0), P('に', 'ni', 'at', 0), T('会おうよ', 'あおうよ', 'aou yo', 'let’s meet', 1), PUNCT('！', 1)],
        politeTokens: [TARGET(0), P('に', 'ni', 'at', 0), T('会いましょう', 'あいましょう', 'aimashou', 'let’s meet', 1), PUNCT('！', 1)],
        casualEn: (m) => `Let’s meet up at ${formatEnglishNoun(m)}!`,
        politeEn: (m) => `Let’s meet during ${formatEnglishNoun(m)}!`,
      };
    }
    if (bucket === 'food_drink') {
      return {
        id: 'base-hina-food',
        casualTokens: [T('この', 'この', 'kono', 'this', 0), TARGET(0), PUNCT('、', 0), T('おいしいよ', 'おいしいよ', 'oishii yo', 'is tasty', 1), PUNCT('！', 1)],
        politeTokens: [T('この', 'この', 'kono', 'this', 0), TARGET(0), PUNCT('、', 0), T('おいしいです', 'おいしいです', 'oishii desu', 'is tasty', 1), PUNCT('！', 1)],
        casualEn: (m) => `This ${formatEnglishNoun(m)} is so good!`,
        politeEn: (m) => `This ${formatEnglishNoun(m)} is delicious!`,
      };
    }
    if (bucket === 'action_suru') {
      return {
        id: 'base-hina-suru',
        casualTokens: [T('みんなで', 'みんなで', 'minna de', 'together', 0), TARGET(1), P('を', 'o', 'object', 1), T('するよ', 'するよ', 'suru yo', 'do', 1), PUNCT('！', 1)],
        politeTokens: [T('みんなで', 'みんなで', 'minna de', 'together', 0), TARGET(1), P('を', 'o', 'object', 1), T('します', 'します', 'shimasu', 'do (polite)', 1), PUNCT('！', 1)],
        casualEn: (m) => `We’re doing ${formatEnglishNoun(m)} together!`,
        politeEn: (m) => `We will do ${formatEnglishNoun(m)} together!`,
      };
    }
    if (variantIdx % 2 === 1) {
      return {
        id: 'base-hina-noun-2',
        casualTokens: [T('その', 'その', 'sono', 'that', 0), TARGET(0), PUNCT('、', 0), T('好きだよ', 'すきだよ', 'suki da yo', 'love it', 1), PUNCT('！', 1)],
        politeTokens: [T('その', 'その', 'sono', 'that', 0), TARGET(0), PUNCT('、', 0), T('好きです', 'すきです', 'suki desu', 'like it', 1), PUNCT('！', 1)],
        casualEn: (m) => `I love that ${formatEnglishNoun(m)}!`,
        politeEn: (m) => `I really like that ${formatEnglishNoun(m)}!`,
      };
    }
    return {
      id: 'base-hina-noun-1',
      casualTokens: [T('その', 'その', 'sono', 'that', 0), TARGET(0), PUNCT('、', 0), T('いいね', 'いいね', 'ii ne', 'is awesome', 1), PUNCT('！', 1)],
      politeTokens: [T('その', 'その', 'sono', 'that', 0), TARGET(0), PUNCT('、', 0), T('いいですね', 'いいですね', 'ii desu ne', 'is nice', 1), PUNCT('！', 1)],
      casualEn: (m) => `That ${formatEnglishNoun(m)} is awesome!`,
      politeEn: (m) => `That ${formatEnglishNoun(m)} is really nice!`,
    };
  }

  // SHIORI (concise, quiet N5/N4)
  if (pos === 'i_adj') {
    return {
      id: 'base-shiori-iadj',
      casualTokens: [T('これ', 'これ', 'kore', 'this', 0), PUNCT('、', 0), TARGET(1), T('ね', 'ね', 'ne', 'isn’t it', 1), PUNCT('。', 1)],
      politeTokens: [T('これ', 'これ', 'kore', 'this', 0), PUNCT('、', 0), TARGET(1), T('ですね', 'ですね', 'desu ne', 'is (polite)', 1), PUNCT('。', 1)],
      casualEn: (m) => `This is ${formatEnglishAdj(m)}.`,
      politeEn: (m) => `This is quite ${formatEnglishAdj(m)}.`,
    };
  }
  if (pos === 'na_adj') {
    return {
      id: 'base-shiori-naadj',
      casualTokens: [T('けっこう', 'けっこう', 'kekkou', 'pretty', 0), TARGET(0), T('だね', 'だね', 'da ne', 'is', 1), PUNCT('。', 1)],
      politeTokens: [T('とても', 'とても', 'totemo', 'very', 0), TARGET(0), T('ですね', 'ですね', 'desu ne', 'is (polite)', 1), PUNCT('。', 1)],
      casualEn: (m) => `It’s pretty ${formatEnglishAdj(m)}.`,
      politeEn: (m) => `It is very ${formatEnglishAdj(m)}.`,
    };
  }
  if (pos === 'verb') {
    if (bucket === 'verb_state') {
      return {
        id: 'base-shiori-vstate',
        casualTokens: [T('ちゃんと', 'ちゃんと', 'chanto', 'properly', 0), TARGET(0), T('ね', 'ね', 'ne', 'right', 1), PUNCT('。', 1)],
        politeTokens: [T('ちゃんと', 'ちゃんと', 'chanto', 'properly', 0), TARGET(0), T('のですね', 'のですね', 'no desu ne', 'does (polite)', 1), PUNCT('。', 1)],
        casualEn: (m) => `It’s properly ${formatEnglishGerund(m)}.`,
        politeEn: (m) => `It really works ${formatEnglishGerund(m)}.`,
      };
    }
    return {
      id: 'base-shiori-vact',
      casualTokens: [T('ひとりで', 'ひとりで', 'hitori de', 'by myself', 0), TARGET(1), T('よ', 'よ', 'yo', 'assertion', 1), PUNCT('。', 1)],
      politeTokens: [T('ひとりで', 'ひとりで', 'hitori de', 'by myself', 0), TARGET(1), T('つもりです', 'つもりです', 'tsumori desu', 'plan to', 1), PUNCT('。', 1)],
      casualEn: (m) => `I’m ${formatEnglishGerund(m)} on my own.`,
      politeEn: (m) => `I plan on ${formatEnglishGerund(m)} by myself.`,
    };
  }
  if (pos === 'time') {
    return {
      id: 'base-shiori-time',
      casualTokens: [TARGET(0), P('が', 'ga', 'subject', 0), T('好き', 'すき', 'suki', 'like', 1), PUNCT('。', 1)],
      politeTokens: [TARGET(0), P('が', 'ga', 'subject', 0), T('好きです', 'すきです', 'suki desu', 'like (polite)', 1), PUNCT('。', 1)],
      casualEn: (m) => `I like ${formatEnglishNoun(m)}.`,
      politeEn: (m) => `I really like ${formatEnglishNoun(m)}.`,
    };
  }
  if (bucket === 'food_drink') {
    return {
      id: 'base-shiori-food',
      casualTokens: [T('この', 'この', 'kono', 'this', 0), TARGET(0), PUNCT('、', 0), T('おいしい', 'おいしい', 'oishii', 'is tasty', 1), PUNCT('。', 1)],
      politeTokens: [T('この', 'この', 'kono', 'this', 0), TARGET(0), PUNCT('、', 0), T('おいしいです', 'おいしいです', 'oishii desu', 'is tasty', 1), PUNCT('。', 1)],
      casualEn: (m) => `This ${formatEnglishNoun(m)} is good.`,
      politeEn: (m) => `This ${formatEnglishNoun(m)} tastes good.`,
    };
  }
  if (bucket === 'action_suru') {
    return {
      id: 'base-shiori-suru',
      casualTokens: [T('あとで', 'あとで', 'ato de', 'later', 0), TARGET(1), P('を', 'o', 'object', 1), T('するよ', 'するよ', 'suru yo', 'do', 1), PUNCT('。', 1)],
      politeTokens: [T('あとで', 'あとで', 'ato de', 'later', 0), TARGET(1), P('を', 'o', 'object', 1), T('します', 'します', 'shimasu', 'do (polite)', 1), PUNCT('。', 1)],
      casualEn: (m) => `I’ll handle ${formatEnglishNoun(m)} later.`,
      politeEn: (m) => `I will do ${formatEnglishNoun(m)} later.`,
    };
  }
  if (variantIdx % 2 === 1) {
    return {
      id: 'base-shiori-noun-2',
      casualTokens: [T('今', 'いま', 'ima', 'now', 0), PUNCT('、', 0), TARGET(1), P('を', 'o', 'object', 1), T('見てる', 'みてる', 'miteru', 'checking', 1), PUNCT('。', 1)],
      politeTokens: [T('今', 'いま', 'ima', 'now', 0), PUNCT('、', 0), TARGET(1), P('を', 'o', 'object', 1), T('見ています', 'みています', 'mite imasu', 'checking', 1), PUNCT('。', 1)],
      casualEn: (m) => `I’m looking at ${formatEnglishNoun(m)} right now.`,
      politeEn: (m) => `I am checking ${formatEnglishNoun(m)} right now.`,
    };
  }
  return {
    id: 'base-shiori-noun-1',
    casualTokens: [T('その', 'その', 'sono', 'that', 0), TARGET(0), PUNCT('、', 0), T('知ってる', 'しってる', 'shitteru', 'know it', 1), PUNCT('。', 1)],
    politeTokens: [T('その', 'その', 'sono', 'that', 0), TARGET(0), PUNCT('、', 0), T('知っています', 'しっています', 'shitte imasu', 'know it', 1), PUNCT('。', 1)],
    casualEn: (m) => `I know that ${formatEnglishNoun(m)}.`,
    politeEn: (m) => `I am familiar with that ${formatEnglishNoun(m)}.`,
  };
}

/**
 * Builds an accessible Tier 1 Mode 2.0 Baseline sentence (short single-clause N5/N4 Japanese)
 * tailored to the heroine's voice while remaining strictly free of visual contradictions.
 * Returns null only if a visual contradiction check fails so caller can fall back safely.
 */
export function buildBaselineHeroineSentence(params: {
  entry: SentenceTargetInput;
  wordTokens: WordTokensFactory;
  audit: SceneVisualAuditEntry | null;
  seed?: number;
}): {
  casual: BetaSentenceVariant;
  polite: BetaSentenceVariant;
  patternId: string;
} | null {
  const { entry, wordTokens, audit, seed = 1 } = params;
  const pos = inferWordPos(entry.word, entry.reading, entry.meaning);
  const bucket = inferSemanticBucket(entry.word, entry.reading, entry.meaning, entry.pillar);
  const variantIdx = (entry.word.charCodeAt(0) + seed) % 2;
  const pair = buildBaselinePair(entry.characterId, bucket, pos, variantIdx);

  const cas = materialize(pair.casualTokens, wordTokens);
  const pol = materialize(pair.politeTokens, wordTokens);
  const casualEn = pair.casualEn(entry.meaning);
  const politeEn = pair.politeEn(entry.meaning);

  const sceneKey = audit?.sceneKey ?? null;
  const casV = checkSentenceSceneContradictions(sceneKey, cas.fullNative, casualEn);
  const polV = checkSentenceSceneContradictions(sceneKey, pol.fullNative, politeEn);
  if (casV.length > 0 || polV.length > 0) return null;

  return {
    casual: {
      tokens: cas.tokens,
      fullNative: cas.fullNative,
      fullHiragana: cas.fullHiragana,
      english: casualEn,
      nuanceNote: `Mode 2.0 Baseline N5/N4 entry sentence for ${entry.word}. Scales up to full VN dialogue as your mastery grows.`,
    },
    polite: {
      tokens: pol.tokens,
      fullNative: pol.fullNative,
      fullHiragana: pol.fullHiragana,
      english: politeEn,
      nuanceNote: `Polite Mode 2.0 Baseline N5/N4 sentence for ${entry.word}.`,
    },
    patternId: pair.id,
  };
}
