import { describe, expect, it } from 'vitest';
import fishermanJson from '../../../content/characters/fisherman.json';
import puuvaimJson from '../../../content/characters/puuvaim.json';
import { characterDefSchema } from '../character/character';
import type { Curriculum } from '../curriculum/curriculum';
import { shiftDay } from '../plans/give';
import type { BarPlay, PracticeLog } from '../progression/practiceLog';
import { setCast } from './cast';
import { AILMENT_RULES, helpRound, unwellToday } from '../ailment/ailment';
import { castToday, comesToday, inHours, keptStanding, standingElsewhere, wandererPlay, type CastTodayInput } from './castToday';
import { PLAIN_OUTING } from './habits';
import { DEFAULT_PRESENCE_RULES, daysBetween } from './presenceRules';
import { DEFAULT_WANDERER_RULES, sendWanderer } from './wanderer';
import type { WorldState } from './worldState';

const puuvaim = characterDefSchema.parse(puuvaimJson);
const fisherman = characterDefSchema.parse(fishermanJson);
const rules = { presence: DEFAULT_PRESENCE_RULES, wanderers: DEFAULT_WANDERER_RULES };
const empty: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };
const plain: Curriculum = { base: 85, pieces: [], calendar: [] };
const bar = (n: number, at: string, over: Partial<BarPlay> = {}): BarPlay => ({
  at, pieceId: 'a', bar: n, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [], ...over,
});
// an hour of practice, a bar every 30 seconds
const practised: PracticeLog = { bars: Array.from({ length: 121 }, (_, i) => bar(i % 3, new Date(Date.UTC(1998, 10, 17, 9, 0, i * 30)).toISOString())) };
const haunts = (ids: string[]) => ids.map((id) => ({ id }));
const input = (over: Partial<CastTodayInput> = {}): CastTodayInput => ({
  day: '1998-11-18', log: practised, dayOf: (iso) => iso.slice(0, 10), characters: [puuvaim, fisherman],
  world: empty, curriculum: plain, openScenes: haunts(['knoll', 'docks', 'port']), learned: ['a'], ...over,
});

describe('who stands where today, for every player (ft_1_37 slice 3)', () => {
  it('ft_1_37.AC1 a character stands in its scene on a day presence picks it, never when the teacher switched it off', () => {
    const always = setCast(setCast(plain, 'puuvaim', { chance: 1 }), 'fisherman', { chance: 1 });
    expect(castToday(input({ curriculum: always }), rules).characters).toEqual({ puuvaim: 'knoll', fisherman: 'docks' });
    expect(castToday(input({ curriculum: setCast(always, 'puuvaim', { on: false }) }), rules).characters).toEqual({ fisherman: 'docks' });
    // a scene not open yet holds nobody
    expect(castToday(input({ curriculum: always, openScenes: haunts(['plaza']) }), rules).characters).toEqual({ fisherman: 'plaza' });
    // not enough practice yet: nobody
    expect(castToday(input({ curriculum: always, log: { bars: [] } }), rules).characters).toEqual({});
  });

  it('ft_1_82.AC23 the whole band stands on the plaza on its day, wherever its musicians would have been and however seldom they come', () => {
    const seldom = setCast(setCast(plain, 'accordionist', { chance: 0.01 }), 'fisherman', { chance: 0.01 });
    const world: WorldState = { ...empty, band: { musicians: { accordionist: { joinedOn: '1998-11-01' }, fisherman: { joinedOn: '1998-11-01' } } } };
    const on = (day: string) => castToday(input({ day, world, curriculum: seldom, openScenes: haunts(['knoll', 'docks', 'plaza']), characters: [{ ...fisherman, id: 'accordionist' }, fisherman] }), rules).characters;
    expect(on('1998-11-21')).toEqual({ accordionist: 'plaza', fisherman: 'plaza' });
    expect(on('1998-11-28')).toEqual({ accordionist: 'plaza', fisherman: 'plaza' });
    expect(on('1998-11-20')).not.toEqual({ accordionist: 'plaza', fisherman: 'plaza' });
  });

  it('ft_1_82.AC30 on a stormy evening one plays alone at the docks and everybody else is elsewhere, whoever is unwell', () => {
    const always = setCast(setCast(plain, 'puuvaim', { chance: 1 }), 'fisherman', { chance: 1 });
    const at = (wind: 0 | 3, curriculum = always, minute?: number) => castToday(input({ curriculum, ballads: ['air'], outing: { ...PLAIN_OUTING, moment: { move: 0, phase: 'dusk', wind, weather: 'clear' }, minutes: 60, ...(minute === undefined ? {} : { minute }) } }), rules);
    const calm = at(0), storm = at(3);
    expect(calm.lone).toBeUndefined();
    expect(storm.lone).toMatchObject({ tune: 'air', who: 'traveller', scene: 'docks', guest: true });
    expect(storm.characters.traveller).toBe('docks');
    expect(Object.keys(storm.characters).sort()).toEqual(['fisherman', 'puuvaim', 'traveller']);
    expect(Object.entries(storm.characters).filter(([, scene]) => scene === 'docks')).toHaveLength(1);
    // only the music brought the one alone
    expect(comesToday(storm, 'traveller')).toBe(false);
    expect(comesToday(storm, 'fisherman')).toBe(true);
    // nor is the shelter kept for one whose hours are over as the student sets out
    const early = setCast(always, 'traveller', { hours: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [[9, 12]]])) });
    expect(at(3, early, 21 * 60).lone).toBeUndefined();
  });

  it('ft_1_82.AC30 no wanderer comes into the shelter on a stormy evening either', () => {
    const docksOnce = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const day = shiftDay('1998-11-01', i);
      const at = (wind: 0 | 3) => castToday(input({ day, ballads: ['air'], openScenes: haunts(['docks', 'plaza', 'port']), curriculum: sendWanderer(plain, 'sailor', day), outing: { ...PLAIN_OUTING, moment: { move: 0, phase: 'dusk', wind, weather: 'clear' }, minutes: 60 } }), rules);
      const calm = at(0).wanderers.sailor?.scene, storm = at(3);
      if (calm) docksOnce.add(calm);
      if (storm.lone) expect(storm.wanderers.sailor?.scene).not.toBe('docks');
    }
    // they do go there on other evenings
    expect(docksOnce).toContain('docks');
  });

  it('ft_1_82.AC23 the band plays on the plaza on its day in a storm too: nobody of it sits alone at the docks', () => {
    const joined = (...ids: string[]): WorldState => ({ ...empty, band: { musicians: Object.fromEntries(ids.map((id) => [id, { joinedOn: '1998-11-01' }])) } });
    const at = (world: WorldState) => castToday(input({ day: '1998-11-21', world, ballads: ['air'], openScenes: haunts(['knoll', 'docks', 'plaza']), characters: [{ ...fisherman, id: 'traveller' }, fisherman], outing: { ...PLAIN_OUTING, moment: { move: 0, phase: 'dusk', wind: 3, weather: 'clear' }, minutes: 60 } }), rules);
    const fair = at(joined('traveller', 'fisherman'));
    expect(fair.characters).toEqual({ traveller: 'plaza', fisherman: 'plaza' });
    expect(fair.lone).toBeUndefined();
    // one who is not in the band yet still plays alone that evening
    expect(at(joined('fisherman')).lone).toMatchObject({ who: 'traveller', scene: 'docks' });
  });

  it('ft_1_82.AC33 on an evening in a style the partner is called to its scene, a guest who asks for nothing, and comes no more once kept away', () => {
    const seldom = setCast(plain, 'accordionist', { chance: 0.5 });
    const partner = { ...puuvaim, id: 'accordionist', scenes: ['knoll', 'plaza'] }, open = haunts(['knoll', 'docks', 'plaza']);
    const at = (day: string, over: Partial<CastTodayInput> = {}) => castToday(input({ day, curriculum: seldom, characters: [partner, fisherman], openScenes: open, styles: ['traveler-rumba', 'plaza-musette'], log: practised, outing: { ...PLAIN_OUTING, moment: { move: 0, phase: 'dusk', wind: 0, weather: 'clear' }, minutes: 60, minute: 17 * 60 }, ...over }), rules);
    const days = daysBetween('1998-11-18', '1999-11-17').filter((d) => at(d).lone?.partner !== undefined);
    for (const day of days) expect(at(day)).toMatchObject({ characters: { accordionist: 'plaza', traveller: 'plaza' } });
    const called = days.find((d) => at(d).lone!.partnerGuest)!, came = days.find((d) => !at(d).lone!.partnerGuest)!;
    expect([comesToday(at(called), 'accordionist'), comesToday(at(came), 'accordionist')]).toEqual([false, true]);
    expect(at(called, { curriculum: setCast(seldom, 'accordionist', { on: false }) }).lone?.tune).toBe('traveler-rumba');
    // alone in the docks' hut the traveler has it to themselves; on the plaza others may stand by
    const alone = daysBetween('1998-11-18', '1999-11-17').filter((d) => at(d).lone?.tune === 'traveler-rumba');
    for (const day of alone) expect(Object.entries(at(day).characters).filter(([, scene]) => scene === 'docks')).toEqual([['traveller', 'docks']]);
    expect(alone.length).toBeGreaterThan(30);
  });

  it('ft_1_82.AC28 the evening by the fire calls its players there, once it is dusk and unless the teacher keeps them away', () => {
    const tunes = [{ id: 'haul', kind: 'sea' }] as const, ids = ['puuvaim', 'fisherman', 'other'];
    const fireBook = { musicians: new Map(ids.map((id) => [id, { jobs: ['tune', 'second'] as const, tune: id }])), tunes };
    const other = { ...puuvaim, id: 'other' }, open = haunts(['knoll', 'docks', 'plaza']);
    const at = (day: string, phase: 'day' | 'dusk', curriculum = plain, over: Partial<CastTodayInput> = {}) => castToday(input({ day, curriculum, characters: [puuvaim, fisherman, other], openScenes: open, fireBook, log: practised, outing: { ...PLAIN_OUTING, moment: { move: 0, phase, wind: 0, weather: 'clear' }, minutes: 60, minute: 17 * 60 }, ...over }), rules);
    const day = daysBetween('1998-11-02', '1998-11-30').find((d) => at(d, 'dusk').fire !== undefined)!;
    expect(at(day, 'dusk').picked).toEqual({ puuvaim: 'knoll', fisherman: 'knoll', other: 'knoll' });
    expect(at(day, 'day').fire).toBeUndefined();
    expect(at(day, 'dusk', setCast(plain, 'fisherman', { on: false })).fire).toBeUndefined();
    expect(castToday(input({ day, characters: [puuvaim, fisherman, other], openScenes: haunts(['docks']), fireBook, log: practised, outing: { ...PLAIN_OUTING, moment: { move: 0, phase: 'dusk', wind: 0, weather: 'clear' }, minutes: 60 } }), rules).fire).toBeUndefined();
    // nor one whose hours are over by then
    expect(at(day, 'dusk', setCast(plain, 'fisherman', { hours: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [[9, 12]]])) })).fire).toBeUndefined();
  });

  it('ft_1_82.AC28 who plays by the fire is settled as the student sets out, and changes nothing of who comes today or is unwell', () => {
    const ids = ['puuvaim', 'fisherman', 'b', 'c', 'd'], fireBook = { musicians: new Map(ids.map((id) => [id, { jobs: ['tune', 'second'] as const, tune: id }])), tunes: [{ id: 'haul', kind: 'sea' }] as const };
    const seldom = ids.reduce((all, id) => setCast(all, id, { chance: 0.5 }), plain);
    const characters = [puuvaim, fisherman, ...['b', 'c'].map((id) => ({ ...puuvaim, id })), { ...puuvaim, id: 'd', meet: { ...puuvaim.meet, practiceMinutes: 90 } }];
    const at = (day: string, phase: 'day' | 'dusk', world = empty, log = practised) => castToday(input({ day, characters, fireBook, world, log, curriculum: seldom, openScenes: haunts(['knoll', 'docks', 'plaza']), outing: { ...PLAIN_OUTING, moment: { move: 0, phase, wind: 0, weather: 'clear' }, minutes: 60 } }), rules);
    const long: PracticeLog = { bars: Array.from({ length: 300 }, (_, i) => bar(i % 3, new Date(Date.UTC(1998, 9, 17, 9, 0, i * 30)).toISOString())) };
    let evenings = 0, brought = 0;
    for (const day of daysBetween('1998-11-02', '1998-12-31')) {
      const dusk = at(day, 'dusk');
      if (!dusk.fire) continue;
      evenings++;
      brought += dusk.fire.guests.length;
      expect(at(day, 'dusk', empty, long).fire?.who).toEqual(dusk.fire.who);
      expect(ids.filter((id) => comesToday(dusk, id))).toEqual(ids.filter((id) => comesToday(at(day, 'day'), id)));
    }
    expect(evenings).toBeGreaterThan(5);
    expect(brought).toBeGreaterThan(0);
  });

  describe('who is out by the playing with them (ft_1_25.AC13)', () => {
    const ids = ['puuvaim', 'fisherman', 'b', 'c', 'traveller'], open = haunts(['knoll', 'crossroads', 'docks', 'plaza']);
    const characters = [puuvaim, fisherman, ...['b', 'c', 'traveller'].map((id) => ({ ...fisherman, id }))];
    const met = Object.fromEntries(ids.map((id) => [id, { firstDay: '1998-11-01', lastDay: '1998-11-01', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 as const } }]));
    const at = (levels: Record<string, number>, day: string, over: Partial<CastTodayInput> = {}, phase: 'day' | 'dusk' = 'day', wind: 0 | 3 = 0) => {
      const played = Object.fromEntries(Object.entries(levels).map(([id, level]) => [id, { points: level - 1, on: '1998-11-01', of: 10, right: 10, worth: 1 }]));
      return castToday(input({ day, characters, openScenes: open, world: { ...empty, met }, outing: { ...PLAIN_OUTING, moment: { move: 0, phase, wind, weather: 'clear' }, world: { met }, minutes: 60, played }, ...over }), rules);
    };
    const days = daysBetween('1998-11-02', '1999-01-31'), high = Object.fromEntries(ids.map((id) => [id, 5]));
    const crowds = (cast: Record<string, string>) => Object.values(cast).filter((scene, i, all) => all.indexOf(scene) !== i).length;

    it('ft_1_25.AC13 two are out, each in a place of its own', () => {
      for (const day of days) {
        const { picked } = at({ fisherman: 5 }, day);
        expect(Object.keys(picked)).toHaveLength(2);
        expect(crowds(picked)).toBe(0);
      }
    });

    it('ft_1_25.AC13 three are out once two have the level to stand together, and only those ever share a place', () => {
      const mixed = days.map((day) => at({ fisherman: 6, b: 5 }, day).picked), all = days.map((day) => at(high, day).picked);
      for (const picked of [...mixed, ...all]) expect(Object.keys(picked)).toHaveLength(3);
      for (const picked of mixed) {
        const shared = Object.keys(picked).filter((id) => Object.entries(picked).some(([other, scene]) => other !== id && scene === picked[id]));
        expect(shared.every((id) => id === 'fisherman' || id === 'b')).toBe(true);
      }
      expect(all.some((picked) => crowds(picked) > 0)).toBe(true);
    });

    it('ft_1_25.AC13 one place alone holds one of them', () => {
      expect(Object.keys(at({}, days[0]!, { openScenes: haunts(['docks']) }).picked)).toHaveLength(1);
    });

    it('ft_1_25.AC14 the evening by the fire has its three players once they are friends who may stand together, and nobody else is out then', () => {
      const fireBook = { musicians: new Map(ids.map((id) => [id, { jobs: ['tune', 'second'] as const, tune: id }])), tunes: [{ id: 'haul', kind: 'sea' }] as const };
      const evenings = days.map((day) => at(high, day, { fireBook }, 'dusk')).filter((cast) => cast.fire !== undefined);
      expect(days.some((day) => at({ b: 9, c: 9 }, day, { fireBook }, 'dusk').fire)).toBe(false);
      expect(evenings.length).toBeGreaterThan(5);
      for (const { picked, fire } of evenings) expect(new Set(Object.keys(picked))).toEqual(new Set(fire!.who));
    });

    it('ft_1_25.AC14 the one who plays alone in a storm is one of as many as are out, and an evening for two has both', () => {
      for (const day of days) {
        const { picked, lone } = at({}, day, { ballads: ['air'] }, 'dusk', 3);
        expect(lone).toBeDefined();
        expect([Object.keys(picked).length, picked.traveller]).toEqual([2, 'docks']);
        // one the student does not know yet takes a place too
        const { traveller, ...known } = met, unknown = { ...PLAIN_OUTING, moment: { move: 0, phase: 'dusk', wind: 3, weather: 'clear' }, world: { met: known }, minutes: 60, played: {} } as const;
        expect(traveller).toBeDefined();
        const brought = at({}, day, { ballads: ['air'], outing: unknown });
        expect(Object.keys(brought.picked)).toHaveLength(2);
        expect([brought.lone?.guest, comesToday(brought, 'traveller')]).toEqual([true, false]);
      }
      expect(days.some((day) => at({ fisherman: 9 }, day, { styles: ['knoll-labajalg'] }, 'dusk').lone)).toBe(false);
      const duos = days.map((day) => at(high, day, { styles: ['knoll-labajalg'] }, 'dusk')).filter(({ lone }) => lone?.partner !== undefined);
      expect(duos.length).toBeGreaterThan(5);
      for (const { picked } of duos) expect(picked).toMatchObject({ fisherman: 'knoll', traveller: 'knoll' });
      // a third may be out with them, never beside one of a low level
      for (const day of days) {
        const { picked, lone } = at({ fisherman: 5, b: 5, c: 5 }, day, { styles: ['knoll-labajalg'] }, 'dusk');
        if (lone?.partner) expect(Object.values(picked).filter((scene) => scene === 'knoll')).toHaveLength(2);
      }
    });

    describe('friends who meet to play (ft_1_82 rule 27)', () => {
      const fireBook = { musicians: new Map(ids.map((id) => [id, { jobs: ['tune', 'second'] as const, tune: id }])), tunes: [] }, jam = { fireBook, rhythm: ['traveller', 'puuvaim'] };

      it('ft_1_82.AC39 with two friends there is a jam on every walk out, by day and in a storm, and a beginner finds none', () => {
        for (const day of days) for (const [phase, wind] of [['day', 0], ['dusk', 3]] as const) {
          expect(at({}, day, jam, phase, wind).jams).toBeUndefined();
          expect(at({ fisherman: 5, b: 9 }, day, jam, phase, wind).jams).toBeUndefined();
          const { jams, picked } = at({ traveller: 5, b: 5 }, day, { ...jam, ballads: ['air'] }, phase, wind);
          expect(jams).toHaveLength(1);
          for (const id of jams![0]!.who) expect(picked[id]).toBe(jams![0]!.scene);
        }
      });

      it('ft_1_82.AC39 those who come only to play are guests who ask for nothing, and take nobody\'s place', () => {
        let guests = 0;
        for (const day of days) {
          const cast = at(high, day, jam), own = Object.keys(cast.picked).filter((id) => comesToday(cast, id));
          expect(own).toHaveLength(3);
          for (const id of cast.jams!.flatMap((j) => j.guests)) { guests++; expect(own).not.toContain(id); }
        }
        expect(guests).toBeGreaterThan(5);
      });

      it('ft_1_82.AC39 those of a low level come as often as with no music, however many places friends could fill', () => {
        const out = (over: Partial<CastTodayInput>, level: number) => days.reduce((sum, day) => {
          const outing = { ...PLAIN_OUTING, world: { met }, minutes: 60, level, played: Object.fromEntries(['traveller', 'b'].map((id) => [id, { points: 9, on: '1998-11-01', of: 10, right: 10, worth: 1 }])) };
          return sum + Object.keys(at({}, day, { ...over, outing }).picked).filter((id) => id !== 'traveller' && id !== 'b').length;
        }, 0);
        const quiet = out({}, 1);
        for (const level of [1, 16]) expect(out(jam, level)).toBeGreaterThanOrEqual(quiet * 0.95);
      });

      it('ft_1_82.AC39 one of a low level stands where nobody plays', () => {
        for (const day of days) {
          const { jams, picked } = at({ traveller: 9, b: 9 }, day, jam);
          for (const id of Object.keys(picked).filter((id) => id !== 'traveller' && id !== 'b')) expect(jams!.map(({ scene }) => scene)).not.toContain(picked[id]);
        }
      });
    });

    it('ft_1_25.AC13 a wanderer who comes by itself takes the place of the last of them, one the teacher sends comes besides', () => {
      const answers = new Set(['home', 'pulse'] as const), alone = days.map((day) => at({}, day, { answers, player: 'p' })).filter((cast) => cast.wanderers.sailor);
      expect(alone.length).toBeGreaterThan(3);
      for (const cast of alone) {
        expect([Object.keys(cast.picked).length, Object.keys(cast.characters).length]).toEqual([1, 1]);
        expect(Object.values(cast.picked)).not.toContain(cast.wanderers.sailor!.scene);
      }
      const sent = at({}, days[0]!, { curriculum: sendWanderer(plain, 'sailor', days[0]!) });
      expect([Object.keys(sent.picked).length, sent.wanderers.sailor !== undefined]).toEqual([2, true]);
    });

    it('ft_1_25.AC13 one whose hours are over as the student sets out leaves its place to the next', () => {
      const early = ['puuvaim', 'fisherman', 'b'].reduce((all, id) => setCast(all, id, { hours: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [[9, 10]] as const])) }), plain);
      for (const day of days.slice(0, 20)) {
        const cast = at({}, day, { curriculum: early, minute: 17 * 60, outing: { ...PLAIN_OUTING, world: { met }, minutes: 60, minute: 17 * 60, played: {} } });
        expect(new Set(Object.keys(cast.characters))).toEqual(new Set(['c', 'traveller']));
      }
    });
  });

  it('ft_1_73.AC2 its hours decide when a character stands in its scene, never whether it is the one unwell today; just made well, it stays while the student is with it', () => {
    const hours = setCast(plain, 'puuvaim', { chance: 1, hours: { 3: [[9, 10]] } });
    const cast = (minute: number) => castToday(input({ curriculum: hours, minute }), rules);
    const inside = cast(9 * 60 + 30), over = cast(11 * 60);
    expect(over.characters.puuvaim).toBeUndefined();
    const unwell = (today: typeof inside) => unwellToday([puuvaim].filter((c) => today.picked[c.id] !== undefined), empty, '1998-11-18', new Set(['reach']), 'p');
    expect([unwell(inside), unwell(over)]).toEqual(['puuvaim', 'puuvaim']);
    expect(keptStanding(over.characters, over.picked, 'puuvaim')).toEqual({ ...over.characters, puuvaim: 'knoll' });
    expect(keptStanding(over.characters, over.picked, null)).toBe(over.characters);
    // one not here at all today is not brought by it
    expect(keptStanding({}, {}, 'puuvaim')).toEqual({});
    const well = Array.from({ length: AILMENT_RULES.rounds }).reduce<WorldState>((w) => helpRound(w, 'puuvaim', true, '1998-11-18', 'broken-branch'), empty);
    expect(unwellToday([puuvaim], well, '1998-11-18', new Set(['reach']), 'p')).toBeNull();
  });

  describe('a homesick wanderer comes by itself on some days (ft_1_73.AC7)', () => {
    const home = new Set(['home'] as const), DAYS = Array.from({ length: 200 }, (_, i) => new Date(Date.UTC(1998, 0, 1 + i)).toISOString().slice(0, 10));
    const none = { log: { bars: [] }, player: 'p', answers: home };
    const comes = (day: string, over: Partial<CastTodayInput> = {}) => castToday(input({ ...none, day, ...over }), rules).wanderers.sailor !== undefined;
    const first = DAYS.find((d) => comes(d))!;

    it('ft_1_73.AC7 on about one day in four, the same all day, with a learned piece to ask for once it is well', () => {
      const share = DAYS.filter((d) => comes(d)).length / DAYS.length;
      expect(share).toBeGreaterThan(0.15);
      expect(share).toBeLessThan(0.35);
      expect(castToday(input({ ...none, day: first }), rules).wanderers).toEqual({ sailor: { scene: expect.any(String), piece: 'a' } });
    });

    it('ft_1_73.AC7 never for a student who cannot help it, nor when the teacher switched it off or gave it a piece', () => {
      for (const day of DAYS) {
        expect(comes(day, { answers: new Set(['reach']) })).toBe(false);
        expect(comes(day, { answers: undefined })).toBe(false);
        expect(comes(day, { learned: [] })).toBe(false);
        expect(comes(day, { curriculum: setCast(plain, 'sailor', { on: false }) })).toBe(false);
        expect(comes(day, { curriculum: setCast(plain, 'sailor', { piece: 'b' }) })).toBe(false);
      }
    });

    it('ft_1_73.AC7 ft_1_73.AC9 helped in part it comes every day for some days, then on its share of days again; made well it stays that day, and then is away', () => {
      const begun = helpRound(empty, 'sailor', true, DAYS[0]!, 'far-home'), came = DAYS.map((day) => comes(day, { world: begun }));
      expect(came.slice(0, AILMENT_RULES.waitDays)).toEqual(Array.from({ length: AILMENT_RULES.waitDays }, () => true));
      expect(came.slice(AILMENT_RULES.waitDays)).toEqual(DAYS.slice(AILMENT_RULES.waitDays).map((day) => comes(day)));
      const well = Array.from({ length: AILMENT_RULES.rounds }).reduce<WorldState>((w) => helpRound(w, 'sailor', true, first, 'far-home'), empty);
      const after = DAYS.slice(DAYS.indexOf(first));
      expect(after.slice(0, AILMENT_RULES.wellDays).map((day) => comes(day, { world: well }))).toEqual([true, ...Array.from({ length: AILMENT_RULES.wellDays - 1 }, () => false)]);
      expect(after.some((day, i) => i >= AILMENT_RULES.wellDays && comes(day, { world: well }))).toBe(true);
    });

    it('ft_1_73.AC2 not on a day another is unwell with help begun, nor the day another was made well', () => {
      const always = setCast(plain, 'puuvaim', { chance: 1 }), both = { log: practised, answers: new Set(['home', 'reach'] as const), curriculum: always };
      expect(comes(first, both)).toBe(true);
      expect(comes(first, { ...both, world: helpRound(empty, 'puuvaim', true, first, 'broken-branch') })).toBe(false);
      expect(comes(first, { ...both, world: { ...empty, helped: { puuvaim: { rounds: 0, wellOn: first } } } })).toBe(false);
    });
  });

  it('ft_1_50.AC8 a character picked for the day stands in its scene only inside its hours; with no minute given, all day', () => {
    // the test's day is a Wednesday (3)
    const always = setCast(setCast(plain, 'puuvaim', { chance: 1, hours: { 3: [[16, 18]] } }), 'fisherman', { chance: 1 });
    expect(castToday(input({ curriculum: always, minute: 15 * 60 + 59 }), rules).characters).toEqual({ fisherman: 'docks' });
    expect(castToday(input({ curriculum: always, minute: 16 * 60 }), rules).characters).toEqual({ puuvaim: 'knoll', fisherman: 'docks' });
    expect(castToday(input({ curriculum: always, minute: 18 * 60 }), rules).characters).toEqual({ fisherman: 'docks' });
    expect(castToday(input({ curriculum: always }), rules).characters).toEqual({ puuvaim: 'knoll', fisherman: 'docks' });
  });

  it('ft_1_50.AC8 a character picked for the day comes and goes as its hours open and close while the student stays', () => {
    const always = setCast(setCast(plain, 'puuvaim', { chance: 1, hours: { 3: [[16, 18]] } }), 'fisherman', { chance: 1 });
    const { picked, characters } = castToday(input({ curriculum: always, minute: 15 * 60 }), rules);
    expect(characters).toEqual({ fisherman: 'docks' });
    const at = (minute: number) => inHours(picked, always, '1998-11-18', minute, rules.presence);
    expect(at(16 * 60)).toEqual({ puuvaim: 'knoll', fisherman: 'docks' });
    expect(at(18 * 60)).toEqual({ fisherman: 'docks' });
  });

  describe('who stands in another place now (ft_1_22.AC15)', () => {
    const day = '1998-11-18', always = setCast(setCast(plain, 'puuvaim', { chance: 1, hours: { 3: [[16, 18]] } }), 'fisherman', { chance: 1 });
    const cast = { ...castToday(input({ curriculum: always, minute: 17 * 60 }), rules), wanderers: { sailor: { scene: 'port', piece: 'a' } } };
    const from = (scene: string, now: { day?: string; minute?: number } = {}, shown: string[] = []) =>
      standingElsewhere(cast, always, day, { day, minute: 17 * 60, ...now }, { scene, shown: new Set(shown) }, rules.presence);

    it('ft_1_22.AC15 tells of characters and wanderers by their scene, and of nobody who stands here', () => {
      expect(from('knoll')).toEqual([{ id: 'fisherman', scene: 'docks' }, { id: 'sailor', scene: 'port' }]);
      expect(from('docks')).toEqual([{ id: 'puuvaim', scene: 'knoll' }, { id: 'sailor', scene: 'port' }]);
    });

    it('ft_1_22.AC15 leaves out one whose hours closed since the cast was read', () => {
      expect(from('docks', { minute: 18 * 60 })).toEqual([{ id: 'sailor', scene: 'port' }]);
    });

    it('ft_1_22.AC15 tells of nobody once the day has turned', () => {
      expect(from('docks', { day: '1998-11-19', minute: 5 })).toEqual([]);
    });

    it('ft_1_22.AC15 leaves out one who is shown here whatever the day says, as to a power user', () => {
      expect(from('knoll', {}, ['fisherman', 'puuvaim'])).toEqual([{ id: 'sailor', scene: 'port' }]);
    });
  });

  it('ft_1_37.AC6 a wanderer sent for today stands in an open scene and asks for a learned piece; with none learned it does not come', () => {
    const sent = sendWanderer(plain, 'sailor', '1998-11-18');
    const today = castToday(input({ curriculum: sent }), rules).wanderers;
    expect(today['sailor']?.piece).toBe('a');
    expect(['knoll', 'port']).toContain(today['sailor']?.scene);
    expect(castToday(input({ curriculum: sent, learned: [] }), rules).wanderers).toEqual({});
    expect(castToday(input({ curriculum: sent, day: '1998-11-19' }), rules).wanderers).toEqual({});
  });

  it('ft_1_22.AC16 a wanderer asks for another piece than it was last played on an earlier day, and what it hears today changes nothing today', () => {
    for (const day of Array.from({ length: 12 }, (_, i) => `1998-11-${String(i + 10)}`)) {
      const piece = (gifts: WorldState['wandererGifts']) => castToday(input({ day, curriculum: sendWanderer(plain, 'sailor', day), learned: ['a', 'b'], world: { ...empty, ...(gifts ? { wandererGifts: gifts } : {}) } }), rules).wanderers.sailor?.piece;
      const gift = (on: string) => [{ day: on, wanderer: 'sailor', item: 'copper-coin', piece: 'b' }];
      expect(piece(gift('1998-11-01'))).toBe('a');
      expect(piece(gift(day))).toBe(piece(undefined));
    }
  });
});

describe("the wanderer's play (ft_1_37.AC7)", () => {
  const heard: BarPlay[] = [
    bar(0, '1998-11-25T10:00:00.000Z'),
    bar(1, '1998-11-25T10:00:10.000Z', { firstTry: 2 }),
    bar(2, '1998-11-25T10:00:20.000Z'),
  ];
  it('ft_1_37.AC7 hears the first whole play after it asked: the notes right first try of the notes', () => {
    expect(wandererPlay({ bars: heard }, 'a', 3, '1998-11-25T09:30:00.000Z')).toEqual({ right: 10, notes: 12, share: 10 / 12 });
    expect(wandererPlay({ bars: heard }, 'a', 3, '1998-11-25T11:00:00.000Z')).toBeNull();
    expect(wandererPlay({ bars: heard.slice(0, 2) }, 'a', 3, '1998-11-25T09:30:00.000Z')).toBeNull();
  });
});
