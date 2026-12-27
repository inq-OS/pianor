import { describe, expect, it } from 'vitest';
import type { WorldState } from '../island/worldState';
import { worldDocument } from '../save/documents';
import { AILMENT_RULES, ailmentSchema, ailmentsSchema, ailmentToday, helpedWith, helpRound, lastAilment, unwellToday, type Ailing, type AilmentNeed } from './ailment';

const oak: Ailing = { id: 'oak', ailments: [{ need: 'reach', picture: 'broken-branch' }] };
const singer: Ailing = { id: 'singer', ailments: [{ need: 'reach', picture: 'sore-throat' }] };
const plain: Ailing = { id: 'plain' };
const empty: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
const can = new Set(['reach'] as const);
const DAY = '2000-05-10';
/** `rounds` counted rounds played for `id` on `day`. */
const after = (world: WorldState, id: string, day: string, rounds: number) => Array.from({ length: rounds }).reduce<WorldState>((w) => helpRound(w, id, true, day, 'broken-branch'), world);

describe('who is unwell today (ft_1_73 rule 3)', () => {
  it('ft_1_73.AC2 one character at most is unwell on a day, the same all day, and each has its turn over the days', () => {
    const cast = [oak, plain, singer];
    expect(unwellToday(cast, empty, DAY, can, 'p')).toBe(unwellToday(cast, empty, DAY, can, 'p'));
    const days = Array.from({ length: 28 }, (_, i) => unwellToday(cast, empty, `2000-05-${String(i + 1).padStart(2, '0')}`, can, 'p'));
    expect(new Set(days)).toEqual(new Set(['oak', 'singer']));
  });

  it('ft_1_73.AC2 a character without an ailment, or one the student has no way to help yet, is never unwell', () => {
    expect(unwellToday([plain], empty, DAY, can, 'p')).toBeNull();
    expect(unwellToday([oak], empty, DAY, new Set(), 'p')).toBeNull();
  });

  it('ft_1_73.AC2 days away change nothing: a character not helped asks the same after a year', () => {
    const begun = after(empty, 'oak', '1999-05-10', 1);
    expect(unwellToday([oak], begun, DAY, can, 'p')).toBe('oak');
    expect(helpedWith(begun, 'oak')).toBe(1);
  });

  it('ft_1_73.AC2 a helped character is well for some days, and nobody else falls ill on the day of the help', () => {
    const helped = after(empty, 'oak', DAY, AILMENT_RULES.rounds);
    expect(unwellToday([oak, singer], helped, DAY, can, 'p')).toBeNull();
    expect(unwellToday([oak], helped, '2000-05-11', can, 'p')).toBeNull();
    expect(unwellToday([oak, singer], helped, '2000-05-11', can, 'p')).toBe('singer');
    expect(unwellToday([oak], helped, '2000-05-13', can, 'p')).toBe('oak');
  });

  it('ft_1_73.AC2 one who is here for the day only goes first, but never before one helped in part', () => {
    const guest: Ailing = { id: 'guest', ailments: [{ need: 'reach', picture: 'sore-throat' }], visitor: true };
    for (let i = 10; i < 28; i++) expect(unwellToday([oak, singer, guest], empty, `2000-05-${i}`, can, 'p')).toBe('guest');
    expect(unwellToday([oak, guest], after(empty, 'oak', DAY, 1), DAY, can, 'p')).toBe('oak');
  });

  it('ft_1_73.AC9 a character helped in part is the one who asks for some days, then it takes its turn with the others, its count kept', () => {
    const begun = after(empty, 'singer', DAY, 1), asks = Array.from({ length: 18 }, (_, i) => unwellToday([oak, singer], begun, `2000-05-${10 + i}`, can, 'p'));
    expect(asks.slice(0, AILMENT_RULES.waitDays)).toEqual(Array.from({ length: AILMENT_RULES.waitDays }, () => 'singer'));
    expect(new Set(asks.slice(AILMENT_RULES.waitDays))).toEqual(new Set(['oak', 'singer']));
    expect(helpedWith(begun, 'singer')).toBe(1);
  });

  it('ft_1_73.AC9 with two helped in part, the one helped last asks first', () => {
    const both = after(after(empty, 'singer', DAY, 1), 'oak', '2000-05-11', 1);
    expect(unwellToday([oak, singer], both, '2000-05-12', can, 'p')).toBe('oak');
    expect(unwellToday([oak, singer], after(after(empty, 'oak', DAY, 1), 'singer', '2000-05-11', 1), '2000-05-12', can, 'p')).toBe('singer');
  });

  it('ft_1_73.AC9 help kept on a day still to come, by a clock that was wrong, holds nobody back', () => {
    const ahead = after(empty, 'singer', '2000-08-10', 1);
    expect(new Set(Array.from({ length: 18 }, (_, i) => unwellToday([oak, singer], ahead, `2000-05-${10 + i}`, can, 'p')))).toEqual(new Set(['oak', 'singer']));
  });

  it('ft_1_73.AC9 help begun before its day was kept holds nobody back', () => {
    const old: WorldState = { ...empty, helped: { singer: { rounds: 1, of: 'sore-throat' } } };
    expect(new Set(Array.from({ length: 18 }, (_, i) => unwellToday([oak, singer], old, `2000-05-${10 + i}`, can, 'p')))).toEqual(new Set(['oak', 'singer']));
  });
});

describe('what it is unwell with today (ft_1_73 rules 4 and 9)', () => {
  const many: Ailing = { id: 'oak', ailments: [{ need: 'reach', picture: 'broken-branch' }, { need: 'colour', picture: 'lone-boat', wish: 'minor' }, { need: 'colour', picture: 'grey-sky', wish: 'major' }] };
  const all = new Set<AilmentNeed>(['reach', 'colour']), colour = new Set<AilmentNeed>(['colour']);
  const days = Array.from({ length: 40 }, (_, i) => `2000-0${1 + Math.floor(i / 28)}-${String(1 + (i % 28)).padStart(2, '0')}`);
  const drawn = (world: WorldState, can = all) => new Set(days.map((d) => ailmentToday(many, world, d, can, 'p')?.picture));

  it('ft_1_73.AC5 a grey day asks for minor on some days and for major on others, the same all day', () => {
    expect(new Set(days.map((d) => ailmentToday(many, empty, d, colour, 'p')?.wish))).toEqual(new Set(['minor', 'major']));
    expect(ailmentToday(many, empty, DAY, all, 'p')).toEqual(ailmentToday(many, empty, DAY, all, 'p'));
    expect(drawn(empty)).toEqual(new Set(['broken-branch', 'lone-boat', 'grey-sky']));
  });

  it('ft_1_73.AC2 only what the student can answer is asked', () => {
    expect(drawn(empty, new Set<AilmentNeed>(['reach']))).toEqual(new Set(['broken-branch']));
    expect(ailmentToday(many, empty, DAY, new Set<AilmentNeed>(['home']), 'p')).toBeNull();
  });

  it('ft_1_73.AC5 help broken off goes on with the same ailment and the same wish', () => {
    expect(drawn(helpRound(empty, 'oak', true, DAY, 'grey-sky'))).toEqual(new Set(['grey-sky']));
    // a save from before a character had more than one
    expect(drawn({ ...empty, helped: { oak: { rounds: 1 } } })).toEqual(new Set(['broken-branch']));
  });

  it('ft_1_73.AC2 made well of one need it has another the next time, where it can', () => {
    const well = after(empty, 'oak', '1999-05-10', AILMENT_RULES.rounds);
    expect(lastAilment(many, well)?.picture).toBe('broken-branch');
    expect(drawn(well)).toEqual(new Set(['lone-boat', 'grey-sky']));
    expect(drawn(well, new Set<AilmentNeed>(['reach']))).toEqual(new Set(['broken-branch']));
  });

  it('ft_1_73.AC5 made well of one grey day, the next is the other one', () => {
    const well = (of: 'lone-boat' | 'grey-sky') => ({ ...empty, helped: { oak: { rounds: 0, wellOn: '1999-05-10', of } } });
    expect(drawn(well('lone-boat'), colour)).toEqual(new Set(['grey-sky']));
    expect(drawn(well('grey-sky'), colour)).toEqual(new Set(['lone-boat']));
  });

  it('ft_1_73.AC5 a grey day says which colour it wishes, no other ailment does, and a character\'s pictures differ', () => {
    expect(ailmentSchema.safeParse({ need: 'colour', picture: 'grey-sky' }).success).toBe(false);
    expect(ailmentSchema.safeParse({ need: 'reach', picture: 'broken-branch', wish: 'minor' }).success).toBe(false);
    expect(ailmentsSchema.safeParse(many.ailments).success).toBe(true);
    expect(ailmentsSchema.safeParse([many.ailments![0], many.ailments![0]]).success).toBe(false);
  });
});

describe('helping (ft_1_73 rule 2)', () => {
  it('ft_1_73.AC1 every counted round helps, and the last of them makes the character well', () => {
    const almost = after(empty, 'oak', DAY, AILMENT_RULES.rounds - 1);
    expect(almost.helped?.oak).toEqual({ rounds: AILMENT_RULES.rounds - 1, on: DAY, of: 'broken-branch' });
    expect(helpRound(almost, 'oak', true, DAY, 'broken-branch').helped?.oak).toEqual({ rounds: 0, wellOn: DAY, of: 'broken-branch' });
  });

  it('ft_1_73.AC2 a round that did not count takes nothing away', () => {
    const begun = after(empty, 'oak', DAY, 2);
    expect(helpRound(begun, 'oak', false, DAY, 'broken-branch')).toBe(begun);
  });

  it('ft_1_73.AC6 the same need of two characters is kept apart, and each has its own picture', () => {
    const world = after(after(empty, 'oak', DAY, 2), 'singer', DAY, 1);
    expect([helpedWith(world, 'oak'), helpedWith(world, 'singer')]).toEqual([2, 1]);
    expect(oak.ailments![0]!.need).toBe(singer.ailments![0]!.need);
    expect(oak.ailments![0]!.picture).not.toBe(singer.ailments![0]!.picture);
  });

  it('the help is kept in the world save, and a save from before it reads as none', () => {
    const world = after(empty, 'oak', DAY, AILMENT_RULES.rounds + 1);
    expect(worldDocument.parse(JSON.stringify({ schemaVersion: 1, ...world })).helped).toEqual({ oak: { rounds: 1, on: DAY, wellOn: DAY, of: 'broken-branch' } });
    const old = worldDocument.parse(JSON.stringify({ schemaVersion: 1, ...empty }));
    expect(old.helped).toBeUndefined();
    expect(helpedWith(old, 'oak')).toBe(0);
  });
});
