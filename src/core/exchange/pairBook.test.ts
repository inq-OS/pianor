import { describe, expect, it } from 'vitest';
import { worldDocument } from '../save/documents';
import type { Pair } from '../phrases';
import { pairBook, recordAnswers } from './pairBook';

const pair = (piece: string, n: number): Pair => {
  const phrase = (from: number, endsHome: boolean) => ({ piece, bars: { from, to: from + 1 }, letter: 'A', endsHome, cut: { reason: 'rest' as const, sure: true } });
  return { id: `${piece}@${n}`, piece, question: phrase(n, false), answer: phrase(n + 2, true), kind: 'question-answer', confidence: 'sure', because: ['rest', 'rest'] };
};
const world = { flags: [], items: [], met: {}, teacherVisits: [] };

describe('pairs in the book (ft_1_22.AC11, AC12)', () => {
  it('ft_1_22.AC11 a piece played through well on two different days enters the book as heard, from the second day (d362)', () => {
    const pairs = [pair('song', 0)];
    expect(pairBook({ pairs, learnedOn: {}, world, wellOn: { song: ['2000-01-03', '2000-01-03'] } })).toEqual([]);
    expect(pairBook({ pairs, learnedOn: {}, world, wellOn: { song: ['2000-01-05', '2000-01-03', '2000-01-03'] } })).toEqual([{ pair: 'song@0', state: 'heard', heardOn: '2000-01-05' }]);
    // learned in Learn stays mine
    expect(pairBook({ pairs, learnedOn: { song: '2000-01-04' }, world, wellOn: { song: ['2000-01-01', '2000-01-02'] } })[0]).toMatchObject({ state: 'mine' });
  });

  it('ft_1_22.AC11 a save of today lists its learned pieces\' pairs as mine, with no migration', () => {
    const loaded = worldDocument.parse(JSON.stringify({ schemaVersion: 1, ...world }));
    const book = pairBook({ pairs: [pair('twinkle', 0), pair('twinkle', 4), pair('other', 0)], learnedOn: { twinkle: '2000-01-01' }, world: loaded });
    expect(book).toEqual([
      { pair: 'twinkle@0', state: 'mine', heardOn: '2000-01-01', mineOn: '2000-01-01' },
      { pair: 'twinkle@4', state: 'mine', heardOn: '2000-01-01', mineOn: '2000-01-01' },
    ]);
  });

  it('ft_1_22.AC11 a taught piece\'s pairs are heard from the day it was taught; unsure pairs are left out', () => {
    const w = { ...world, met: { oak: { firstDay: '2000-01-01', lastDay: '2000-01-05', taught: ['song'], taughtOn: { song: '2000-01-03' }, tugs: { won: 0, lost: 0, bestLevel: 0 as const } } } };
    const unsure = { ...pair('song', 8), confidence: 'unsure' as const };
    expect(pairBook({ pairs: [pair('song', 0), unsure], learnedOn: {}, world: w })).toEqual([{ pair: 'song@0', state: 'heard', heardOn: '2000-01-03' }]);
  });

  it('ft_1_22.AC12 a heard pair becomes mine when answered clean on a later day, never the same day', () => {
    const asked = [{ pair: 'song@0', wrong: 0 }, { pair: 'song@4', wrong: 1 }];
    let w = recordAnswers(world, asked, '2000-01-05');
    const book = () => pairBook({ pairs: [pair('song', 0), pair('song', 4)], learnedOn: {}, world: w });
    expect(book().map((b) => b.state)).toEqual(['heard', 'heard']);
    w = recordAnswers(w, asked, '2000-01-06');
    expect(book()).toEqual([{ pair: 'song@0', state: 'mine', heardOn: '2000-01-05', mineOn: '2000-01-06' }, { pair: 'song@4', state: 'heard', heardOn: '2000-01-05' }]);
  });

  it('ft_1_22.AC12 a taught pair answered clean in its first exchange on a later day is mine', () => {
    const w = recordAnswers(world, [{ pair: 'song@0', wrong: 0, heardOn: '2000-01-03' }], '2000-01-05');
    expect(w.pairs?.['song@0']).toEqual({ heardOn: '2000-01-03', mineOn: '2000-01-05' });
    expect(recordAnswers(world, [{ pair: 'song@0' }], '2000-01-05').pairs?.['song@0']).toEqual({ heardOn: '2000-01-05' });
  });

  it('ft_1_22.AC12 nothing turns a mine pair back to heard', () => {
    let w = recordAnswers(world, [{ pair: 'song@0', wrong: 0 }], '2000-01-05');
    w = recordAnswers(w, [{ pair: 'song@0', wrong: 0 }], '2000-01-06');
    w = recordAnswers(w, [{ pair: 'song@0', wrong: 5 }], '2000-01-07');
    expect(w.pairs?.['song@0']).toEqual({ heardOn: '2000-01-05', mineOn: '2000-01-06' });
    expect(worldDocument.parse(worldDocument.serialize(w)).pairs).toEqual(w.pairs);
  });
});
