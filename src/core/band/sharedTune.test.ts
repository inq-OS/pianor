import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { bandOrShared, secondUnder, sharedHere, sharedParts, sharedTune, type SharedPair, type SharedPlayer } from './sharedTune';

const row = { ...chartFromAbc('C C C D | E2 E D | E F G2 | C4 |]'), chords: 'C | C | C | C' };
const round = chartFromAbc('V:RH\nC D E C | C D E C |]\nV:LH\nz4 | C, D, E, C, |]');
const fisherman: SharedPlayer = { character: 'fisherman', instrument: 'harmonica', habits: [] };
const oak: SharedPlayer = { character: 'puuvaim', instrument: 'harp', habits: [] };

describe('two who share a tune play it together (ft_1_95.AC7)', () => {
  const idOf = ({ from, piece }: SharedPair) => `${from}:${piece}`;
  const sent = (piece: string, from: string, to: string, heardAt?: string) => ({ piece, from, to, askedOn: '2000-01-01', ...(heardAt ? { heardAt } : {}) });
  const world = { carried: [sent('a', 'oak', 'fisherman', '2000-01-02T10:00:00Z'), sent('b', 'fisherman', 'oak', '2000-01-04T10:00:00Z'), sent('c', 'oak', 'scholar', '2000-01-06T10:00:00Z'), sent('d', 'oak', 'fisherman')] };

  it('ft_1_95.AC7 only a tune that has arrived, and only where the one who sent it and the friend both are, the one not heard for the longest first', () => {
    const pieces = (present: string[], heard: string[] = [], hidden: string[] = []) => sharedHere(world, present, { heard, hidden }, idOf).map(({ piece }) => piece);
    expect(pieces(['oak', 'fisherman', 'fiddler'])).toEqual(['a', 'b']);
    expect(pieces(['oak', 'fisherman'], ['oak:a'])).toEqual(['b', 'a']);
    expect(pieces(['oak', 'fisherman'], ['oak:a', 'fisherman:b'])).toEqual(['a', 'b']);
    expect(pieces(['fisherman', 'scholar'])).toEqual([]);
    expect(sharedHere({}, ['oak', 'fisherman'], { heard: [], hidden: [] }, idOf)).toEqual([]);
    // a grown-up turned its piece off
    expect(pieces(['oak', 'fisherman'], [], ['a'])).toEqual(['b']);
  });

  it('ft_1_95.AC7 two friends who have the same tune from the same one play it with them turn about', () => {
    const both = { carried: [sent('a', 'oak', 'fisherman', '2000-01-02T10:00:00Z'), sent('a', 'oak', 'scholar', '2000-01-04T10:00:00Z')] };
    const next = (times: number) => sharedHere(both, ['oak', 'fisherman', 'scholar'], { heard: Array.from({ length: times }, () => 'oak:a'), hidden: [] }, idOf)[0]!.to;
    expect([0, 1, 2, 3].map(next)).toEqual(['fisherman', 'scholar', 'fisherman', 'scholar']);
  });

  it('ft_1_95.AC7 the two and the student\'s band take turns, the two first; a fair is the band\'s alone, and without a band the two play each time', () => {
    const turns = (band: string | null, shared: string | null, fair = false) => {
      const heard: string[] = [];
      for (let i = 0; i < 4; i++) { const next = bandOrShared(band, () => shared, { fair, heard, isShared: (id) => id === 'shared' }); if (next) heard.push(next); }
      return heard;
    };
    expect(turns('band', 'shared')).toEqual(['shared', 'band', 'shared', 'band']);
    expect(turns('band', 'shared', true)).toEqual(['band', 'band', 'band', 'band']);
    expect(turns(null, 'shared')).toEqual(['shared', 'shared', 'shared', 'shared']);
    expect(turns('band', null)).toEqual(['band', 'band', 'band', 'band']);
  });

  it('ft_1_95.AC7 the sender has the tune alone first; the friend takes it over with the sender under it; then the other way round, and nobody else is in it', () => {
    const tune = sharedTune('x', row, oak, fisherman)!;
    expect(tune).toMatchObject({ id: 'x', named: true, leads: 'puuvaim', who: ['puuvaim', 'fisherman'] });
    expect(tune.stretches.map((s) => s.plays.map((p) => p.character))).toEqual([['puuvaim'], ['fisherman', 'puuvaim'], ['puuvaim', 'fisherman']]);
    // whoever has the tune has all of it
    for (const { plays } of tune.stretches) expect(plays[0]!.notes).toHaveLength(row.notes.length);
    // as the student brought it the first time, whatever the sender likes to add
    const long = { ...chartFromAbc('C C C D | E2 E D | E F G2 | C4 | C C C D | E2 E D | E F G2 | C4 |]'), chords: 'C | C | C | C | C | C | C | C' };
    const lively = sharedTune('x', long, { ...oak, habits: ['turn', 'fill', 'call'] as never }, fisherman)!;
    expect(lively.stretches.slice(0, 2).flatMap((s) => s.plays.flatMap((p) => p.notes))).toHaveLength(long.notes.length);
  });

  it('ft_1_95.AC7 a tune for two hands gives each a hand as it is written, both from the start', () => {
    const { tune, second, both } = sharedParts(round)!;
    expect([tune.notes.length, second.notes.length, both]).toEqual([8, 4, true]);
    const { stretches } = sharedTune('x', round, oak, fisherman)!;
    expect(stretches.map((s) => s.plays.map((p) => [p.character, p.notes.length]))).toEqual([[['puuvaim', 8], ['fisherman', 4]], [['fisherman', 8], ['puuvaim', 4]], [['puuvaim', 8], ['fisherman', 4]]]);
  });

  it('ft_1_95.AC7 the note under the home note rises to it, onto the tune\'s own note if need be, and nobody holds on after the tune', () => {
    const minor = { ...chartFromAbc('D D2 | F F2 | A G E | D2 z |]', { key: 'Dm', meter: '3/4' }), chords: 'Dm | Dm | A | Dm' };
    const second = secondUnder(minor)!.notes;
    expect(second.map((n) => n.midi).slice(2)).toEqual([61, 62]);
    expect(second.at(-1)!.dur).toBe(2 * minor.ppq);
  });

  it('ft_1_95.AC7 without chords, or with chords that cannot be read, there is nothing to play under one hand', () => {
    expect(sharedTune('x', chartFromAbc('C C C D | E2 E D | E F G2 | C4 |]'), oak, fisherman)).toBeNull();
    expect(secondUnder({ ...row, chords: 'C | C' })).toBeNull();
  });
});
