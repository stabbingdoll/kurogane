import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { KANJI_BY_STAGE, STAGE_ORDER } from '../data/kanjiCatalog';

test('stage flux bars render catalog colors and actual acquainted progress for all seven stages', async () => {
  const cssModules = new Set([
    new URL('../components/ui/livingUiPrimitives.css', import.meta.url).href,
    new URL('../components/ui/stageCompletionFlux.css', import.meta.url).href,
  ]);
  const hook = registerHooks({
    load(url, context, nextLoad) {
      if (cssModules.has(url)) return { format: 'module', source: 'export {};', shortCircuit: true };
      return nextLoad(url, context);
    },
  });

  try {
    const { StageCompletionFlux } = await import('../components/ui/StageCompletionFlux');
    const expectedColors = ['#e05246', '#d98a3c', '#c8a24a', '#38bdf8', '#818cf8', '#c084fc', '#f472b6'];
    assert.equal(STAGE_ORDER.length, expectedColors.length);

    for (const stage of STAGE_ORDER) {
      const total = KANJI_BY_STAGE[stage].length;
      const render = (acquainted: number, seen: number) =>
        renderToStaticMarkup(createElement(StageCompletionFlux, { stage, acquainted, seen, total }));

      const unseen = render(0, 0);
      assert.match(unseen, /role="progressbar".*aria-valuenow="0"/);
      assert.doesNotMatch(unseen, /data-seen/);
      assert.ok(unseen.includes(`--stage-flux-accent:${expectedColors[stage - 1]}`));

      const seenOnly = render(0, 1);
      assert.match(seenOnly, /data-seen="true".*aria-valuenow="0"/);
      assert.match(seenOnly, /style="width:0%"/);

      const acquainted = Math.floor(total / 3);
      const percent = Math.round((acquainted / total) * 100);
      const partiallyComplete = render(acquainted, total);
      assert.ok(partiallyComplete.includes(`aria-valuenow="${percent}"`));
      assert.ok(partiallyComplete.includes(`style="width:${percent}%"`));
      assert.doesNotMatch(partiallyComplete, /indeterminate|AI.RI is reading your phrasing/);

      assert.match(render(total, total), /aria-valuenow="100".*style="width:100%"/);
    }
  } finally {
    hook.deregister();
  }
});
