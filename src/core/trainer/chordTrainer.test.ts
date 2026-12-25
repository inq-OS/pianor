// Covers core_26.AC9, ft_1_29.AC2, ft_1_29.AC5, ft_1_29.AC6, ft_1_29.AC10, ft_1_29.AC11.
import { TRAINER_LIVES } from './lives';
import { describe, expect, it } from 'vitest';
import chordsJson from '../../../content/trainer/chords.json';
import chordsV1 from '../../../tests/fixtures/content/chords.v1.json';
import type { NoteEvent } from '../judge/types.ts';
import { keyFor } from '../piano/standIn.ts';
import { CHORD_REWARD, ChordRound, chordLabel, chordWorth, chordXp, itemOfChord, loadChordContent, migrateChordContent, parseChord, wrongKeySpelling, type ChordContent } from './chordTrainer.ts';

const content: ChordContent = loadChordContent(chordsJson);
const on = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 90, timeMs: 0, source: 'test' });
const off = (midi: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs: 0, source: 'test' });
/** A round whose chords are only `names`, in a step of its own. */
const roundOf = (names: string[], seed = 's') => new ChordRound({ ...content, steps: [{ id: 't', nameKey: 'chords.step.c1', chords: names }] }, 0, seed);
/** A round of `names` whose first chord is `first` (the first seed that asks it first). */
const startingWith = (names: string[], first: string) => {
  for (let i = 0; ; i++) {
    const round = roundOf(names, `s${i}`);
    if (round.target().name === first) return round;
  }
};
const press = (round: ChordRound, keys: number[]) => keys.map((k) => round.press(on(k)));

describe('chord content (ft_1_29.AC5)', () => {
  it('core_26.AC9 the chords the piece asks come every other time from the first on, among the others of the step', () => {
    const names = ['C', 'F', 'G', 'Am', 'Dm', 'Em'];
    const asked = (wanted: string[]) => {
      const round = new ChordRound({ ...content, steps: [{ id: 't', nameKey: 'chords.step.c1', chords: names }] }, 0, 's', undefined, wanted);
      return Array.from({ length: 12 }, () => {
        const { name } = round.target(), keys = round.awaitedKeys();
        for (const midi of keys) round.press(on(midi));
        for (const midi of keys) round.press(off(midi));
        return name;
      });
    };
    const one = asked(['chord:G-major']);
    expect(one.filter((_, i) => i % 2 === 0)).toEqual(Array<string>(6).fill('G'));
    expect(new Set(one).size).toBeGreaterThan(2);
    expect(new Set(asked(['chord:G-major', 'chord:C-major']).filter((_, i) => i % 2 === 0))).toEqual(new Set(['G', 'C']));
    // one the step does not hold changes nothing
    expect(asked(['chord:D-major'])).toEqual(asked([]));
  });

  it('ft_1_61.AC25 the keys a chord lights are right on a piano of 25 keys too, in every step', () => {
    const keys = { low: 48, high: 72 };
    content.steps.forEach((_, step) => {
      const round = new ChordRound(content, step, 's');
      for (let i = 0; i < 30; i++) {
        const lit = [...new Set(round.awaitedKeys().map((midi) => keyFor(midi, keys)))];
        expect(lit.every((midi) => midi >= keys.low && midi <= keys.high)).toBe(true);
        expect(press(round, lit).at(-1)?.verdict).toBe('correct');
        for (const midi of lit) round.press(off(midi));
      }
    });
  });

  it('loads and checks the dictionary and the steps; every chord of every step is a name the dictionary knows', () => {
    for (const step of content.steps) for (const name of step.chords) expect(() => parseChord(content, name)).not.toThrow();
    expect(content.steps.map((s) => s.id)).toEqual(['c1', 'c2', 'c4', 'c3', 'p1', 'p2', 'p3', 'p4']);
  });

  it('refuses a step with a chord the dictionary does not know, a step name that is no string key, and a file of another version', () => {
    expect(() => loadChordContent({ ...chordsJson, steps: [{ id: 'x', nameKey: 'chords.step.c1', chords: ['Csus9'] }] })).toThrow(/Csus9/);
    expect(() => loadChordContent({ ...chordsJson, steps: [{ id: 'x', nameKey: 'Triads on white keys', chords: ['C'] }] })).toThrow(/string key/);
    expect(() => loadChordContent({ ...chordsJson, schemaVersion: 3 })).toThrow();
  });

  it('every step is named by a string key, so its name is in the player language', () => {
    expect(content.steps.map((s) => s.nameKey)).toEqual(['chords.step.c1', 'chords.step.c2', 'chords.step.c4', 'chords.step.c3', 'chords.step.p1', 'chords.step.p2', 'chords.step.p3', 'chords.step.p4']);
  });

  it('reads a version 1 file (small letters for minor, step names as text): minor chords become root and m, step names keys', () => {
    const migrated = migrateChordContent(chordsV1) as ChordContent;
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.qualities.map((q) => q.suffix)).toEqual(['', 'm', '7', 'm7', 'maj7', 'dim', '+', 'm7b5', 'dim7', '6', 'm6']);
    expect(migrated.steps[0]).toEqual({ id: 'c1', nameKey: 'chords.step.c1', chords: ['C', 'F', 'G', 'Am', 'Dm', 'Em'] });
    expect(migrated.steps[1]!.chords.slice(12)).toEqual(['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm']);
    expect(migrated.steps[2]!.chords).toContain('Am7');
    // the file as shipped is the version 1 file migrated, but for its note and the step added since (the staff note, AC6)
    const loaded = loadChordContent(chordsV1);
    expect({ qualities: loaded.qualities, steps: loaded.steps }).toEqual({ qualities: content.qualities, steps: content.steps.filter((s) => s.staffNote !== true && s.progression === undefined) });
  });
});

describe('parseChord', () => {
  it('reads the root, its sign and the quality: a minor chord is its root and m', () => {
    expect(parseChord(content, 'C')).toMatchObject({ root: { step: 'C', alter: 0 }, quality: 'major', pitchClasses: [0, 4, 7] });
    expect(parseChord(content, 'Am')).toMatchObject({ root: { step: 'A', alter: 0 }, quality: 'minor', pitchClasses: [9, 0, 4] });
    expect(parseChord(content, 'Bb')).toMatchObject({ root: { step: 'B', alter: -1 }, pitchClasses: [10, 2, 5] });
    expect(parseChord(content, 'F#m')).toMatchObject({ quality: 'minor', pitchClasses: [6, 9, 1] });
    expect(parseChord(content, 'G7')).toMatchObject({ quality: 'dominant-seventh', pitchClasses: [7, 11, 2, 5] });
    expect(parseChord(content, 'Dm7')).toMatchObject({ quality: 'minor-seventh', pitchClasses: [2, 5, 9, 0] });
    expect(parseChord(content, 'Fmaj7')).toMatchObject({ quality: 'major-seventh', pitchClasses: [5, 9, 0, 4] });
    expect(parseChord(content, 'Bm7b5')).toMatchObject({ quality: 'half-diminished', pitchClasses: [11, 2, 5, 9] });
  });

  it('a small root letter is no chord name: a child reads it as a note name', () => {
    expect(() => parseChord(content, 'a')).toThrow(/unknown chord/);
    expect(() => parseChord(content, 'd7')).toThrow(/unknown chord/);
  });

  it('labels a chord in the letter naming, with a real flat sign, a minor chord as its root and m', () => {
    expect(chordLabel(parseChord(content, 'Bb'), 'B')).toBe('B♭');
    expect(chordLabel(parseChord(content, 'Bb'), 'H')).toBe('B');
    expect(chordLabel(parseChord(content, 'Bm'), 'H')).toBe('Hm');
    expect(chordLabel(parseChord(content, 'Bbm'), 'B')).toBe('B♭m');
    expect(chordLabel(parseChord(content, 'F#m'), 'B')).toBe('F#m');
    expect(chordLabel(parseChord(content, 'Am7'), 'B')).toBe('Am7');
    expect(chordLabel(parseChord(content, 'Bm7b5'), 'B')).toBe('Bm7♭5');
    expect(chordLabel(parseChord(content, 'Cmaj7'), 'B')).toBe('Cmaj7');
  });
});

describe('the keys a chord awaits (ft_1_57.AC5)', () => {
  it('ft_1_57.AC5 are one voicing of the chord that the round takes as right, holding the staff note where the step shows one', () => {
    for (const name of ['C', 'Am', 'F#', 'Bb7', 'G']) {
      const round = roundOf([name]);
      const keys = round.awaitedKeys();
      expect(new Set(keys.map((k) => k % 12))).toEqual(new Set(round.target().pitchClasses));
      expect(keys).toEqual([...keys].sort((a, b) => a - b));
      expect(keys.at(-1)! - keys[0]!).toBeLessThan(12);
      const note = round.staffNote();
      if (note) expect(keys).toContain(note.midi);
      expect(press(round, keys).at(-1)!.verdict, name).toBe('correct');
    }
  });
});

describe('ChordRound (ft_1_29.AC2)', () => {
  it('accepts the chord in any inversion and octave, only once all its notes are held together', () => {
    for (const keys of [[60, 64, 67], [64, 67, 72], [55, 60, 76], [43, 52, 84]]) {
      const round = roundOf(['C']);
      const results = press(round, keys);
      expect(results.slice(0, -1).map((r) => r.verdict)).toEqual(['held', 'held']);
      expect(results.at(-1)!.verdict).toBe('correct');
      expect(round.state()).toMatchObject({ solved: 1, xp: CHORD_REWARD.triad, lives: TRAINER_LIVES.chord });
    }
  });

  it('ft_1_29.AC10 a chord is paid by the pay of the round, by its key in the practice record; each wrong key before it halves its part, and the one that ends the round is told as missed (ft_0_10.AC11)', () => {
    const told: string[] = [];
    const round = new ChordRound({ ...content, steps: [{ id: 'one', nameKey: 'chords.step.c1', chords: ['C'] }] }, 0, 's', (key, { how, share, full }) => { told.push(`${key} ${how} ${share} of ${full}`); return 7; });
    const chord = () => { for (const k of [60, 64, 67]) round.press(off(k)); press(round, [60, 64, 67]); };
    chord();
    round.press(on(61));
    round.press(on(63));
    chord();
    chord();
    expect(round.state().xp).toBe(21);
    round.press(on(61));
    expect(round.state().over).toBe(true);
    expect(told).toEqual(['chord:C-major right 1 of 10', 'chord:C-major missed 0.25 of 10', 'chord:C-major right 1 of 10', 'chord:C-major missed 0 of 10']);
  });

  it('ft_0_10.AC15 a step holds ten times what each chord pays, and in a step of pairs each change once', () => {
    const steps = [{ id: 'a', nameKey: 'chords.step.c1' as const, chords: ['C', 'D', 'G7'] }, { id: 'b', nameKey: 'chords.step.p1' as const, chords: ['C', 'F'], progression: { limitMs: 2000, bonus: 2 } }];
    expect(chordWorth({ ...content, steps }, 0)).toEqual({ 'chord:C-major': 10, 'chord:D-major': 20, 'chord:G-dominant-seventh': 30 });
    expect(chordWorth({ ...content, steps }, 1)).toEqual({ 'chord:C-major': 10, 'chord:F-major': 10, 'pair:C>F': 2, 'pair:F>C': 2 });
  });

  it('a note let go before the chord is complete must be pressed again', () => {
    const round = roundOf(['C']);
    press(round, [60, 64]);
    round.press(off(60));
    expect(round.press(on(67)).verdict).toBe('held');
    expect(round.press(on(48)).verdict).toBe('correct');
  });

  it('a doubled note is fine; a seventh chord needs its four notes', () => {
    const round = roundOf(['G7']);
    expect(press(round, [43, 55, 59, 62]).map((r) => r.verdict)).toEqual(['held', 'held', 'held', 'held']);
    expect(round.press(on(65)).verdict).toBe('correct');
  });

  it('a wrong note costs a life and names itself; the third ends the round and keeps the XP', () => {
    const round = roundOf(['C', 'G']);
    press(round, [60, 64, 67]);
    const target = round.target();
    const outside = [61, 63, 66, 68, 70].find((k) => !target.pitchClasses.includes(k % 12))!;
    expect(round.press(on(outside))).toMatchObject({ verdict: 'wrong', midi: outside });
    expect(round.state().lives).toBe(TRAINER_LIVES.chord - 1);
    round.press(off(outside));
    round.press(on(outside));
    round.press(off(outside));
    round.press(on(outside));
    expect(round.state()).toMatchObject({ lives: 0, over: true, xp: CHORD_REWARD.triad });
    expect(round.press(on(target.pitchClasses[0]! + 60)).verdict).toBe('over');
  });

  it('a key still held from the last chord that belongs to the next one counts: a common tone may stay down', () => {
    const round = startingWith(['C', 'Am'], 'C');
    // C E G held; Am shares C and E: keep them down, let G go and press A
    press(round, [60, 64, 67]);
    expect(round.target().name).toBe('Am');
    round.press(off(67));
    expect(round.press(on(69))).toMatchObject({ verdict: 'correct' });
    expect(round.state().solved).toBe(2);
  });

  it('a key still held from the last chord that is not in the next one neither counts nor costs a life', () => {
    const round = startingWith(['C', 'F'], 'C');
    press(round, [60, 64, 67]);
    expect(round.target().name).toBe('F');
    // C is kept (it is in F), E and G stay down too; F and A complete the chord
    expect(round.press(on(65)).verdict).toBe('held');
    expect(round.press(on(69)).verdict).toBe('correct');
    expect(round.state().lives).toBe(TRAINER_LIVES.chord);
  });

  it('never asks the same chord twice in a row when the step has another, and the same seed asks the same chords', () => {
    const names = (seed: string) => {
      const round = roundOf(['C', 'F', 'G'], seed);
      const asked: string[] = [];
      for (let i = 0; i < 12; i++) {
        const chord = round.target();
        asked.push(chord.name);
        const root = chord.pitchClasses.map((pc) => 60 + pc);
        press(round, root);
        for (const k of root) round.press(off(k));
      }
      return asked;
    };
    const asked = names('seed');
    for (let i = 1; i < asked.length; i++) expect(asked[i]).not.toBe(asked[i - 1]);
    expect(names('seed')).toEqual(asked);
  });
});

describe('wrongKeySpelling (ft_1_29.AC2)', () => {
  const spelled = (chord: string, midi: number) => {
    const s = wrongKeySpelling(parseChord(content, chord), midi);
    return `${s.step}${s.alter < 0 ? 'b' : s.alter > 0 ? '#' : ''}`;
  };

  it('ft_1_29.AC2 names a wrong black key with flats for a chord on the flat side of the circle of fifths', () => {
    expect(spelled('F', 61)).toBe('Db');
    expect(spelled('Cm', 68)).toBe('Ab');
    expect(spelled('Dm', 61)).toBe('Db');
    expect(spelled('Gm', 66)).toBe('Gb');
    expect(spelled('Bb', 66)).toBe('Gb');
    expect(spelled('Fm7', 66)).toBe('Gb');
  });

  it('ft_1_29.AC2 names it with sharps for a chord on the sharp side, and for C and Am', () => {
    expect(spelled('G', 61)).toBe('C#');
    expect(spelled('Em', 70)).toBe('A#');
    expect(spelled('C', 61)).toBe('C#');
    expect(spelled('Am', 63)).toBe('D#');
    expect(spelled('C#m', 70)).toBe('A#');
  });

  it('ft_1_29.AC2 a white key keeps its letter', () => {
    expect(spelled('Eb', 62)).toBe('D');
  });
});

describe('a chord with one of its notes on the staff (ft_1_29.AC6)', () => {
  /** A round of `names` in a step that shows a note on the staff. */
  const staffRound = (names: string[], seed = 's') => new ChordRound({ ...content, steps: [{ id: 't', nameKey: 'chords.step.c4', chords: names, staffNote: true }] }, 0, seed);

  it('ft_1_29.AC6 shows one key of the chord in octave 4, spelled on the side of the chord\'s key; a step without it shows none', () => {
    for (let i = 0; i < 40; i++) {
      const round = staffRound(['C', 'Bb', 'F#m', 'Db', 'G7'], `s${i}`);
      const note = round.staffNote()!;
      expect(note.midi).toBeGreaterThanOrEqual(60);
      expect(note.midi).toBeLessThanOrEqual(71);
      expect(round.target().pitchClasses).toContain(note.midi % 12);
      expect(note.spelling).toEqual(wrongKeySpelling(round.target(), note.midi));
    }
    expect(roundOf(['C']).staffNote()).toBeNull();
  });

  it('ft_1_29.AC6 the chord counts only once the key on the staff itself is held; its other notes may be in any octave', () => {
    const round = staffRound(['C']);
    const key = round.staffNote()!.midi;
    const others = round.target().pitchClasses.filter((pc) => pc !== key % 12).map((pc) => 36 + pc);
    // every note of the chord, but the staff's one an octave up: held, not yet right, and no life lost
    expect(press(round, [...others, key + 12]).map((r) => r.verdict)).toEqual(['held', 'held', 'held']);
    expect(round.state()).toMatchObject({ solved: 0, lives: TRAINER_LIVES.chord });
    expect(round.press(on(key)).verdict).toBe('correct');
    expect(round.state().solved).toBe(1);
  });

  it('ft_1_29.AC6 each chord shows a key of its own chord, and the same seed shows the same keys', () => {
    const keys = (seed: string) => {
      const round = staffRound(['C', 'F', 'G'], seed);
      const shown: number[] = [];
      for (let i = 0; i < 8; i++) {
        const note = round.staffNote()!;
        expect(round.target().pitchClasses).toContain(note.midi % 12);
        shown.push(note.midi);
        const chord = round.target().pitchClasses.map((pc) => 48 + pc);
        press(round, [...chord, note.midi]);
        for (const k of [...chord, note.midi]) round.press(off(k));
      }
      return shown;
    };
    expect(keys('seed')).toEqual(keys('seed'));
  });

  it('ft_1_29.AC5 the shipped steps include one with the staff note, after the triads it uses', () => {
    const step = content.steps.find((s) => s.staffNote === true);
    expect(step).toBeDefined();
    expect(content.steps.indexOf(step!)).toBeGreaterThan(content.steps.findIndex((s) => s.id === 'c2'));
  });
});

describe('what a chord pays (ft_1_29.AC10)', () => {
  const xp = (name: string) => chordXp(parseChord(content, name));

  it('ft_1_29.AC10 a triad on white keys pays 1, a triad with a black key 2, a chord of four notes 3', () => {
    expect(['C', 'F', 'G', 'Am', 'Dm', 'Em', 'Bdim'].map(xp)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(['Bb', 'D', 'E', 'A', 'Cm', 'Fm', 'F#m', 'Db'].map(xp)).toEqual([2, 2, 2, 2, 2, 2, 2, 2]);
    expect(['G7', 'Am7', 'Cmaj7', 'Fmaj7', 'Bm7b5', 'Cdim7', 'C6'].map(xp)).toEqual([3, 3, 3, 3, 3, 3, 3]);
  });

  it('ft_1_29.AC10 the shipped steps keep their order of difficulty: the first step is white triads, so it pays 1 a chord', () => {
    const step = content.steps[0]!;
    expect(step.chords.map(xp)).toEqual(step.chords.map(() => CHORD_REWARD.triad));
  });
});

describe('two chords in a row (ft_1_29.AC11)', () => {
  const step = (limitMs: number, bonus: number, names = ['C', 'G']) => ({ id: 'p', nameKey: 'chords.step.p1' as const, chords: names, progression: { limitMs, bonus } });
  const pairRound = (limitMs: number, bonus: number, pay?: ConstructorParameters<typeof ChordRound>[3]) => new ChordRound({ ...content, steps: [step(limitMs, bonus)] }, 0, 's', pay);
  /** Press the whole chord at `timeMs` and let it go. */
  const play = (round: ChordRound, chord: { pitchClasses: number[] }, timeMs: number) => {
    const keys = chord.pitchClasses.map((pc) => 60 + pc);
    const results = keys.map((midi) => round.press({ ...on(midi), timeMs }));
    for (const midi of keys) round.press({ ...off(midi), timeMs });
    return results.at(-1)!;
  };

  it('ft_1_29.AC11 asks the first and the second chord of a pair, the second a chord other than the first', () => {
    for (let i = 0; i < 20; i++) {
      const round = new ChordRound({ ...content, steps: [step(2000, 1, ['C', 'F', 'G'])] }, 0, `s${i}`);
      const pair = round.pair()!;
      expect(pair).toMatchObject({ phase: 0, limitMs: 2000 });
      expect(pair.second.name).not.toBe(pair.first.name);
      expect(round.target().name).toBe(pair.first.name);
      play(round, pair.first, 0);
      expect(round.pair()).toMatchObject({ phase: 1 });
      expect(round.pair()!.first.name).toBe(pair.first.name);
      expect(round.target().name).toBe(pair.second.name);
    }
  });

  it('ft_1_29.AC11 a step without a progression has no pair', () => {
    expect(roundOf(['C', 'G']).pair()).toBeNull();
  });

  it('ft_1_29.AC11 a change within the limit counts from the first chord being complete and pays the bonus on top of the chords', () => {
    const round = pairRound(2000, 2);
    const { first, second } = round.pair()!;
    play(round, first, 1000);
    const done = play(round, second, 2900);
    expect(done).toMatchObject({ verdict: 'correct', transition: { ms: 1900, inTime: true, bonus: 2 } });
    expect(round.state()).toMatchObject({ solved: 2, xp: 2 * CHORD_REWARD.triad + 2, transition: { ms: 1900, inTime: true, bonus: 2 } });
  });

  it('ft_1_29.AC11 a change that is too slow still counts and still pays its chords, but no bonus, and costs no life', () => {
    const round = pairRound(2000, 2);
    const { first, second } = round.pair()!;
    play(round, first, 0);
    const done = play(round, second, 2001);
    expect(done).toMatchObject({ verdict: 'correct', transition: { ms: 2001, inTime: false, bonus: 0 } });
    expect(round.state()).toMatchObject({ solved: 2, xp: 2 * CHORD_REWARD.triad, lives: TRAINER_LIVES.chord });
  });

  it('ft_1_29.AC11 the bonus is paid by the pair\'s own item key, all of it the first time', () => {
    const asked: string[] = [];
    const round = pairRound(5000, 3, (key, { how, full, whole }) => { asked.push(`${key} ${how} ${full}${whole ? ' whole' : ''}`); return 0; });
    const { first, second } = round.pair()!;
    play(round, first, 0);
    play(round, second, 100);
    expect(asked).toEqual([`${itemOfChord(content, first)} right 10`, `${itemOfChord(content, second)} right 10`, `pair:${first.name}>${second.name} right 3 whole`]);
  });

  it('ft_1_29.AC11 after a pair a new pair starts whose first chord is not the last one played; a wrong key costs a life but not the clock', () => {
    const round = pairRound(2000, 1);
    const { first, second } = round.pair()!;
    play(round, first, 0);
    const outside = [61, 63, 66, 68, 70].find((k) => !second.pitchClasses.includes(k % 12))!;
    expect(round.press({ ...on(outside), timeMs: 500 }).verdict).toBe('wrong');
    round.press({ ...off(outside), timeMs: 500 });
    expect(play(round, second, 1500)).toMatchObject({ transition: { ms: 1500, inTime: true } });
    expect(round.state().lives).toBe(TRAINER_LIVES.chord - 1);
    expect(round.pair()).toMatchObject({ phase: 0 });
    expect(round.target().name).not.toBe(second.name);
  });

  it('ft_1_29.AC11 the shipped progression steps get faster, and pay more for it, step by step', () => {
    const steps = content.steps.filter((s) => s.progression);
    expect(steps.map((s) => s.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    const white = steps.slice(0, 3).map((s) => s.progression!);
    expect(white.map((p) => p.limitMs)).toEqual([...white.map((p) => p.limitMs)].sort((a, b) => b - a));
    expect(white.map((p) => p.bonus)).toEqual([...white.map((p) => p.bonus)].sort((a, b) => a - b));
    expect(content.steps.indexOf(steps[0]!)).toBeGreaterThan(content.steps.findIndex((s) => s.id === 'c3'));
  });
});

describe('a chord whose keys were lit (ft_1_61 rule 20)', () => {
  it('ft_1_61.AC25 counts with no life lost and no XP, and the next one pays again', () => {
    const round = startingWith(['C', 'F'], 'C');
    round.giveKeys();
    press(round, [60, 64, 67]);
    expect(round.state()).toMatchObject({ solved: 1, lives: TRAINER_LIVES.chord, xp: 0 });
    for (const key of [60, 64, 67]) round.press(off(key));
    press(round, [65, 69, 72]);
    expect(round.state().xp).toBeGreaterThan(0);
  });

  it('ft_1_61.AC25 comes back in a drill', () => {
    const drill = new ChordRound(content, { queue: ['chord:C-major', 'chord:F-major'], returns: {} }, 's');
    drill.giveKeys();
    press(drill, [60, 64, 67]);
    expect(drill.drillLeft()).toBe(2);
  });

  it.each([['first', true, false], ['second', false, true]])('ft_1_61.AC25 a pair whose %s chord was lit pays no bonus', (_which, first, second) => {
    const pair = new ChordRound({ ...content, steps: [{ id: 't', nameKey: 'chords.step.c1', chords: ['C', 'F'], progression: { limitMs: 5000, bonus: 2 } }] }, 0, 's');
    if (first) pair.giveKeys();
    press(pair, pair.awaitedKeys());
    if (second) pair.giveKeys();
    const last = press(pair, pair.awaitedKeys()).find((p) => p.verdict === 'correct');
    expect(last).toMatchObject({ verdict: 'correct', transition: { bonus: 0 } });
  });
});
