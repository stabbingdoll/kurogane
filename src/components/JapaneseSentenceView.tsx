import { ContextSentence, PlayerSaveData } from '../types/kanji';
import { kanaToRomaji } from '../utils/japanese';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';

interface JapaneseSentenceViewProps {
  sentence: ContextSentence;
  showRomaji: boolean;
  revealedChar?: string | null;
  size?: 'lg' | 'md' | 'sm';
  highlightTarget?: boolean;
  /** Optional player save for live Mode 1 mastery & Aura 2.0 badges inside hover Lexicon cards */
  save?: PlayerSaveData;
  onOpenKanji?: (char: string) => void;
}

/**
 * Renders a Japanese sentence with recessed 「　」 blank for the focused kanji,
 * optional interlinear Romaji, and interactive hover/click Kurogane Lexicon + Aura cards.
 */
export function JapaneseSentenceView({
  sentence,
  showRomaji,
  revealedChar = null,
  size = 'lg',
  highlightTarget = false,
  save,
  onOpenKanji,
}: JapaneseSentenceViewProps) {
  const textSizeClass =
    size === 'lg'
      ? 'text-2xl sm:text-3xl leading-relaxed'
      : size === 'md'
        ? 'text-lg sm:text-xl leading-relaxed'
        : 'text-base sm:text-lg leading-relaxed';

  const romajiSizeClass =
    size === 'lg' ? 'text-[11px]' : size === 'md' ? 'text-[10px]' : 'text-[10px]';

  return (
    <div
      className="flex flex-wrap items-end gap-x-1.5 gap-y-2.5 font-[var(--font-jp)]"
      lang="ja"
    >
      {sentence.tokens.map((token, idx) => {
        if (token.isPunct) {
          return (
            <span
              key={idx}
              className={`inline-flex flex-col items-center ${textSizeClass} text-[#8f99ad]`}
            >
              <span>{token.text}</span>
              {showRomaji && <span className={`${romajiSizeClass} opacity-0 select-none`}>.</span>}
            </span>
          );
        }

        if (token.isBlank) {
          const isFilled = Boolean(revealedChar);
          return (
            <span key={idx} className="inline-flex flex-col items-center mx-0.5">
              {isFilled && revealedChar ? (
                <InteractiveLexiconToken
                  surface={revealedChar}
                  reading={token.reading}
                  save={save}
                  onOpenKanji={onOpenKanji}
                  className={`${textSizeClass} px-2 py-0.5 rounded-xl font-[var(--font-kanji)] font-semibold transition-all duration-200 cursor-pointer ${
                    highlightTarget
                      ? 'bg-[#e05246]/18 text-[#ff8f85] border border-[#e05246]/45 hover:bg-[#e05246]/28'
                      : 'bg-[#2ec486]/16 text-[#68e6b0] border border-[#2ec486]/40 hover:bg-[#2ec486]/28'
                  }`}
                >
                  <span>{revealedChar}</span>
                </InteractiveLexiconToken>
              ) : (
                <span
                  className={`${textSizeClass} px-2.5 py-0.5 rounded-xl bg-[#0e1118] border border-[#d9a441]/45 text-[#d9a441] shadow-[inset_0_2px_8px_rgba(0,0,0,0.6)] tracking-widest`}
                  aria-label="Missing kanji blank"
                >
                  「　」
                </span>
              )}
              {showRomaji && (
                <span
                  className={`${romajiSizeClass} font-mono mt-1 tracking-tight ${
                    isFilled ? 'text-[#68e6b0]' : 'text-[#d9a441]/60'
                  }`}
                >
                  {isFilled ? (token.romaji?.trim() || kanaToRomaji(token.reading).trim()) : '???'}
                </span>
              )}
            </span>
          );
        }

        const romaji = (token.romaji?.trim() || kanaToRomaji(token.reading).trim());
        const isSpeakable = /[\u3040-\u30ff\u4e00-\u9faf]/.test(token.text);
        return (
          <span key={idx} className="inline-flex flex-col items-center px-[2px]">
            {isSpeakable ? (
              <InteractiveLexiconToken
                surface={token.text}
                reading={token.reading}
                save={save}
                onOpenKanji={onOpenKanji}
                className={`${textSizeClass} px-1 rounded-md transition-colors cursor-pointer hover:bg-[#38bdf8]/15 ${
                  token.isKanji ? 'text-[#f3f6fc] font-medium' : 'text-[#cfd6e3]'
                }`}
              >
                <span>{token.text}</span>
              </InteractiveLexiconToken>
            ) : (
              <span
                className={`${textSizeClass} ${
                  token.isKanji ? 'text-[#f3f6fc] font-medium' : 'text-[#cfd6e3]'
                }`}
              >
                {token.text}
              </span>
            )}
            {showRomaji && (
              <span
                className={`${romajiSizeClass} font-mono mt-1 tracking-tight ${
                  romaji
                    ? token.isKanji
                      ? 'text-[#9bb0d4]'
                      : 'text-[#7f899e]'
                    : 'opacity-0 select-none'
                }`}
              >
                {romaji || '\u00A0'}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
