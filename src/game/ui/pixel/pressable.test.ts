import { describe, expect, it } from 'vitest';
import { pressableNow, type PressableScene } from './pressable';

type Thing = PressableScene['children']['list'][number];
const thing = (name: string, list?: Thing[]) => ({ name, ...(list ? { list } : {}) }) as unknown as Thing;

function scene(objects: Thing[], main?: { renderList: Thing[] }): PressableScene {
  return { input: { _list: [], _pendingInsertion: [...objects] }, children: { list: objects, depthSort: () => undefined }, cameras: { main } };
}

describe('pressableNow: a screen just drawn takes a press before its next frame', () => {
  it('takes the new objects into the hit test, a container before what it holds', () => {
    const button = thing('button');
    const root = thing('root', [button]);
    const main = { renderList: [] as Thing[] };
    const drawn = scene([root], main);
    pressableNow(drawn);
    expect(drawn.input).toEqual({ _list: [root], _pendingInsertion: [] });
    expect(main.renderList).toEqual([root, button]);
  });

  it('leaves a screen that has shut down alone, when a late answer draws it once more', () => {
    const drawn = scene([thing('button')]);
    expect(() => pressableNow(drawn)).not.toThrow();
    expect(drawn.input._pendingInsertion).toHaveLength(1);
  });
});
