import { describe, expect, it } from 'vitest';
import { meetCharacter, memoriesTold } from '../island/presenceRules';
import type { MetRecord, WorldState } from '../island/worldState';
import { Random } from '../random';
import { ofTheMoment, recallsOf, tellsHum, TITLE_FITS, type RecallInput } from './recall';

const met: MetRecord = { firstDay: '2000-01-01', lastDay: '2000-01-10', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } };
const turn = (token: 'student' | 'visitor') => ({ token });
const at = (day: string, outcome: 'won' | 'lost' | 'left', turns = [turn('student'), turn('student'), turn('visitor'), turn('student')]) => ({ at: `${day}T10:00:00Z`, visitor: 'oak', outcome, turns });
const base: RecallInput = { character: 'oak', met, today: '2000-01-12', phase: 'day', wind: 1, exchanges: [], tugs: [], learned: [], dayOf: (iso) => iso.slice(0, 10) };
const kinds = (input: Partial<RecallInput>) => recallsOf({ ...base, ...input }).map((r) => r.kind);

describe('what a character remembers of the student (ft_1_22.AC14)', () => {
  it('ft_1_22.AC14 remembers nothing of a student it never met', () => {
    expect(recallsOf({ ...base, met: undefined, exchanges: [at('2000-01-10', 'won')], wind: 3 })).toEqual([]);
  });

  it('ft_1_22.AC14 tells the answers of the exchange won at the last meeting, the latest one', () => {
    const exchanges = [at('2000-01-10', 'lost'), at('2000-01-10', 'won')];
    expect(recallsOf({ ...base, exchanges })[0]).toEqual({ kind: 'answers', words: { right: 3, total: 4 } });
  });

  it('ft_1_22.AC14 a lost exchange is a song left to finish, and one left early is not mentioned', () => {
    expect(kinds({ exchanges: [at('2000-01-10', 'lost')] })[0]).toBe('unfinished');
    expect(kinds({ exchanges: [at('2000-01-10', 'left')] })).toEqual(['plain']);
  });

  it('ft_1_22.AC14 an exchange left early does not hide the one finished before it', () => {
    expect(kinds({ exchanges: [at('2000-01-10', 'won'), at('2000-01-11', 'left')] })[0]).toBe('answers');
  });

  it('ft_1_22.AC14 what happened since it last told its memories is kept until it can tell them, however often they met meanwhile', () => {
    const waiting = { met: { ...met, lastDay: '2000-01-11', toldAt: '2000-01-09T12:00:00Z' }, exchanges: [at('2000-01-10', 'won')], wellOn: '2000-01-10' };
    expect(kinds(waiting).slice(0, 2)).toEqual(['healed', 'answers']);
    expect(kinds({ ...waiting, today: '2000-01-11' }).slice(0, 2)).toEqual(['healed', 'answers']);
  });

  it('ft_1_22.AC14 what it has told it never tells again, and what came later that day it does', () => {
    const told = { met: { ...met, toldAt: '2000-01-10T12:00:00Z' }, wellOn: '2000-01-09', mineOn: ['2000-01-09'] };
    expect(kinds({ ...told, exchanges: [at('2000-01-10', 'won')], learned: [{ title: 'Old', at: '2000-01-10T09:00:00Z' }] })).toEqual(['plain']);
    expect(kinds({ ...told, today: '2000-01-10', learned: [{ title: 'New', at: '2000-01-10T13:00:00Z' }] })).toEqual(['learned', 'again', 'plain']);
  });

  it('ft_1_95.AC4 its tune heard by a friend is the first thing it speaks of, on the same day too, and once', () => {
    const carried = [{ name: 'Fisherman', title: 'Old', at: '2000-01-10T10:00:00Z' }, { name: 'Fiddler', title: 'New', at: '2000-01-10T13:00:00Z' }];
    const told = { met: { ...met, toldAt: '2000-01-10T12:00:00Z' }, today: '2000-01-10', carried };
    expect(recallsOf({ ...base, ...told, exchanges: [at('2000-01-11', 'won')] })[0]).toEqual({ kind: 'carried', words: { name: 'Fiddler', tune: 'New' } });
    expect(kinds({ ...told, met: { ...met, toldAt: '2000-01-10T14:00:00Z' } })).toEqual(['again', 'plain']);
  });

  it('ft_1_95.AC2 while its tune is on its way it tells where the one stands who waits for it, after its memories and before the moment', () => {
    const sentTo = { name: 'Fisherman', place: 'at the docks' };
    expect(recallsOf({ ...base, sentTo, hummed: { title: 'A Tune', as: 'hummed' } })[0]).toEqual({ kind: 'sent', words: sentTo });
    expect(kinds({ sentTo, wellOn: '2000-01-10' }).slice(0, 2)).toEqual(['healed', 'sent']);
  });

  /** Lives through `days` as the scene does: what happened that morning, then a talk at noon that is taken up by help on some days. */
  function live(days: readonly { readonly well?: boolean; readonly mine?: boolean; readonly won?: boolean; readonly ill?: boolean }[], start?: MetRecord): string[][] {
    let world: WorldState = { flags: [], items: [], met: start ? { oak: start } : {}, teacherVisits: [] };
    const exchanges: ReturnType<typeof at>[] = [], mineOn: string[] = [];
    let wellOn: string | undefined;
    return days.map((day, i) => {
      const today = `2000-02-${String(i + 1).padStart(2, '0')}`;
      if (day.well) wellOn = today;
      if (day.mine) mineOn.push(today);
      if (day.won) exchanges.push(at(today, 'won'));
      const said = day.ill ? [] : recallsOf({ ...base, met: world.met.oak, today, exchanges, mineOn, wellOn }).map((r) => r.kind).filter((kind) => !ofTheMoment(kind));
      if (!day.ill && world.met.oak) world = memoriesTold(world, 'oak', `${today}T12:00:00Z`, 'l.x');
      world = meetCharacter(world, 'oak', today);
      return said;
    });
  }

  it('ft_1_22.AC14 a phrase made the student\'s and being made well are told once, on the next day', () => {
    expect(live([{}, {}, { mine: true, well: true }, {}, {}])).toEqual([[], [], [], ['mine', 'healed'], []]);
  });

  it('ft_1_22.AC14 a new student\'s first exchange waits while the character is unwell on the next days', () => {
    expect(live([{ won: true }, { ill: true }, { ill: true }, {}, {}])).toEqual([[], [], [], ['answers'], []]);
  });

  it('ft_1_22.AC14 in any order of days every memory comes up at exactly one talk', () => {
    const random = new Random('recall days'), some = (share: number) => random.next() < share;
    for (let run = 0; run < 300; run++) {
      const days = Array.from({ length: 25 }, () => ({ well: some(0.1), mine: some(0.1), won: some(0.3), ill: some(0.3) }));
      const told = live([{}, ...days, {}, {}], run % 2 ? { ...met, lastDay: '2000-01-31' } : undefined);
      const by = (kind: string) => told.filter((kinds) => kinds.includes(kind)).length;
      // each telling day tells what gathered since the telling day before: once for a kind, however many there were
      const gathered = (what: 'well' | 'mine' | 'won', from: 'noon' | 'nextDay') => {
        let waiting = 0, tellings = 0;
        [{}, ...days, {}, {}].forEach((day: { well?: boolean; mine?: boolean; won?: boolean; ill?: boolean }, i, all) => {
          const seen = from === 'noon' ? day : (all[i - 1] ?? {});
          if ((seen as typeof day)[what]) waiting++;
          if (!day.ill && waiting > 0) { tellings++; waiting = 0; }
        });
        return tellings;
      };
      expect([by('mine'), by('answers')], JSON.stringify(days)).toEqual([gathered('mine', 'nextDay'), gathered('won', 'noon')]);
    }
  });

  it('ft_1_22.AC14 it remembers how the last tug went, its own only, once, and of a tug and an exchange the later one', () => {
    const tug = (day: string, won: boolean, characterId = 'oak') => ({ at: `${day}T10:00:00Z`, characterId, won });
    expect(kinds({ tugs: [tug('2000-01-10', false), tug('2000-01-11', true)] })).toEqual(['tugWon', 'plain']);
    expect(kinds({ tugs: [tug('2000-01-11', false)] })).toEqual(['tugLost', 'plain']);
    expect(kinds({ tugs: [tug('2000-01-11', true, 'kiur')] })).toEqual(['plain']);
    expect(kinds({ tugs: [tug('2000-01-11', true)], met: { ...met, toldAt: '2000-01-11T12:00:00Z' } })).toEqual(['plain']);
    expect(kinds({ tugs: [tug('2000-01-11', true)], exchanges: [at('2000-01-10', 'won')] })).toEqual(['tugWon', 'plain']);
    expect(kinds({ tugs: [tug('2000-01-10', true)], exchanges: [at('2000-01-11', 'won')] })).toEqual(['answers', 'plain']);
  });

  it('ft_1_22.AC14 a tune whose title is too long for a line is told without it', () => {
    expect(recallsOf({ ...base, learned: [{ title: 'x'.repeat(TITLE_FITS + 1), at: '2000-01-11T10:00:00Z' }] })[0]).toEqual({ kind: 'newTune' });
  });

  it('ft_1_22.AC14 an exchange before the last meeting, or with somebody else, is not mentioned', () => {
    expect(kinds({ exchanges: [at('2000-01-08', 'won')] })).toEqual(['plain']);
    expect(kinds({ exchanges: [{ ...at('2000-01-10', 'won'), visitor: 'other' }] })).toEqual(['plain']);
  });

  it('ft_1_22.AC14 music comes first: its own tune made the student\'s, then the piece learned last, then the exchange', () => {
    const input = {
      exchanges: [at('2000-01-10', 'won')],
      learned: [{ title: 'Old', at: '2000-01-09T10:00:00Z' }, { title: 'New', at: '2000-01-12T10:00:00Z' }, { title: 'Before', at: '2000-01-11T10:00:00Z' }],
      mineOn: ['2000-01-11'],
    };
    const recalls = recallsOf({ ...base, ...input });
    expect(recalls.map((r) => r.kind)).toEqual(['mine', 'learned', 'answers', 'plain']);
    expect(recalls[1]!.words).toEqual({ piece: 'New' });
  });

  it('ft_1_22.AC14 remembers being made well at the last meeting, and counts the days once a week has gone by', () => {
    expect(kinds({ wellOn: '2000-01-10' })[0]).toBe('healed');
    expect(kinds({ wellOn: '2000-01-05' })).toEqual(['plain']);
    expect(kinds({ today: '2000-01-16' })).toEqual(['plain']);
    expect(recallsOf({ ...base, today: '2000-01-17' })[0]).toEqual({ kind: 'away', words: { days: 7 } });
  });

  it('ft_1_22.AC14 a save from before the telling was kept counts from the start of the last meeting\'s day', () => {
    const today = '2000-01-10';
    expect(kinds({ today, exchanges: [at(today, 'won')], learned: [{ title: 'New', at: `${today}T10:00:00Z` }], mineOn: [today], wellOn: today })).toEqual(['learned', 'answers', 'again', 'plain']);
    expect(kinds({ exchanges: [at('2000-01-09', 'won')], wellOn: '2000-01-09' })).toEqual(['plain']);
  });
});

describe('what a character says of the moment (ft_1_22.AC14)', () => {
  it('ft_1_22.AC15 it may say who stands elsewhere now, after anything it remembers', () => {
    const elsewhere = [{ id: 'fisherman', place: 'at the docks' }, { id: 'traveller', place: 'on the plaza' }];
    expect(recallsOf({ ...base, elsewhere })).toEqual([{ kind: 'plain' }, { kind: 'sees', of: 'fisherman', words: { place: 'at the docks' } }, { kind: 'sees', of: 'traveller', words: { place: 'on the plaza' } }]);
    expect(kinds({ elsewhere, exchanges: [at('2000-01-10', 'won')] })[0]).toBe('answers');
    expect(recallsOf({ ...base, met: undefined, elsewhere })).toEqual([]);
  });

  it('ft_1_82.AC13 it tells which tune it was humming, after anything it remembers and before the moment', () => {
    const hummed = { title: 'Billy Boy', as: 'hummed' as const };
    expect(recallsOf({ ...base, hummed })).toEqual([{ kind: 'hummed', words: { tune: 'Billy Boy' } }, { kind: 'plain' }]);
    // a memory with a tune in it comes first, and leaves the hum to be told at the next press
    const carried = [{ name: 'Fiddler', title: 'A Tune', at: '2000-01-11T12:00:00Z' }];
    expect(tellsHum(recallsOf({ ...base, hummed }))).toBe(true);
    expect(recallsOf({ ...base, hummed, carried })[0]!.kind).toBe('carried');
    expect(tellsHum(recallsOf({ ...base, hummed, carried }))).toBe(false);
    expect(kinds({ hummed: { ...hummed, as: 'hummedBook' } })).toEqual(['hummedBook', 'plain']);
    expect(kinds({ hummed: { ...hummed, as: 'hummedYours' } })).toEqual(['hummedYours', 'plain']);
    expect(kinds({ hummed, exchanges: [at('2000-01-10', 'won')] })).toEqual(['answers', 'hummed', 'plain']);
    expect(kinds({ hummed: null })).toEqual(['plain']);
    expect(ofTheMoment('hummed')).toBe(false);
  });

  it('ft_1_25.AC10 it may say how many pieces it still waits for, after anything it remembers', () => {
    expect(recallsOf({ ...base, tunesLeft: 2 })).toEqual([{ kind: 'waits', words: { left: 2 } }, { kind: 'plain' }]);
    expect(kinds({ tunesLeft: 2, exchanges: [at('2000-01-10', 'won')] })[0]).toBe('answers');
    expect(kinds({ tunesLeft: null })).toEqual(['plain']);
  });

  it('ft_1_22.AC14 speaks of a storm, a calm and the hour that is on the picture', () => {
    expect(kinds({ wind: 3, phase: 'night' }).sort()).toEqual(['night', 'plain', 'storm']);
    expect(kinds({ wind: 0, phase: 'dusk' }).sort()).toEqual(['calm', 'dusk', 'plain']);
    expect(kinds({ phase: 'dawn' }).sort()).toEqual(['dawn', 'plain']);
  });
});
