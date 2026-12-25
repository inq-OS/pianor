// Covers ft_1_22.AC3 (a character teaches a phrase: three tries, each judged as a tug's exchange; heard when one passes).
import { describe, expect, it } from 'vitest';
import type { CharacterDef } from '../character/character';
import type { WorldState } from '../island/worldState';
import { DEFAULT_TUG_RULES } from './tug';
import { TEACH_RULES, advanceTeach, learnedTaught, nextTune, startTeach, teachAfter, teachLevelOf } from './teach';

const rules = DEFAULT_TUG_RULES;
const empty: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
const met: WorldState = { ...empty, met: { puuvaim: { firstDay: '1998-11-20', lastDay: '1998-11-20', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } } };
const puuvaim = { phrases: { '1': ['puuvaim-1'], '2': ['puuvaim-2'], '3': ['puuvaim-3'] } } as unknown as CharacterDef;

describe('teaching a phrase (ft_1_22.AC3)', () => {
  it('ft_1_22.AC3 the student has three tries; a try passes at the level\'s share of notes right first try', () => {
    expect(TEACH_RULES.tries).toBe(3);
    let s = startTeach('puuvaim-1', 1);
    expect(s).toMatchObject({ piece: 'puuvaim-1', level: 1, tries: [] });
    s = advanceTeach(s, 0.5, rules);
    expect(s.tries).toEqual([false]);
    expect(s.outcome).toBeUndefined();
    s = advanceTeach(s, 0.6, rules);
    expect(s).toMatchObject({ tries: [false, true], outcome: 'heard' });
    // a level's share decides: 0.7 is not enough at level 2 (0.8)
    expect(advanceTeach(startTeach('puuvaim-2', 2), 0.7, rules).tries).toEqual([false]);
  });

  it('ft_1_22.AC3 three tries missed: not yet, with no loss; a finished teaching takes no more tries', () => {
    let s = startTeach('puuvaim-1', 1);
    for (let i = 0; i < TEACH_RULES.tries; i++) s = advanceTeach(s, 0, rules);
    expect(s).toMatchObject({ tries: [false, false, false], outcome: 'notYet' });
    expect(() => advanceTeach(s, 1, rules)).toThrow(RangeError);
  });

  it('ft_1_22.AC3 a heard phrase is kept with the character who taught it, once; not yet keeps nothing', () => {
    const heard = advanceTeach(startTeach('puuvaim-1', 1), 1, rules);
    const after = teachAfter(met, 'puuvaim', heard, '1998-11-20');
    expect(after.met['puuvaim']!.taught).toEqual(['puuvaim-1']);
    // the day it was taught is kept, once: heard becomes mine on a later day (ft_1_22.AC5)
    expect(after.met['puuvaim']!.taughtOn).toEqual({ 'puuvaim-1': '1998-11-20' });
    const again = teachAfter(after, 'puuvaim', heard, '1998-11-22');
    expect(again.met['puuvaim']!.taught).toEqual(['puuvaim-1']);
    expect(again.met['puuvaim']!.taughtOn).toEqual({ 'puuvaim-1': '1998-11-20' });
    let missed = startTeach('puuvaim-1', 1);
    for (let i = 0; i < TEACH_RULES.tries; i++) missed = advanceTeach(missed, 0, rules);
    expect(teachAfter(met, 'puuvaim', missed, '1998-11-20')).toEqual(met);
    // an unfinished teaching, or one by a character never met, is refused
    expect(() => teachAfter(met, 'puuvaim', startTeach('puuvaim-1', 1), '1998-11-20')).toThrow(RangeError);
    expect(() => teachAfter(empty, 'puuvaim', heard, '1998-11-20')).toThrow(RangeError);
  });

  it('the level of a taught piece is the level the character plays it at; 1 for a piece not among its phrases', () => {
    expect(teachLevelOf(puuvaim, 'puuvaim-2')).toBe(2);
    expect(teachLevelOf(puuvaim, 'puuvaim-3')).toBe(3);
    expect(teachLevelOf(puuvaim, 'other')).toBe(1);
  });
});

describe('a phrase learned bar by bar is taught (ft_1_32.AC15)', () => {
  const defs = [{ ...puuvaim, id: 'puuvaim' }, { id: 'fisherman', phrases: { '1': ['fisherman-1'] } }] as unknown as CharacterDef[];

  it('ft_1_32.AC15 a met character\'s piece the student has learned is kept as taught, on that day, once', () => {
    const next = learnedTaught(met, defs, (piece) => piece === 'puuvaim-1' || piece === 'fisherman-1', '1998-11-22');
    expect(next.met['puuvaim']).toMatchObject({ taught: ['puuvaim-1'], taughtOn: { 'puuvaim-1': '1998-11-22' } });
    // a character not met yet is not given anything
    expect(next.met['fisherman']).toBeUndefined();
    // nothing new: the same world back
    expect(learnedTaught(next, defs, () => true, '1998-11-23').met['puuvaim']!.taughtOn).toEqual({ 'puuvaim-1': '1998-11-22', 'puuvaim-2': '1998-11-23', 'puuvaim-3': '1998-11-23' });
    expect(learnedTaught(next, defs, (piece) => piece === 'puuvaim-1', '1998-11-23')).toBe(next);
    expect(learnedTaught(met, defs, () => false, '1998-11-22')).toBe(met);
  });
});

describe('the tune a character teaches next (ft_1_22.AC19)', () => {
  const tunes = ['first', 'second', 'third'];
  const next = (known: string[], played: Record<string, string> = {}, tug?: string) =>
    nextTune(tunes, { knows: (piece) => known.includes(piece), playedOn: (piece) => played[piece] ?? null, ...(tug === undefined ? {} : { tug }) });

  it('ft_1_22.AC19 teaches the first of its tunes the student does not know, in the order of its levels', () => {
    expect(next([])).toBe('first');
    expect(next(['first'])).toBe('second');
    expect(next(['first', 'third'])).toBe('second');
  });

  it('ft_1_22.AC19 the piece its next tug asks for goes before the others', () => {
    expect(next(['first'], {}, 'third')).toBe('third');
    // one it may not teach now is passed over
    expect(next(['first'], {}, 'draft')).toBe('second');
  });

  it('ft_1_22.AC19 with every tune known it goes over the one not played for the longest', () => {
    expect(next(tunes, { first: '1998-11-20', second: '1998-11-02', third: '1998-11-18' })).toBe('second');
    expect(next(tunes, { first: '1998-11-20', second: '1998-11-02' })).toBe('third');
  });

  it('ft_1_22.AC19 a character with nothing to teach teaches nothing', () => {
    expect(nextTune([], { knows: () => false, playedOn: () => null })).toBeNull();
  });
});
