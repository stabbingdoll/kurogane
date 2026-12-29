import { useMemo, type ComponentProps } from 'react';
import { KANJI_BY_CHAR } from '../data/kanjiCatalog';
import { analyzeCompoundConstituentReadings, getAuthoritativeReadingLists } from '../engine/rescueDictionaryEngine';
import { rescueSpeechParts } from '../engine/rescueSpeech';
import type { PlayerSaveData } from '../types/kanji';
import type { SavedRescueSentenceV1 } from '../types/rescueWorkshop';
import { InteractiveLexiconToken } from './ui/LexiconWordPopover';

export function RescueToken(props: ComponentProps<typeof InteractiveLexiconToken>) {
  const { surface, reading } = props;
  const split = () => reading ? analyzeCompoundConstituentReadings(surface, reading) : [];
  const contextual = (char: string) => split().find(c => c.char === char && c.verifiedInWord && !c.isWholeWordIrregular);
  return <InteractiveLexiconToken className="rw-token" dockMode="side" {...props}
    pronunciation={char => contextual(char)?.reading || (split().some(c => c.isWholeWordIrregular) ? reading : undefined)}
    kanjiNote={char => {
      const k = KANJI_BY_CHAR[char];
      if (!k) return null;
      const part = contextual(char);
      const { on, kun } = getAuthoritativeReadingLists(k);
      const sample = k.examples.find(x => x.word !== surface && x.word.includes(char) && x.reading);
      return <div className="rw-lex-note">
        {part && <b>Here · {part.reading}</b>}
        {!part && split().some(c => c.isWholeWordIrregular) && <b>Whole word · {reading}</b>}
        {on.length > 0 && <div>音 · {on.join('、')}</div>}
        {kun.length > 0 && <div>訓 · {kun.join('、')}</div>}
        {sample && <div>{sample.word} · {sample.reading} · {sample.english}</div>}
      </div>;
    }}/>;
}

// Keep the verified target span intact, even for inflections or irregular compounds.
// The underlined target has its own reading. The surrounding text plays the saved line.
export function RescueLine({ item, save, onPlay, hidden }: {
  item: SavedRescueSentenceV1;
  save: PlayerSaveData;
  onPlay: () => void;
  hidden?: boolean;
}) {
  const parts = useMemo(() => rescueSpeechParts(item), [item]);
  return <span className="rw-line" lang="ja">
    {parts.map(({ surface, target, reading }, index) => {
      if (!target && !/[\p{Script=Han}々]/u.test(surface))
        return <button key={index} type="button" className="rw-token" onClick={onPlay}>{surface}</button>;
      return <RescueToken key={index} className={target ? 'rw-token rw-key-word' : 'rw-token'}
        surface={surface} sense={target ? item.intendedMeaning : undefined} reading={reading}
        save={save} disablePopover={hidden} onPronounce={target ? undefined : onPlay}/>;
    })}
  </span>;
}
