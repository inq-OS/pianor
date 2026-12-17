import { describe, expect, it } from 'vitest';
import { boxPress, deskTable, type DeskErrand } from './deskTable';

const chore = (id: string, words: string, state: DeskErrand['state'] = 'open', tick?: 'free' | 'locked'): DeskErrand => ({ id, words, state, picture: 'bed', ...(tick ? { tick } : {}) });
const composite: DeskErrand = { id: 'e2', words: 'Tidy up', state: 'open', steps: [{ id: 'p1', words: 'Toys', state: 'ticked' }, { id: 'p2', words: 'Books', state: 'open' }] };

describe("the student's list of tasks on the desk (ft_Y_17.AC37)", () => {
  it('ft_Y_17.AC37 shows each task by its name, a task of steps closed until opened', () => {
    const rows = deskTable([chore('e1', 'Make the bed'), composite, chore('e3', 'Dishes')], null);
    expect(rows.map((r) => [r.kind, r.words, r.box])).toEqual([['errand', 'Make the bed', 'tick'], ['errand', 'Tidy up', 'grey'], ['errand', 'Dishes', 'tick']]);
    expect(rows[1]).toMatchObject({ steps: 2, expanded: false });
  });

  it('ft_Y_17.AC37 an opened task of steps shows its steps under it, each with its own box', () => {
    const rows = deskTable([chore('e1', 'Make the bed'), composite, chore('e3', 'Dishes')], 'e2');
    expect(rows.map((r) => [r.kind, r.words, r.box])).toEqual([
      ['errand', 'Make the bed', 'tick'], ['errand', 'Tidy up', 'grey'], ['step', 'Toys', 'untick'], ['step', 'Books', 'tick'], ['errand', 'Dishes', 'tick'],
    ]);
    expect(rows[3]).toMatchObject({ errand: 'e2', step: 'p2', expanded: true });
  });

  it('ft_Y_17.AC37 a task of steps can be ticked only through its steps: grey while one is still to do, then as its steps stand', () => {
    const done: DeskErrand = { ...composite, state: 'ticked', steps: [{ id: 'p1', words: 'Toys', state: 'ticked' }, { id: 'p2', words: 'Books', state: 'confirmed' }] };
    expect(deskTable([done], null)[0]!.box).toBe('none');
    const back: DeskErrand = { ...composite, state: 'sent-back', steps: [{ id: 'p1', words: 'Toys', state: 'sent-back' }, { id: 'p2', words: 'Books', state: 'ticked' }] };
    expect(deskTable([back], null)[0]!.box).toBe('grey');
  });

  it('ft_Y_17.AC37 a locked task, one the parent confirmed and a piece to practice take no press on their box; a free confirmed one may be unticked', () => {
    expect(deskTable([chore('e1', 'a', 'open', 'locked'), chore('e2', 'b', 'confirmed'), chore('e3', 'c', 'confirmed', 'free'), chore('e4', 'd', 'sent-back')], null).map((r) => r.box))
      .toEqual(['none', 'none', 'untick', 'tick']);
    expect(deskTable([{ id: 'e1', words: 'Piece', state: 'open', picture: 'snippet', snippet: { piece: 'x', from: 1, to: 2, startBpm: 60, stepBpm: 5, goalBpm: 80, goalLaps: 3 }, progress: { bpm: 60, streak: 0 } }], null)[0]!.box).toBe('none');
  });

  it('ft_Y_17.AC37 keeps to the rows the desk has: an opened task keeps its steps, the tasks after it wait below', () => {
    const many = Array.from({ length: 7 }, (_, i) => chore(`e${i + 3}`, `t${i}`));
    const rows = deskTable([chore('e1', 'first'), composite, ...many], 'e2', 8);
    expect(rows).toHaveLength(8);
    expect(rows.slice(0, 4).map((r) => r.words)).toEqual(['first', 'Tidy up', 'Toys', 'Books']);
  });

  it('ft_Y_17.AC37 a task of steps opened near the last row keeps all its steps in view, the rows starting further down', () => {
    const before = Array.from({ length: 6 }, (_, i) => chore(`e${i + 3}`, `t${i}`));
    const rows = deskTable([...before, { ...composite, steps: [...composite.steps!, { id: 'p3', words: 'Shoes', state: 'open' }] }], 'e2', 8);
    expect(rows).toHaveLength(8);
    expect(rows.slice(-4).map((r) => r.words)).toEqual(['Tidy up', 'Toys', 'Books', 'Shoes']);
  });

  it('ft_Y_17.AC37 a press on a box asks first: the first press marks it, a second press on it ticks, a press elsewhere or the time up forgets it', () => {
    let asking: string | null = null;
    const first = boxPress(asking, 'e1');
    expect(first).toEqual({ asking: 'e1', act: false });
    asking = first.asking;
    expect(boxPress(asking, 'e1')).toEqual({ asking: null, act: true });
    expect(boxPress(asking, 'e2/p1')).toEqual({ asking: 'e2/p1', act: false });
  });
});
