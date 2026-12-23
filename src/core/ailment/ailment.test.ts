import { describe, expect, it } from 'vitest';
import type { WorldState } from '../island/worldState';
import { worldDocument } from '../save/documents';
import { AILMENT_RULES, helpedWith, helpRound, unwellToday, type Ailing } from './ailment';

const oak: Ailing = { id: 'oak', ailment: { need: 'reach', picture: 'broken-branch' } };
const singer: Ailing = { id: 'singer', ailment: { need: 'reach', picture: 'sore-throat' } };
const plain: Ailing = { id: 'plain' };
const empty: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
const can = new Set(['reach'] as const);
const DAY = '2000-05-10';
/** `rounds` counted rounds played for `id` on `day`. */
const after = (world: WorldState, id: string, day: string, rounds: number) => Array.from({ length: rounds }).reduce<WorldState>((w) => helpRound(w, id, true, day), world);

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
    const guest: Ailing = { id: 'guest', ailment: { need: 'reach', picture: 'sore-throat' }, visitor: true };
    for (let i = 10; i < 28; i++) expect(unwellToday([oak, singer, guest], empty, `2000-05-${i}`, can, 'p')).toBe('guest');
    expect(unwellToday([oak, guest], after(empty, 'oak', DAY, 1), DAY, can, 'p')).toBe('oak');
  });

  it('a character helped in part is the one who asks until it is well', () => {
    const begun = after(empty, 'singer', DAY, 1);
    for (let i = 10; i < 28; i++) expect(unwellToday([oak, singer], begun, `2000-05-${i}`, can, 'p')).toBe('singer');
  });
});

describe('helping (ft_1_73 rule 2)', () => {
  it('ft_1_73.AC1 every counted round helps, and the last of them makes the character well', () => {
    const almost = after(empty, 'oak', DAY, AILMENT_RULES.rounds - 1);
    expect(almost.helped?.oak).toEqual({ rounds: AILMENT_RULES.rounds - 1 });
    expect(helpRound(almost, 'oak', true, DAY).helped?.oak).toEqual({ rounds: 0, wellOn: DAY });
  });

  it('ft_1_73.AC2 a round that did not count takes nothing away', () => {
    const begun = after(empty, 'oak', DAY, 2);
    expect(helpRound(begun, 'oak', false, DAY)).toBe(begun);
  });

  it('ft_1_73.AC6 the same need of two characters is kept apart, and each has its own picture', () => {
    const world = after(after(empty, 'oak', DAY, 2), 'singer', DAY, 1);
    expect([helpedWith(world, 'oak'), helpedWith(world, 'singer')]).toEqual([2, 1]);
    expect(oak.ailment!.need).toBe(singer.ailment!.need);
    expect(oak.ailment!.picture).not.toBe(singer.ailment!.picture);
  });

  it('the help is kept in the world save, and a save from before it reads as none', () => {
    const world = after(empty, 'oak', DAY, AILMENT_RULES.rounds + 1);
    expect(worldDocument.parse(JSON.stringify({ schemaVersion: 1, ...world })).helped).toEqual({ oak: { rounds: 1, wellOn: DAY } });
    const old = worldDocument.parse(JSON.stringify({ schemaVersion: 1, ...empty }));
    expect(old.helped).toBeUndefined();
    expect(helpedWith(old, 'oak')).toBe(0);
  });
});
