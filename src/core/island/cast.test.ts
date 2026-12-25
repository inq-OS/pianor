import { describe, expect, it } from 'vitest';
import puuvaimJson from '../../../content/characters/puuvaim.json';
import { characterDefSchema, type CharacterDef } from '../character/character';
import type { Curriculum } from '../curriculum/curriculum';
import { dayNumber } from '../curriculum/evaluate';
import { EXCHANGE_RULES } from '../exchange/answer';
import { learnedTaught } from '../exchange/teach';
import { curriculumDocument } from '../save/documents';
import {
  DEFAULT_NEEDINESS, castCharacter, castTeachPiece, taughtInTalk, teachablePieces, castSettingOf, layeredCast, mayComeOn, neededShare, setCast, exchangeRulesFor,
  withCastDefaults, type Cast, type CastSetting,
} from './cast';
import { sendWanderer } from './wanderer';
import type { PresenceInput } from './presence';
import { DEFAULT_PRESENCE_RULES, daysBetween, longestWait, presence } from './presenceRules';
import { weekdayOf } from './teacher';
import type { WorldState } from './worldState';

const rules = DEFAULT_PRESENCE_RULES;
const puuvaim = characterDefSchema.parse(puuvaimJson);
const empty: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
const plain: Curriculum = { base: 85, pieces: [], calendar: [] };
const input = (curriculum: Curriculum, day: string, characters: CharacterDef[] = [puuvaim]): PresenceInput => ({
  day, practiceMinutes: 100, practiceMinutesToday: 10, characters, world: empty, curriculum, statuses: [],
});
const month = daysBetween('1998-11-01', '1998-12-31');
const where = (curriculum: Curriculum, day: string) => presence(input(curriculum, day), rules).characters['puuvaim']!.where.at;

describe('the teacher sets each character per player (ft_1_37)', () => {
  it('ft_1_37.AC5 a curriculum without a cast reads as every character on, every day, the default chance and its own piece', () => {
    expect(castSettingOf(plain, 'puuvaim', rules)).toEqual({ on: true, weekdays: [0, 1, 2, 3, 4, 5, 6], chance: 0.5, neediness: DEFAULT_NEEDINESS, hours: {}, jitter: 0 });
    expect(castCharacter(puuvaim, plain)).toEqual(puuvaim);
    const old = curriculumDocument.parse(JSON.stringify({ schemaVersion: 1, base: 85, pieces: [], calendar: [] }));
    expect(old.cast).toBeUndefined();
    expect(month.map((d) => where(old, d))).toEqual(month.map((d) => where(plain, d)));
  });

  it('ft_1_25.AC11 one who is ready but not on the island comes on no day until a teacher switches it on, and then as everybody does', () => {
    const waits = characterDefSchema.parse({ ...puuvaimJson, id: 'border-guard' }), days = (curriculum: Curriculum) => month.filter((day) => presence(input(curriculum, day, [waits]), rules).characters['border-guard']!.where.at === 'scene');
    expect(castSettingOf(plain, 'border-guard', rules).on).toBe(false);
    expect(days(plain)).toEqual([]);
    expect(days(setCast(plain, 'border-guard', { chance: 1 }))).toEqual([]);
    expect(days(setCast(plain, 'border-guard', { on: true, chance: 1 }))).toEqual(month);
  });

  it('keeps the cast in the curriculum document and reads it back', () => {
    const curriculum = setCast(plain, 'puuvaim', { on: false, weekdays: [0], chance: 0.3, piece: 'twinkle', neediness: 4 });
    expect(curriculumDocument.parse(curriculumDocument.serialize(curriculum))).toEqual(curriculum);
    expect(() => curriculumDocument.parse(JSON.stringify({ ...curriculum, schemaVersion: 1, cast: { characters: { puuvaim: { neediness: 6 } } } }))).toThrow();
  });

  it('ft_1_37.AC1 a character switched off never stands in a scene, and on again restores the draw', () => {
    const off = setCast(plain, 'puuvaim', { on: false });
    expect(month.every((d) => where(off, d) === 'away')).toBe(true);
    const on = setCast(off, 'puuvaim', { on: true });
    expect(month.map((d) => where(on, d))).toEqual(month.map((d) => where(plain, d)));
  });

  it('ft_1_37.AC2 a character comes only on its weekdays, and the longest wait counts only those days', () => {
    const sundays = setCast(plain, 'puuvaim', { weekdays: [0] });
    const seen = month.filter((d) => where(sundays, d) === 'scene');
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((d) => weekdayOf(d) === 0)).toBe(true);
    // never more than maxDaysAway of its own days in a row away
    const own = month.filter((d) => weekdayOf(d) === 0).map((d) => where(sundays, d) === 'scene');
    let away = 0;
    for (const here of own) { away = here ? 0 : away + 1; expect(away).toBeLessThanOrEqual(rules.maxDaysAway); }
    expect(mayComeOn(castSettingOf(sundays, 'puuvaim', rules), '1998-11-01')).toBe(weekdayOf('1998-11-01') === 0);
    expect(month.every((d) => where(setCast(plain, 'puuvaim', { weekdays: [] }), d) === 'away')).toBe(true);
  });

  it('ft_1_37.AC3 how often a character comes is its own chance on its days', () => {
    const always = setCast(plain, 'puuvaim', { chance: 1 });
    expect(month.every((d) => where(always, d) === 'scene')).toBe(true);
    expect(month.every((d) => where(setCast(plain, 'puuvaim', { chance: 0 }), d) === 'away')).toBe(true);
    const year = daysBetween('1998-01-01', '2000-12-31');
    const rare = setCast(plain, 'puuvaim', { chance: 0.1 });
    const often = setCast(plain, 'puuvaim', { chance: 0.9 });
    const count = (c: Curriculum) => year.filter((d) => where(c, d) === 'scene').length;
    expect(count(rare)).toBeLessThan(count(plain));
    expect(count(plain)).toBeLessThan(count(often));
    expect(dayNumber(year[0]!)).toBeLessThan(dayNumber(year[1]!));
    expect([0.1, 0.3, 0.5, 1].map((c) => longestWait(c, rules))).toEqual([15, 5, 3, 2]);
  });

  it('ft_1_37.AC4 a piece the teacher picks replaces the character\'s own at every level it teaches', () => {
    const given = castCharacter(puuvaim, setCast(plain, 'puuvaim', { piece: 'twinkle' }));
    expect(given.phrases).toEqual(Object.fromEntries(Object.keys(puuvaim.phrases).map((level) => [level, ['twinkle']])));
    expect(Object.keys(given.phrases).length).toBeGreaterThan(1);
    expect({ ...given, phrases: puuvaim.phrases }).toEqual(puuvaim);
  });

  it('ft_1_37.AC8 neediness moves the share a play needs by 10 points a step from 3, never past all the notes', () => {
    expect(neededShare(0.6, 3)).toBe(0.6);
    expect(neededShare(0.6, 1)).toBe(0.4);
    expect(neededShare(0.8, 5)).toBe(1);
    expect(neededShare(0.95, 4)).toBe(1);
    expect(neededShare(0.95, 2)).toBe(0.85);
  });

  it('ft_1_37.AC8 in an exchange neediness is how many wrong keys lose a question: its own number at 3, one fewer a step above, never none', () => {
    const lose = (neediness: number) => exchangeRulesFor(EXCHANGE_RULES, neediness).wrongToLose;
    expect([1, 2, 3, 4, 5].map(lose)).toEqual([4, 3, 2, 1, 1]);
    expect({ ...exchangeRulesFor(EXCHANGE_RULES, 5), wrongToLose: EXCHANGE_RULES.wrongToLose }).toEqual(EXCHANGE_RULES);
  });

  it('a character offers to teach only an approved piece, or the piece the teacher picked for it', () => {
    const offer = (status: Record<string, 'approved' | 'draft'>) => (piece: string) => status[piece];
    const own = Object.values(puuvaim.phrases).flat();
    expect(teachablePieces(puuvaim, plain, offer({}))).toEqual([]);
    expect(teachablePieces(puuvaim, plain, offer(Object.fromEntries(own.map((p) => [p, 'draft']))))).toEqual([]);
    expect(teachablePieces(puuvaim, plain, offer({ [own[0]!]: 'approved' }))).toEqual([own[0]]);
    const picked = setCast(plain, 'puuvaim', { piece: 'mine' });
    expect(teachablePieces(puuvaim, picked, offer({ mine: 'draft' }))).toEqual([...new Set(own)]);
    expect(teachablePieces(puuvaim, picked, offer({}))).toEqual([]);
    expect(castTeachPiece(picked, 'puuvaim', own[0]!)).toBe('mine');
    expect(castTeachPiece(plain, 'puuvaim', own[0]!)).toBe(own[0]);
  });
});

describe("the teacher's pick learned (ft_1_37.AC4)", () => {
  const picked = setCast(plain, 'puuvaim', { piece: 'twinkle' });
  const own = Object.values(puuvaim.phrases).flat();

  it('ft_1_37.AC4 once the pick is taught the talk reads the own piece as taught, so the tug choice opens', () => {
    expect(taughtInTalk(['twinkle'], puuvaim, picked)).toEqual(expect.arrayContaining(own));
    expect(taughtInTalk([], puuvaim, picked)).toEqual([]);
    expect(taughtInTalk(['twinkle'], puuvaim, plain)).toEqual(['twinkle']);
    expect(taughtInTalk(['twinkle'], puuvaim, undefined)).toEqual(['twinkle']);
  });

  it('ft_1_37.AC4 a pick the student has learned bar by bar is kept as taught by its character', () => {
    const met: WorldState = { flags: [], items: [], teacherVisits: [], met: { puuvaim: { firstDay: '1998-11-01', lastDay: '1998-11-01', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } } };
    expect(learnedTaught(met, [castCharacter(puuvaim, picked)], (p) => p === 'twinkle', '1998-11-02').met['puuvaim']!.taught).toEqual(['twinkle']);
  });
});

describe("the admin's defaults under the teacher's cast (ft_1_50)", () => {
  const defaults = (characters: Record<string, CastSetting>): Cast => ({ characters });

  it('ft_1_50.AC3 a character the admin switched off never stands in a scene for a player the teacher left alone', () => {
    const played = withCastDefaults(plain, defaults({ puuvaim: { on: false } }));
    expect(month.every((d) => where(played, d) === 'away')).toBe(true);
    expect(castSettingOf(played, 'puuvaim', rules)).toEqual({ ...castSettingOf(plain, 'puuvaim', rules), on: false });
    // the admin's piece and neediness are the character's for that player
    const given = withCastDefaults(plain, defaults({ puuvaim: { piece: 'twinkle', neediness: 5 } }));
    expect(castCharacter(puuvaim, given).phrases[1]).toEqual(['twinkle']);
    expect(castSettingOf(given, 'puuvaim', rules).neediness).toBe(5);
  });

  it("ft_1_50.AC4 the teacher's setting for a player goes over the admin's field by field, and her sendings stay hers", () => {
    const teacher = setCast(sendWanderer(plain, 'sailor', '1998-11-02'), 'puuvaim', { on: true, chance: 1 });
    const played = withCastDefaults(teacher, defaults({ puuvaim: { on: false, weekdays: [0], neediness: 4 } }));
    expect(castSettingOf(played, 'puuvaim', rules)).toEqual({ on: true, weekdays: [0], chance: 1, neediness: 4, hours: {}, jitter: 0 });
    expect(played.cast?.sent).toEqual(teacher.cast?.sent);
    expect(month.filter((d) => where(played, d) === 'scene').every((d) => weekdayOf(d) === 0)).toBe(true);
    // the base under a holder's own fields: the teacher's page shows the admin's values where she set nothing
    expect(castSettingOf(plain, 'puuvaim', rules, { on: false, chance: 0.2 })).toMatchObject({ on: false, chance: 0.2 });
  });

  it('ft_1_50.AC6 no defaults leave the curriculum as it is', () => {
    expect(withCastDefaults(plain, undefined)).toBe(plain);
    expect(withCastDefaults(plain, {})).toBe(plain);
    expect(layeredCast(undefined, plain.cast)).toEqual({ characters: {} });
  });
});
