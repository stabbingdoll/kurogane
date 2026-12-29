import { deepStrictEqual, strictEqual } from 'node:assert';
import { test } from 'node:test';
import { navigateExercise, type ExerciseNavigationFrame } from './exerciseNavigation';

type Screen = { view: string; focus?: string };

function frame(id: number, view: string, focus?: string): ExerciseNavigationFrame<Screen> {
  return { id, screen: { view, focus }, scrollY: 0 };
}

test('exercise navigation Back restores the exact last launch origin and its scroll position', () => {
  const hub = frame(0, 'hub');
  const observatory = frame(1, 'observatory', 'Daily Commissions');
  const rescue = frame(2, 'rescue', '待');
  const living = frame(3, 'living', 'a route linked from Rescue');
  let path: readonly ExerciseNavigationFrame<Screen>[] = [hub];
  path = navigateExercise(path, { type: 'open', frame: observatory, previousScrollY: 160 });
  path = navigateExercise(path, { type: 'open', frame: rescue, previousScrollY: 280 });
  path = navigateExercise(path, { type: 'open', frame: living, previousScrollY: 640 });

  path = navigateExercise(path, { type: 'back' });
  strictEqual(path.at(-1)?.screen, rescue.screen);
  strictEqual(path.at(-1)?.scrollY, 640);
  path = navigateExercise(path, { type: 'back' });
  strictEqual(path.at(-1)?.screen, observatory.screen);
  strictEqual(path.at(-1)?.scrollY, 280);
  strictEqual(hub.scrollY, 0);
});

test('a report replaces a finished direct launch so Back cannot reopen the trial', () => {
  const hub = frame(0, 'hub');
  const origin = frame(1, 'observatory');
  const trial = frame(2, 'kiwami');
  const report = frame(3, 'report');
  const path = navigateExercise([hub, origin, trial], { type: 'replace', frame: report });
  deepStrictEqual(path, [hub, origin, report]);
  deepStrictEqual(navigateExercise(path, { type: 'back' }), [hub, origin]);
});

test('completed Forge runs can return to their saved setup while Exit to Hub drops the full stack', () => {
  const hub = frame(0, 'hub');
  const origin = frame(1, 'observatory');
  const setup = frame(2, 'forge_setup', 'Iron Crucible');
  const report = frame(3, 'report');
  const path = navigateExercise([hub, origin, setup], { type: 'open', frame: report, previousScrollY: 0 });
  deepStrictEqual(navigateExercise(path, { type: 'back' }), [hub, origin, setup]);
  const returned = navigateExercise(path, { type: 'hub' });
  deepStrictEqual(returned, [hub]);
  strictEqual(navigateExercise(returned, { type: 'back' }), returned);
});
