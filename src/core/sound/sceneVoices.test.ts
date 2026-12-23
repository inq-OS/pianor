// Covers ft_1_41.AC6, ft_1_41.AC7 (the voices of those present: what they play and whose turn it is).
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import tunesJson from '../../../content/music/tunes.json';
import voicesJson from '../../../content/music/voices.json';
import { mulberry32 } from '../random';
import { TUNE_ROUNDS, tunesFileSchema, type Tune } from './music';
import { VOICE_SAMPLES, voiceFile, planVoices, scaleOver, startVoices, voicesFileSchema, type VoiceTurn } from './sceneVoices';

const { tunes } = tunesFileSchema.parse(tunesJson);
const { voices } = voicesFileSchema.parse(voicesJson);
const ALL = voices.map((v) => v.character);

/** Every chord of a tune with what the voices play over it. */
function whole(tune: Tune, present: readonly string[], seed = 1): { chord: Tune['chords'][number]; place: number; at: number; turns: VoiceTurn[] }[] {
  const state = startVoices();
  const rng = mulberry32(seed);
  return Array.from({ length: tune.chords.length * TUNE_ROUNDS }, (_, i) => {
    const at = i * tune.chordSeconds;
    return { chord: tune.chords[i % tune.chords.length]!, place: i % tune.chords.length, at, turns: planVoices(tune, i, at, present, voices, state, rng) };
  });
}

describe('the voices of those present (ft_1_41)', () => {
  it('ft_1_41.AC6 only those present are heard, and nobody when no one with a voice is there', () => {
    for (const tune of tunes) {
      expect(whole(tune, []).flatMap((c) => c.turns)).toEqual([]);
      expect(whole(tune, ['teacher']).flatMap((c) => c.turns)).toEqual([]);
      for (const one of ALL) expect(new Set(whole(tune, [one]).flatMap((c) => c.turns.map((t) => t.character)))).toEqual(new Set([one]));
      expect(new Set(whole(tune, ALL).flatMap((c) => c.turns.map((t) => t.character)))).toEqual(new Set(ALL));
    }
  });

  it('ft_1_41.AC6 every note is in the tune\'s scale, a long one in the chord sounding, and near a recorded one', () => {
    for (const tune of tunes) {
      for (const { chord, turns } of [ALL, ...ALL.map((one) => [one])].flatMap((who) => whole(tune, who))) for (const turn of turns) for (const n of turn.notes) {
        expect(scaleOver(tune, chord)).toContain(n.midi % 12);
        if (n.length >= 1.2) expect(chord.notes.map((c) => c % 12)).toContain(n.midi % 12);
        expect(Math.min(...VOICE_SAMPLES[turn.instrument].map((m) => Math.abs(m - n.midi))), `${tune.id} ${turn.character} ${n.midi}`).toBeLessThanOrEqual(3);
      }
    }
  });

  it('ft_1_41.AC6 a held note never lies a half step from a note of the chord', () => {
    for (const tune of tunes) for (const who of [ALL, ...ALL.map((one) => [one])]) for (const { chord, turns } of whole(tune, who)) {
      for (const n of turns.flatMap((t) => t.notes)) if (n.length >= 1.2) expect(chord.notes.map((c) => Math.abs(c - n.midi)), `${tune.id} ${chord.bass} ${n.midi}`).not.toContain(1);
    }
  });

  it('every recorded note of a voice is a file of the game', () => {
    for (const { instrument } of voices) for (const midi of VOICE_SAMPLES[instrument]) expect(existsSync(`public/audio/${voiceFile(instrument, midi)}`), voiceFile(instrument, midi)).toBe(true);
  });

  it('one whose recordings are not here yet is company: the traveler does not lead beside it', () => {
    const play = (present: string[]) => planVoices(tunes[0]!, 1, 0, present, voices, startVoices(), mulberry32(1), (i) => i === 'guitar');
    expect(play(['traveller', 'fisherman'])[0]!.notes.length).toBe(voices.find((v) => v.character === 'traveller')!.figures[0]!.length);
    expect(play(['fisherman'])).toEqual([]);
  });

  it('ft_1_41.AC6 no voice walks three half steps in a row, also where two chords of a tune hold F and F sharp', () => {
    for (const tune of tunes) for (const chord of tune.chords) {
      const scale = scaleOver(tune, chord);
      for (const n of chord.notes) expect(scale).toContain(n % 12);
      for (let pc = 0; pc < 12; pc++) expect([0, 1, 2].every((by) => scale.has((pc + by) % 12)), `${tune.id} ${chord.bass} ${pc}`).toBe(false);
    }
  });

  it('ft_1_41.AC7 the voices take turns, never begin together, and leave the first chord of each round to the piano', () => {
    for (const tune of tunes) for (const seed of [1, 2, 3]) {
      const chords = whole(tune, ALL, seed);
      for (const { place, at, turns } of chords) {
        if (place === 0) expect(turns).toEqual([]);
        expect(turns.length).toBeLessThanOrEqual(2);
        for (const turn of turns) {
          expect(turn.notes[0]!.at).toBeGreaterThanOrEqual(at + 2);
          expect(Math.max(...turn.notes.map((n) => n.at + n.length))).toBeLessThanOrEqual(at + tune.chordSeconds);
        }
        if (turns.length === 2) expect(turns[1]!.notes[0]!.at - turns[0]!.notes.at(-1)!.at).toBeGreaterThanOrEqual(2);
      }
      const order = chords.flatMap((c) => c.turns.map((t) => t.character));
      for (let i = 1; i < order.length; i++) expect(order[i]).not.toBe(order[i - 1]);
    }
  });

  it('ft_1_41.AC7 a voice goes through all its figures before one again, and one that comes in later joins the turns', () => {
    const tune = tunes[0]!;
    const alone = whole(tune, [ALL[0]!]).flatMap((c) => c.turns);
    const shape = (t: VoiceTurn) => t.notes.map((n) => (n.at - t.notes[0]!.at).toFixed(2)).join();
    expect(new Set(alone.slice(0, 3).map(shape)).size).toBe(3);
    const state = startVoices();
    const rng = mulberry32(4);
    expect(planVoices(tune, 1, 0, [ALL[0]!], voices, state, rng)[0]!.character).toBe(ALL[0]);
    expect(planVoices(tune, 3, 32, ALL, voices, state, rng)[0]!.character).toBe(ALL[1]);
  });

  it('ft_1_41.AC6 a traveler alone leads with a longer figure on every chord but the piano\'s, and answers shortly in company', () => {
    const span = (t: VoiceTurn) => Math.max(...t.notes.map((n) => n.at + n.length)) - t.notes[0]!.at;
    for (const tune of tunes) {
      const chords = whole(tune, ['traveller']);
      expect(chords.filter((c) => c.turns.length === 0).map((c) => c.place)).toEqual(chords.filter((c) => c.place === 0).map(() => 0));
      for (const { turns } of chords) for (const t of turns) expect(span(t)).toBeGreaterThan(7);
      for (const { turns } of whole(tune, ALL)) for (const t of turns) if (t.character === 'traveller') expect(span(t)).toBeLessThan(7);
    }
  });

  it('a chord with neither root, third nor fifth still gives a figure', () => {
    const odd: Tune = { ...tunes[0]!, chords: [{ bass: 36, notes: [62, 65] }, { bass: 36, notes: [62, 65] }] };
    expect(planVoices(odd, 1, 0, ALL, voices, startVoices(), mulberry32(1))[0]!.notes.length).toBeGreaterThan(0);
  });

  it('refuses a file with two voices for one character', () => {
    expect(voicesFileSchema.safeParse({ ...voicesJson, voices: [voices[0], voices[0]] }).success).toBe(false);
  });
});
