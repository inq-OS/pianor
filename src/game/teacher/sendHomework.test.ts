import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { helpersOf } from '../../core/plans/helper';
import { homeworkPreview, sendAgain, sendHomework, type CurriculumKeeper } from './sendHomework';

const TODAY = '1998-03-02';
const PLAYER = 'p1';
const ask = { piece: 'twinkle', from: 5, to: 6, plays: 3, days: 7 };
const empty: Curriculum = { base: 85, pieces: [], calendar: [] };

function keeper(start: Curriculum | null, saves = true): CurriculumKeeper & { now: Curriculum | null } {
  const k = {
    now: start,
    curriculumOf: () => Promise.resolve(k.now),
    saveCurriculum: (_: string, c: Curriculum) => {
      if (saves) k.now = c;
      return Promise.resolve(saves);
    },
  };
  return k;
}

describe('homework sent to a player (ft_1_55.AC17)', () => {
  it('the due day told before sending is the one that is sent', async () => {
    const k = keeper(empty);
    const told = homeworkPreview(empty, PLAYER, ask, 12, TODAY);
    expect(told).toMatchObject({ from: 5, to: 6, plays: 3, due: '1998-03-09' });
    expect(await sendHomework(k, PLAYER, ask, 12, TODAY)).toBe('sent');
    expect(helpersOf(k.now!, PLAYER)).toEqual([told]);
  });
  it('with two open there is no place for a third and nothing is written', async () => {
    const k = keeper(empty);
    await sendHomework(k, PLAYER, ask, 12, TODAY);
    await sendHomework(k, PLAYER, { ...ask, from: 7, to: 8 }, 12, TODAY);
    const before = k.now;
    expect(homeworkPreview(before!, PLAYER, { ...ask, from: 1, to: 2 }, 12, TODAY)).toBe('full');
    expect(await sendHomework(k, PLAYER, { ...ask, from: 1, to: 2 }, 12, TODAY)).toBe('full');
    expect(k.now).toBe(before);
  });
  it('bars an open helper asks for already are told, the other hand is another ask', async () => {
    const k = keeper(empty);
    await sendHomework(k, PLAYER, ask, 12, TODAY);
    expect(homeworkPreview(k.now!, PLAYER, ask, 12, TODAY)).toBe('same');
    // one bar in common is enough, as from the phone
    expect(homeworkPreview(k.now!, PLAYER, { ...ask, from: 6, to: 7 }, 12, TODAY)).toBe('same');
    const before = k.now;
    expect(await sendHomework(k, PLAYER, ask, 12, TODAY)).toBe('same');
    expect(k.now).toBe(before);
    expect(homeworkPreview(k.now!, PLAYER, { ...ask, hand: 'left' }, 12, TODAY)).toMatchObject({ hand: 'left' });
  });
  it('ft_1_55.AC4 a helper gone home is sent once more, but not beside an open one that asks for its bars', async () => {
    const LATER = '1998-03-20';
    const k = keeper(empty);
    await sendHomework(k, PLAYER, ask, 12, TODAY);
    const { id } = helpersOf(k.now!, PLAYER)[0]!;
    const home = k.now;
    await sendHomework(k, PLAYER, { ...ask, from: 6, to: 7 }, 12, LATER);
    const before = k.now;
    expect(await sendAgain(k, PLAYER, id, LATER)).toBe('same');
    expect(k.now).toBe(before);
    k.now = home;
    expect(await sendAgain(k, PLAYER, id, LATER)).toBe('sent');
    expect(helpersOf(k.now!, PLAYER)).toMatchObject([{ id, due: '1998-03-27' }]);
    expect(await sendAgain(k, PLAYER, 'not-there', LATER)).toBe('failed');
  });
  it('a curriculum that cannot be read or saved is told', async () => {
    expect(await sendHomework(keeper(null), PLAYER, ask, 12, TODAY)).toBe('failed');
    expect(await sendHomework(keeper(empty, false), PLAYER, ask, 12, TODAY)).toBe('failed');
    expect(await sendHomework({ ...keeper(empty), curriculumOf: () => Promise.reject(new Error('no store')) }, PLAYER, ask, 12, TODAY)).toBe('failed');
  });
});
