import React from 'react';
import { ArrowDown, ArrowUp, Check, GripVertical, Layers, Plus, X } from 'lucide-react';
import { addPicks, movePick, pickId, type DeckPick, type planRescueDeck } from '../engine/rescueDeck';
import type { RescueSentenceRecipe, SavedRescueSentenceV1 } from '../types/rescueWorkshop';

export type DeckDrag = React.MutableRefObject<DeckPick | null>;
export function dragPick(drag: DeckDrag, pick: DeckPick, moving = false) {
  return {
    draggable: true,
    onDragStart(e: React.DragEvent) {
      drag.current = pick;
      e.dataTransfer.effectAllowed = moving ? 'move' : 'copy';
      e.dataTransfer.setData('application/x-rescue', pickId(pick));
    },
    onDragEnd() { drag.current = null; },
  };
}

export function RescueExerciseDeck({ selection, setSelection, plan, recipe, library, drag, onInspect }: {
  selection: DeckPick[];
  setSelection: React.Dispatch<React.SetStateAction<DeckPick[]>>;
  plan: ReturnType<typeof planRescueDeck>;
  recipe: RescueSentenceRecipe;
  library: SavedRescueSentenceV1[];
  drag: DeckDrag;
  onInspect: (pick: DeckPick, sentence?: SavedRescueSentenceV1) => void;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const missing = selection.length && plan.rows.filter(row => !row.cards.format1_cloze.length).length;
  const add = (picks: DeckPick[]) => {
    setSelection(old => addPicks(old, picks));
    setExpanded(true);
  };
  const contains = (p: DeckPick) => selection.some(s => pickId(s) === pickId(p));
  function addButton(pick: DeckPick, label: string) {
    const added = contains(pick);
    return <button type="button" onClick={() => add([pick])} disabled={added}
      aria-label={`${added ? 'In deck' : 'Add to deck'} · ${label}${'char' in pick ? ' · All saved words' : ' · ' + pick.recipe.intendedMeaning}`}>
      {added ? <Check size={14}/> : <Plus size={14}/>}{label}
    </button>;
  }
  return <section className="rw-exercises" aria-label="Exercise deck" data-over={over}
    onDragOver={e => { if (drag.current) { e.preventDefault(); setOver(true); } }}
    onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
    onDrop={e => {
      setOver(false);
      const p = drag.current;
      if (!p) return;
      e.preventDefault();
      drag.current = null;
      const index = selection.findIndex(s => pickId(s) === pickId(p));
      const dest = (e.target as Element).closest<HTMLElement>('[data-deck-index]')?.dataset.deckIndex;
      if (index >= 0 && e.dataTransfer.effectAllowed === 'move')
        setSelection(movePick(selection, index, dest === undefined ? selection.length - 1 : Number(dest)));
      else add([p]);
    }}>
    <div className="rw-exercise-tools">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <Layers size={15}/>Exercise deck · {selection.length}
      </button>
      <span aria-live="polite">{selection.length
        ? <>{plan.all.format1_cloze.length} playable {missing > 0 && <em>· {missing} missing</em>}</>
        : 'Drop targets or use +'}</span>
      {recipe.targetKanji && addButton({ char: recipe.targetKanji }, recipe.targetKanji)}
      {recipe.vocabSurface && addButton({ recipe }, recipe.vocabSurface + ' · Lv.' + recipe.difficulty)}
    </div>
    {expanded && <>
      <div className="rw-exercise-tools">
        <span>{selection.length ? 'Ready cards only · duplicates play once' : 'Empty deck uses the current recipe'}</span>
        <button type="button" disabled={!library.length} onClick={() => add(library.map(s => ({recipe:s.recipe})))}>
          Add all saved
        </button>
        <button type="button" disabled={!selection.length} onClick={() => setSelection([])}>Clear deck</button>
      </div>
      <ol>
        {selection.length > 0 && plan.rows.map(({pick, cards}, i) => {
          const r = 'recipe' in pick ? pick.recipe : null;
          const label = 'char' in pick ? pick.char + ' · All saved words' :
            [pick.recipe.vocabSurface, pick.recipe.vocabReading, pick.recipe.intendedMeaning].join(' · ');
          return <li key={pickId(pick)} data-deck-index={i} {...dragPick(drag, pick, true)}>
            <GripVertical size={15}/>
            <button type="button" onClick={() => onInspect(pick)}>
              <strong>{i + 1} · {label}</strong>
              {r && <small>Lv.{r.difficulty} · {r.length} · {r.register} {r.optionalContext}</small>}
            </button>
            <div>
              {cards.format1_cloze.length ? <details>
                <summary><b>{cards.format1_cloze.length} saved</b></summary>
                {cards.format1_cloze.map(({ sentence }) => <button type="button" key={sentence.id}
                  onClick={() => onInspect({ recipe: sentence.recipe }, sentence)} lang="ja">
                  Lv.{sentence.difficulty} · {sentence.sentenceJp}
                </button>)}
              </details> : <em>No matching sentence</em>}
              <small>{cards.reading_challenge.length} reading · {cards.format2_transfer.length} transfer</small>
            </div>
            <button type="button" aria-label={'Move up ' + label} disabled={!i} onClick={() => setSelection(movePick(selection, i, i-1))}><ArrowUp size={14}/></button>
            <button type="button" aria-label={'Move down ' + label} disabled={i === selection.length-1} onClick={() => setSelection(movePick(selection, i, i+1))}><ArrowDown size={14}/></button>
            <button type="button" aria-label={'Remove ' + label} onClick={() => setSelection(selection.filter((_,j) => i !== j))}><X size={14}/></button>
          </li>;
        })}
      </ol>
    </>}
  </section>;
}
