import { describe, expect, it } from 'vitest';
import type { MetRecord } from '../island/worldState';
import { recallsOf, TITLE_FITS, type RecallInput } from './recall';

const met: MetRecord = { firstDay: '2000-01-01', lastDay: '2000-01-10', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } };
const turn = (token: 'student' | 'visitor') => ({ token });
const at = (day: string, outcome: 'won' | 'lost' | 'left', turns = [turn('student'), turn('student'), turn('visitor'), turn('student')]) => ({ at: `${day}T10:00:00Z`, visitor: 'oak', outcome, turns });
const base: RecallInput = { character: 'oak', met, today: '2000-01-12', phase: 'day', wind: 1, exchanges: [], learned: [], dayOf: (iso) => iso.slice(0, 10) };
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
    // on the day of a meeting too
    expect(kinds({ ...waiting, today: '2000-01-11' }).slice(0, 2)).toEqual(['healed', 'answers']);
  });

  it('ft_1_22.AC14 what it has told it never tells again, and what came later that day it does', () => {
    const told = { met: { ...met, toldAt: '2000-01-10T12:00:00Z' }, wellOn: '2000-01-09', mineOn: ['2000-01-09'] };
    expect(kinds({ ...told, exchanges: [at('2000-01-10', 'won')], learned: [{ title: 'Old', at: '2000-01-10T09:00:00Z' }] })).toEqual(['plain']);
    expect(kinds({ ...told, today: '2000-01-10', learned: [{ title: 'New', at: '2000-01-10T13:00:00Z' }] })).toEqual(['learned', 'again', 'plain']);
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

  it('ft_1_22.AC14 in a save from before the telling was kept, met earlier today, only the moment is left to speak of', () => {
    const today = '2000-01-10';
    expect(kinds({ today, exchanges: [at(today, 'won')], learned: [{ title: 'New', at: `${today}T10:00:00Z` }], mineOn: [today], wellOn: today })).toEqual(['again', 'plain']);
  });
});

describe('what a character says of the moment (ft_1_22.AC14)', () => {
  it('ft_1_22.AC14 speaks of a storm, a calm and the hour that is on the picture', () => {
    expect(kinds({ wind: 3, phase: 'night' }).sort()).toEqual(['night', 'plain', 'storm']);
    expect(kinds({ wind: 0, phase: 'dusk' }).sort()).toEqual(['calm', 'dusk', 'plain']);
    expect(kinds({ phase: 'dawn' }).sort()).toEqual(['dawn', 'plain']);
  });
});
