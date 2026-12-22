import type Phaser from 'phaser';

type Drawn = Phaser.GameObjects.GameObject;

/** What `pressableNow` needs of a scene: Phaser's own queue of new inputs, its display list and its camera. */
export interface PressableScene {
  input: { _list: Drawn[]; _pendingInsertion: Drawn[] };
  children: { list: Drawn[]; depthSort(): void };
  /** `main` is unset once the scene has shut down. */
  cameras: { main?: { renderList: Drawn[] } | undefined };
}

/**
 * Makes what was just drawn pressable at once. Phaser takes new objects into its hit test, and orders them by what lies over
 * what, only at the next frame, so a press that waited while a slow machine drew the screen found nothing and was lost. A
 * screen redrawn by a late answer after it was left has nothing to press.
 */
export function pressableNow(scene: PressableScene): void {
  const { input, children, cameras: { main } } = scene;
  if (!main) return;
  input._list = input._list.concat(input._pendingInsertion.splice(0));
  children.depthSort();
  const order: Drawn[] = [];
  const walk = (objects: readonly Drawn[]): void => {
    for (const o of objects) {
      order.push(o);
      if ('list' in o && Array.isArray(o.list)) walk(o.list as Drawn[]);
    }
  };
  walk(children.list);
  main.renderList = order;
}
