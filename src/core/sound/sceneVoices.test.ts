// Covers ft_1_41.AC6, ft_1_41.AC7 (the voices of those present: what they play and whose turn it is).
import { describe, expect, it } from 'vitest';
import tunesJson from '../../../content/music/tunes.json';
import voicesJson from '../../../content/music/voices.json';
import { mulberry32 } from '../random';
import { tunesFileSchema, type Tune } from './music';
import { VOICE_SAMPLES, phraseSeconds, planVoices, scaleOver, startVoices, voicesFileSchema, type Hum, type HumRequest, type VoiceTurn } from './sceneVoices';

const { tunes } = tunesFileSchema.parse(tunesJson);
const { voices } = voicesFileSchema.parse(voicesJson);
const ALL = voices.map((v) => v.character);

/** Every chord of four rounds of a tune with what the voices play over it. */
function whole(tune: Tune, present: readonly string[], seed = 1): { chord: Tune['chords'][number]; at: number; seconds: number; turn: VoiceTurn | null }[] {
  const state = startVoices();
  const rng = mulberry32(seed);
  let at = 0;
  return Array.from({ length: tune.chords.length * 4 }, (_, i) => {
    const planned = { chord: tune.chords[i % tune.chords.length]!, at, ...planVoices(tune, i, at, present, voices, state, rng) };
    at += planned.seconds;
    return planned;
  });
}
const ends = (t: VoiceTurn) => Math.max(...t.notes.map((n) => n.at + n.length));
const turnsOf = (tune: Tune, present: readonly string[], seed = 1) => whole(tune, present, seed).flatMap((c) => c.turn ?? []);

describe('the voices of those present (ft_1_41)', () => {
  it('ft_1_41.AC6 only those present are heard, and nobody when no one with a voice is there', () => {
    for (const tune of tunes) {
      for (const nobody of [[], ['teacher']]) {
        expect(turnsOf(tune, nobody)).toEqual([]);
        for (const { seconds } of whole(tune, nobody)) expect(seconds).toBe(tune.chordSeconds);
      }
      for (const one of ALL) expect(new Set(turnsOf(tune, [one]).map((t) => t.character))).toEqual(new Set([one]));
      expect(new Set(turnsOf(tune, ALL).map((t) => t.character))).toEqual(new Set(ALL));
    }
  });

  it('ft_1_41.AC6 every note is in the tune\'s scale, a long one in the chord sounding, and near a recorded one', () => {
    for (const tune of tunes) {
      for (const { chord, turn } of [ALL, ...ALL.map((one) => [one])].flatMap((who) => whole(tune, who))) for (const n of turn?.notes ?? []) {
        expect(scaleOver(tune, chord)).toContain(n.midi % 12);
        if (n.length >= 1.2) expect(chord.notes.map((c) => c % 12)).toContain(n.midi % 12);
        expect(Math.min(...VOICE_SAMPLES[turn!.instrument].map((m) => Math.abs(m - n.midi))), `${tune.id} ${turn!.character} ${n.midi}`).toBeLessThanOrEqual(3);
      }
    }
  });

  it('ft_1_41.AC6 a held note never lies a half step from a note of the chord', () => {
    for (const tune of tunes) for (const who of [ALL, ...ALL.map((one) => [one])]) for (const { chord, turn } of whole(tune, who)) {
      for (const n of turn?.notes ?? []) if (n.length >= 1.2) expect(chord.notes.map((c) => Math.abs(c - n.midi)), `${tune.id} ${chord.bass} ${n.midi}`).not.toContain(1);
    }
  });

  it('one whose recordings are not here yet is company: the traveler does not lead beside it', () => {
    const play = (present: string[]) => planVoices(tunes[0]!, 1, 0, present, voices, startVoices(), mulberry32(1), { ready: (i) => i === 'nylon' }).turn;
    expect(play(['traveller', 'fisherman'])!.notes.length).toBe(voices.find((v) => v.character === 'traveller')!.figures[0]!.length);
    expect(play(['fisherman'])).toBeNull();
    expect(planVoices(tunes[0]!, 1, 0, ['fisherman'], voices, startVoices(), mulberry32(1), { ready: () => false }).seconds).toBe(phraseSeconds(tunes[0]!));
  });

  it('ft_1_41.AC6 no voice walks three half steps in a row, also where two chords of a tune hold F and F sharp', () => {
    for (const tune of tunes) for (const chord of tune.chords) {
      const scale = scaleOver(tune, chord);
      for (const n of chord.notes) expect(scale).toContain(n % 12);
      for (let pc = 0; pc < 12; pc++) expect([0, 1, 2].every((by) => scale.has((pc + by) % 12)), `${tune.id} ${chord.bass} ${pc}`).toBe(false);
    }
  });

  it('ft_1_41.AC7 the music runs on: a phrase over every chord but the piano\'s first, each begun within a breath of the one before', () => {
    for (const tune of tunes) for (const who of [ALL, ...ALL.map((one) => [one])]) for (const seed of [1, 2]) {
      const [first, ...rest] = whole(tune, who, seed);
      expect(first!.turn).toBeNull();
      let before: VoiceTurn | null = null;
      for (const { at, seconds, turn } of rest) {
        expect(seconds).toBe(phraseSeconds(tune));
        expect(turn!.notes[0]!.at).toBeGreaterThanOrEqual(at);
        expect(ends(turn!)).toBeLessThanOrEqual(at + seconds);
        if (before) expect(turn!.notes[0]!.at - ends(before), `${tune.id} ${before.character}`).toBeLessThan(1.2);
        before = turn;
      }
    }
  });

  it('ft_1_41.AC7 one plays at a time, two phrases in a row, and then another; a phrase lasts about seven seconds', () => {
    for (const tune of tunes) {
      expect(phraseSeconds(tune)).toBeGreaterThan(5);
      expect(phraseSeconds(tune)).toBeLessThan(10);
      const order = turnsOf(tune, ALL).map((t) => t.character);
      expect(order.slice(0, 6)).toEqual(ALL.flatMap((one) => [one, one]).slice(0, 6));
    }
  });

  it('ft_1_41.AC7 a voice goes through all its figures before one again, and one that comes in later joins the turns', () => {
    const tune = tunes[0]!;
    const shape = (t: VoiceTurn) => t.notes.map((n) => ((n.at - t.notes[0]!.at) / (t.notes.at(-1)!.at - t.notes[0]!.at)).toFixed(2)).join();
    expect(new Set(turnsOf(tune, [ALL[0]!]).slice(0, 3).map(shape)).size).toBe(3);
    const state = startVoices();
    const rng = mulberry32(4);
    const who = [[ALL[0]!], [ALL[0]!], [ALL[0]!], ALL, ALL, ALL].map((present, i) => planVoices(tune, i + 1, i * 8, present, voices, state, rng).turn!.character);
    expect(who).toEqual([ALL[0], ALL[0], ALL[0], ALL[1], ALL[1], ALL[2]]);
  });

  it('ft_1_41.AC6 a traveler alone plays its longer figures', () => {
    const { alone, figures } = voices.find((v) => v.character === 'traveller')!;
    expect(turnsOf(tunes[0]!, ['traveller']).slice(0, 3).map((t) => t.notes.length)).toEqual(alone!.map((f) => f.length));
    expect(turnsOf(tunes[0]!, ALL).filter((t) => t.character === 'traveller').slice(0, 2).map((t) => t.notes.length)).toEqual(figures.slice(0, 2).map((f) => f.length));
  });

  it('a chord with neither root, third nor fifth still gives a figure', () => {
    const odd: Tune = { ...tunes[0]!, chords: [{ bass: 36, notes: [62, 65] }, { bass: 36, notes: [62, 65] }] };
    expect(planVoices(odd, 1, 0, ALL, voices, startVoices(), mulberry32(1)).turn!.notes.length).toBeGreaterThan(0);
  });

  it('refuses a file with two voices for one character', () => {
    expect(voicesFileSchema.safeParse({ ...voicesJson, voices: [voices[0], voices[0]] }).success).toBe(false);
  });

  it('ft_1_82.AC12 only the phrase just played by one who is still there is offered for an answer', () => {
    const offered: (HumRequest['answers'])[] = [];
    const note = { at: 0, length: 1, midi: 72, level: 0.4, slur: false };
    const hum: Hum = (_voice, { answers }) => {
      offered.push(answers);
      return { phrase: [{ at: 0, len: 1, midi: 72 }], said: 'a note', tune: 'own', line: 0, midi: 72, notes: [note] };
    };
    const [a, b] = voices.map((v) => v.character) as [string, string];
    const play = (steps: readonly (readonly [number, readonly string[]])[], pause = 0) => {
      offered.length = 0;
      const state = startVoices(), rng = mulberry32(1);
      let at = 0;
      for (const [played, present] of steps) at += pause + planVoices(tunes[0]!, played, at, present, voices, state, rng, { hum }).seconds;
      return offered.map((o) => o !== undefined);
    };
    expect(play([[1, [a, b]], [2, [a, b]], [3, [a, b]], [4, [a, b]]])).toEqual([false, false, true, false]);
    // it left, a new tune began, or the music paused
    expect(play([[1, [a]], [2, [a]], [3, [b]]])).toEqual([false, false, false]);
    expect(play([[1, [a, b]], [2, [a, b]], [0, [a, b]], [1, [a, b]]])).toEqual([false, false, false]);
    expect(play([[1, [a, b]], [2, [a, b]], [3, [a, b]]], 5)).toEqual([false, false, false]);
  });

  it('ft_1_82.AC19 what the student has just played is offered before what another has, as theirs, and whether the phrase offered was answered is told', () => {
    const offered: Pick<HumRequest, 'answers' | 'asked'>[] = [];
    const student = [60, 62, 64, 65].map((midi, at) => ({ at, len: 1, midi }));
    const hum = (answered: boolean): Hum => (_voice, { answers, asked }) => {
      offered.push({ answers, asked });
      return { phrase: [{ at: 0, len: 1, midi: 72 }], said: 'a note', tune: 'own', line: 0, midi: 72, notes: [{ at: 0, length: 1, midi: 72, level: 0.4, slur: false }], answered };
    };
    const all = voices.map((v) => v.character), state = startVoices(), rng = mulberry32(1);
    let at = 0;
    const next = (played: number, answered: boolean, phrase?: typeof student) => { const plan = planVoices(tunes[0]!, played, at, all, voices, state, rng, { hum: hum(answered), student: phrase }); at += plan.seconds; return plan.answered; };
    expect([next(1, true), next(2, true), next(3, true, student), next(1, false, student)]).toEqual([true, true, true, false]);
    expect(offered.map((o) => o.asked)).toEqual([false, false, true, true]);
    expect(offered[2]!.answers).toBe(student);
  });

  it('ft_1_82.AC16 the one whose turn is next often plays along with the last phrase before it, never alone, over the first of a turn, or with one that has nothing under it', () => {
    const note = { length: 1, level: 0.4, slur: false };
    const asked: [string, string][] = [];
    const hum = (fits: boolean): Hum => (voice) => ({
      phrase: [], said: 'a note', tune: 'own', line: 0, midi: 72, notes: [{ ...note, at: 0, midi: 72 }],
      second: (other) => { asked.push([voice.character, other.character]); return fits ? [{ ...note, at: 1, midi: 64 }] : null; },
    });
    const play = (present: readonly string[], fits = true) => {
      asked.length = 0;
      const state = startVoices(), rng = mulberry32(3);
      return Array.from({ length: 40 }, (_, i) => planVoices(tunes[0]!, i + 1, i * 7, present, voices, state, rng, { hum: hum(fits) }));
    };
    const planned = play(ALL);
    const joined = planned.flatMap(({ turn, joins }, i) => (joins ? [{ i, turn: turn!, joins }] : []));
    expect(joined.length).toBeGreaterThan(5);
    expect(joined.length).toBeLessThan(20);
    for (const { i, turn, joins } of joined) {
      // the second phrase of a turn, and whoever joined goes on with the next
      expect(planned[i - 1]!.turn!.character).toBe(turn.character);
      expect(joins.character).not.toBe(turn.character);
      expect(planned[i + 1]?.turn?.character ?? joins.character).toBe(joins.character);
      // its times count from the same start as the tune's, and it tells no tune of its own
      expect(joins.notes[0]!.at - turn.notes[0]!.at).toBeCloseTo(1);
      expect(joins.tune).toBeUndefined();
    }
    expect(asked.every(([one, other]) => one !== other)).toBe(true);
    expect(play([ALL[0]!]).some((p) => p.joins)).toBe(false);
    expect(play(ALL, false).some((p) => p.joins)).toBe(false);
  });
});
