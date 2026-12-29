export interface ExerciseNavigationFrame<Screen> {
  id: number;
  screen: Screen;
  scrollY: number;
}

export type ExerciseNavigationAction<Screen> =
  | { type: 'open'; frame: ExerciseNavigationFrame<Screen>; previousScrollY: number }
  | { type: 'replace'; frame: ExerciseNavigationFrame<Screen> }
  | { type: 'back' }
  | { type: 'hub' };

export function navigateExercise<Screen>(
  path: readonly ExerciseNavigationFrame<Screen>[],
  action: ExerciseNavigationAction<Screen>
): readonly ExerciseNavigationFrame<Screen>[] {
  switch (action.type) {
    case 'open':
      return [
        ...path.slice(0, -1),
        { ...path[path.length - 1], scrollY: action.previousScrollY },
        action.frame,
      ];
    case 'replace':
      return [...path.slice(0, -1), action.frame];
    case 'back':
      return path.length > 1 ? path.slice(0, -1) : path;
    case 'hub':
      return path.length > 1 ? path.slice(0, 1) : path;
  }
}
