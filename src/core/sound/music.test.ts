// Covers ft_1_41.AC1, ft_1_41.AC2, ft_1_41.AC3 (the tunes, their order and their loudness).
import { describe, expect, it } from 'vitest';
import tunesJson from '../../../content/music/tunes.json';
import { mulberry32 } from '../random';
import { SKY_PHASES } from '../sky/skyPhase';
import { LOWEST_NOTE, PART_CHORDS, musicGain, nextTune, planTune, startTune, tuneDone, tuneSeconds, tunesFileSchema, type Tune } from './music';

const file = tunesFileSchema.parse(tunesJson);

describe('the tunes (ft_1_41)', () => {
  it('ft_1_41.AC1 six tunes for each time of day, recorded with their source and licence', () => {
    for (const phase of SKY_PHASES) expect(file.tunes.filter((t) => t.phase === phase)).toHaveLength(6);
    expect(file.license).toBe('CC0-1.0');
  });

  it('ft_1_41.AC1 every note, its octave below too, has a sample near it, and every tune lasts one to four minutes', () => {
    for (const tune of file.tunes) {
      for (const chord of tune.chords) for (const n of chord.notes) expect(n - 12).toBeGreaterThanOrEqual(LOWEST_NOTE);
      expect(tuneSeconds(tune)).toBeGreaterThanOrEqual(60);
      expect(tuneSeconds(tune)).toBeLessThanOrEqual(240);
    }
  });

  it('ft_1_41.AC1 no tune is another one in a different key', () => {
    // each chord by how far its root is from the first one's and whether its third is minor
    const steps = ({ chords }: Tune) => chords.map(({ bass, notes }) => `${(bass - chords[0]!.bass + 24) % 12}${notes.some((n) => (n - bass) % 12 === 3) ? 'm' : ''}`);
    for (const [i, a] of file.tunes.entries()) for (const b of file.tunes.slice(i + 1)) {
      const theirs = steps(b);
      expect(steps(a).filter((step, k) => step === theirs[k]).length, `${a.id} and ${b.id}`).toBeLessThan(8);
    }
  });

  it('refuses a file with two tunes of one id', () => {
    const tune = file.tunes[0]!;
    expect(tunesFileSchema.safeParse({ ...file, tunes: [tune, tune] }).success).toBe(false);
  });
});

describe('the next tune (ft_1_41)', () => {
  it('ft_1_41.AC2 plays every tune of the time of day once before any again, shuffled, never one twice running', () => {
    const rng = mulberry32(7);
    const heard: string[] = [];
    for (let i = 0; i < 30; i++) heard.push(nextTune(file.tunes, 'night', heard, rng)!.id);
    const night = file.tunes.filter((t) => t.phase === 'night').map((t) => t.id).sort();
    for (let i = 0; i + 6 <= 30; i += 6) expect(heard.slice(i, i + 6).sort()).toEqual(night);
    for (let i = 1; i < 30; i++) expect(heard[i]).not.toBe(heard[i - 1]);
    // shuffled: the rounds do not all come in the same order
    expect(new Set([0, 6, 12, 18, 24].map((i) => heard.slice(i, i + 6).join()))).not.toHaveProperty('size', 1);
  });

  it('ft_1_41.AC2 takes the tunes of the time of day it is now', () => {
    const rng = mulberry32(3);
    expect(nextTune(file.tunes, 'dawn', ['first-light'], rng)!.phase).toBe('dawn');
    expect(nextTune(file.tunes, 'day', ['first-light', 'mist-lifting'], rng)!.phase).toBe('day');
    expect(nextTune(file.tunes.filter((t) => t.phase !== 'dusk'), 'dusk', [], rng)).toBeNull();
  });
});

describe('a tune planned (ft_1_41)', () => {
  const tune: Tune = file.tunes.find((t) => t.id === 'starlight')!;

  it('ft_1_41.AC1 hums each chord\'s bass and plays only notes of its chord or an octave below, sparse, and then ends', () => {
    const rng = mulberry32(11);
    const state = startTune(10);
    const events = [...planTune(tune, state, 40, rng), ...planTune(tune, state, 1000, rng)];
    expect(tuneDone(tune, state)).toBe(true);
    const hums = events.filter((e) => e.kind === 'hum');
    expect(hums).toHaveLength(tune.chords.length);
    expect(hums.map((h) => h.midi)).toEqual(tune.chords.map((c) => c.bass));
    for (const e of events) {
      if (e.kind !== 'note') continue;
      const chord = tune.chords[Math.floor((e.at - 10) / tune.chordSeconds) % tune.chords.length]!;
      expect(chord.notes.includes(e.midi) || chord.notes.includes(e.midi + 12)).toBe(true);
    }
    const notes = events.filter((e) => e.kind === 'note').length;
    expect(notes / tuneSeconds(tune)).toBeLessThan(1);
    expect(events.at(-1)!.at).toBeLessThanOrEqual(10 + tuneSeconds(tune));
  });

  it('ft_1_41.AC1 has a second part that is not the first again and does not end where the first begins', () => {
    for (const { id, chords } of file.tunes) {
      expect(chords, id).toHaveLength(2 * PART_CHORDS);
      const [first, second] = [chords.slice(0, PART_CHORDS), chords.slice(PART_CHORDS)];
      expect(second.map((c) => c.bass % 12), id).not.toEqual(first.map((c) => c.bass % 12));
      expect(second.at(-1)!.bass % 12, id).not.toBe(first[0]!.bass % 12);
      // some chord of it is new to the ear
      expect(second.some((c) => first.every((f) => f.bass % 12 !== c.bass % 12)), id).toBe(true);
    }
  });

  it('ft_1_41.AC1 ends with a part, however long its chords were while somebody came and went', () => {
    for (const slow of file.tunes) for (let left = 1; left < 40; left++) {
      const state = startTune(0);
      planTune(slow, state, 10_000, mulberry32(4), (played) => (played < left ? 6 : slow.chordSeconds));
      expect(state.chord, `${slow.id}, left at chord ${left}`).toBeLessThanOrEqual(240);
    }
  });

  it('carries on where the last call stopped, chord by chord', () => {
    const state = startTune(0);
    planTune(tune, state, 1, mulberry32(1));
    expect(state.played).toBe(1);
    expect(planTune(tune, state, 1, mulberry32(1))).toEqual([]);
    expect(planTune(tune, state, tune.chordSeconds + 1, mulberry32(1))[0]).toMatchObject({ kind: 'hum', at: tune.chordSeconds });
  });
});

describe('a tune somebody plays over (ft_1_41)', () => {
  it('ft_1_41.AC7 its chords last as long as it is told, and it goes round until it has had its time', () => {
    for (const tune of file.tunes) {
      const state = startTune(3);
      const begun: number[] = [];
      const hums = planTune(tune, state, 1000, mulberry32(2), (played, at) => {
        expect(played).toBe(begun.length);
        begun.push(at);
        return tune.chordSeconds / 3;
      }).filter((e) => e.kind === 'hum');
      expect(hums.map((h) => h.at)).toEqual(begun);
      for (const h of hums) expect(h.length).toBe(tune.chordSeconds / 3);
      expect(state.chord - 3).toBeCloseTo(tuneSeconds(tune));
      expect(state.played % tune.chords.length).toBe(0);
    }
  });
});

describe('how loud the music is (ft_1_41)', () => {
  it('ft_1_41.AC3 follows the player\'s step and is silent while a tug or a teaching plays or a note was just played', () => {
    expect(musicGain({ volume: 0, playing: false, sinceNoteMs: null })).toBe(0);
    expect(musicGain({ volume: 1, playing: false, sinceNoteMs: null })).toBeLessThan(musicGain({ volume: 3, playing: false, sinceNoteMs: null }));
    expect(musicGain({ volume: 3, playing: true, sinceNoteMs: null })).toBe(0);
    expect(musicGain({ volume: 3, playing: false, sinceNoteMs: 100 })).toBe(0);
    expect(musicGain({ volume: 3, playing: false, sinceNoteMs: 10_000 })).toBe(1);
  });
});
