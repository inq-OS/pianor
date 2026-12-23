// Covers ft_1_75.AC1 to AC5: a stopped tune, the right places for each missing note, what a wrong key missed, and which tune comes.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { spellingToMidi, STEPS, type Spelling } from '../chart/pitch';
import { compilePiece } from '../piece/compile';
import { melodyIn } from '../transpose';
import { beforeEnd, endedTune, endingAnswer, endingBars, endingRound, endingRounds, ENDING_STEP_IDS, ENDING_STEPS, nextEndingRound, openPlaces, tuneSoFar, type EndingRound, type EndingStep } from './index';

const WHOLE = { from: 0, to: 3 };
const [step, otherKey, walk, own] = ENDING_STEPS as [EndingStep, EndingStep, EndingStep, EndingStep];

function tune(abc: string, key = 'C', id = 't'): Chart {
  const meta = JSON.stringify({ id, title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:${key}\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const name = (s: Spelling) => `${s.step}${['b', '', '#'][s.alter + 1]}${s.octave}`;
const names = (chart: Chart) => melodyIn(chart).map((n) => name(n.spelling)).join(' ');
const places = (round: EndingRound, placed: readonly Spelling[] = []) => openPlaces(round, placed).map((i) => `${STEPS[i % 7]}${Math.floor(i / 7)}`).join(' ');
const key = (text: string): number => spellingToMidi({ step: text[0] as 'C', alter: text.includes('#') ? 1 : text.includes('b') ? -1 : 0, octave: Number(text.at(-1)) });
const missing = (rounds: readonly EndingRound[], n: number, fifths = 0) => {
  const round = rounds.find((r) => r.missing.length === n && r.written.keyMap[0]!.fifths === fifths);
  if (!round) throw new Error(`no round with ${n} missing in ${fifths}`);
  return round;
};
/** Plays `keys` in turn and gives the notes they wrote; fails on a wrong one. */
const played = (round: EndingRound, keys: string): Spelling[] => keys.split(' ').reduce<Spelling[]>((placed, k) => {
  const answer = endingAnswer(round, placed, key(k));
  if (!answer.right) throw new Error(`${k} is wrong after ${placed.map(name).join(' ')}`);
  return [...placed, answer.spelling];
}, []);

const stepHome = tune('C D E F | G2 E2 | F E D E | D2 C2 |]');
const leapHome = tune('C D E F | G2 E2 | F D E D | E2 C2 |]');

describe('a tune that stopped before its end (ft_1_75 rule 2)', () => {
  it('ft_1_75.AC1 lacks its last note alone, the home note, a step away', () => {
    const round = endingRounds(stepHome, WHOLE, step)[0]!;
    expect(round.missing.map((i) => name(round.written.notes[i]!.spelling))).toEqual(['C4']);
    expect(name(beforeEnd(round).spelling)).toBe('D4');
    expect(endingRounds(leapHome, WHOLE, step)).toEqual([]);
  });

  it('ft_1_75.AC1 takes only four bars that end on the home note of a major key, with no foreign note at the end', () => {
    expect(endingBars(stepHome)).toEqual([WHOLE]);
    expect(endingBars(tune('C D E F | G2 E2 | F E D E | C2 D2 |]'))).toEqual([]);
    expect(endingBars(tune('A B c d | e2 c2 | d c B c | B2 A2 |]', 'Am'))).toEqual([]);
    expect(endingBars(tune('C D E F | G2 E2 | F ^F G E | D2 C2 |]'))).toEqual([]);
  });

  it('ft_1_75.AC2 stands in other keys from the second step on, so home is not always C', () => {
    const rounds = endingRounds(stepHome, WHOLE, otherKey);
    expect(rounds.map((r) => Math.abs(r.written.keyMap[0]!.fifths)).every((signs) => signs >= 1 && signs <= 3)).toBe(true);
    const inG = missing(rounds, 1, 1);
    expect(names(inG.written)).toBe('G4 A4 B4 C5 D5 B4 C5 B4 A4 B4 A4 G4');
    expect(places(inG)).toBe('G3 G4 G5');
    // a tune written with a signature is asked in its own key too
    expect(missing(endingRounds(tune('G A B c | d2 B2 | c B A B | A2 G2 |]', 'G'), WHOLE, otherKey), 1, 1)).toBeDefined();
  });

  it('ft_1_75.AC2 a walk and an own ending come in C and in the other keys', () => {
    for (const s of [walk, own]) expect(new Set(endingRounds(stepHome, WHOLE, s).map((r) => r.written.keyMap[0]!.fifths))).toEqual(new Set([-3, -2, -1, 0, 1, 2, 3]));
  });

  it('ft_1_75.AC1 never starts the missing notes at the held half of a tied note', () => {
    const tied = tune('C D E F | G2 E2- | E D E D | C3 z |');
    for (const s of ENDING_STEPS) for (const round of endingRounds(tied, WHOLE, s)) expect(beforeEnd(round).tieNext ?? false).toBe(false);
    expect(endingRounds(tied, WHOLE, walk).length).toBeGreaterThan(0);
  });

  it('ft_1_75.AC1 draws the same round for the same seed, and none where the tune does not serve the step', () => {
    const one = () => endingRound(stepHome, [WHOLE], own, 's');
    expect(one()).toEqual(one());
    expect(endingRound(leapHome, [WHOLE], step, 's')).toBeNull();
  });
});

describe('which keys are right (ft_1_75 rule 4)', () => {
  it('ft_1_75.AC3 any home note near the staff ends the tune, and it is written where it was played', () => {
    const round = endingRounds(stepHome, WHOLE, step)[0]!;
    expect(places(round)).toBe('C4 C5 C6');
    expect(names(endedTune(round, played(round, 'C5')))).toBe('C4 D4 E4 F4 G4 E4 F4 E4 D4 E4 D4 C5');
  });

  it('ft_1_75.AC3 a note on another key loses the finger written for the old one', () => {
    const round = endingRounds(tune('C D E F | G2 E2 | F E D E | !2!D2 !1!C2 |]'), WHOLE, step)[0]!;
    const finger = (keys: string) => endedTune(round, played(round, keys)).notes.at(-1)!.finger;
    expect([finger('C4'), finger('C5')]).toEqual([1, undefined]);
  });

  it('ft_1_75.AC3 a walk goes home by steps, and never so far that home is out of reach', () => {
    // stopped on E4, before the last four notes
    const round = missing(endingRounds(stepHome, WHOLE, walk), 4);
    expect(name(beforeEnd(round).spelling)).toBe('E4');
    expect(places(round)).toBe('D4 E4 F4');
    expect(places(round, played(round, 'F4'))).toBe('E4');
    expect(played(round, 'D4 E4 D4 C4').map(name)).toEqual(['D4', 'E4', 'D4', 'C4']);
    expect(played(round, 'E4 E4 D4 C4')).toHaveLength(4);
  });

  it('ft_1_75.AC3 a walk never leads to a home too far off the staff to stand on it', () => {
    // over the staff B6 lies next to a C7 no one would read: the way back to C6 is the only one
    const high = missing(endingRounds(tune("c' d' e' f' | g'2 e'2 | f' e' d' e' | d' c' d' c' |]"), WHOLE, walk), 4);
    expect(name(beforeEnd(high).spelling)).toBe('E6');
    for (const first of openPlaces(high, [])) expect(first).toBeLessThanOrEqual(6 * 7 + 3);
  });

  it('ft_1_75.AC3 an own ending moves up to a fifth at a time, in the key, and ends at home', () => {
    const round = missing(endingRounds(stepHome, WHOLE, own), 4);
    expect(played(round, 'B4 G4 F4 C4')).toHaveLength(4);
    expect(endingAnswer(round, [], key('C5'))).toMatchObject({ right: false, up: false, letters: 1 });
    expect(places(round, played(round, 'B4 G4 B4'))).toBe('C5');
  });

  it('ft_1_75.AC3 the tune\'s own ending is always right', () => {
    for (const chart of [stepHome, leapHome]) for (const s of ENDING_STEPS) for (const round of endingRounds(chart, WHOLE, s)) {
      const end = round.missing.map((i) => round.written.notes[i]!);
      const placed = played(round, end.map((n) => name(n.spelling)).join(' '));
      expect(endedTune(round, placed)).toEqual(round.written);
    }
  });
});

describe('what a wrong key missed (ft_1_75 rule 5)', () => {
  it('ft_1_75.AC4 names a key outside the tune\'s key, and else the way to the nearest right place and how far', () => {
    const round = endingRounds(stepHome, WHOLE, step)[0]!;
    expect(endingAnswer(round, [], key('C#4'))).toEqual({ right: false, miss: 'outside', alter: 0 });
    expect(endingAnswer(round, [], key('D4'))).toEqual({ right: false, miss: 'away', up: false, letters: 1 });
    expect(endingAnswer(round, [], key('G4'))).toEqual({ right: false, miss: 'away', up: true, letters: 3 });
    const inG = missing(endingRounds(stepHome, WHOLE, otherKey), 1, 1);
    expect(endingAnswer(inG, [], key('F4'))).toEqual({ right: false, miss: 'outside', alter: 1 });
    expect(endingAnswer(inG, [], key('F#4'))).toEqual({ right: false, miss: 'away', up: true, letters: 1 });
  });
});

describe('what sounds (ft_1_75 rule 2)', () => {
  it('ft_1_75.AC1 the tune up to where it stands now: nothing of its own end is heard before it is played', () => {
    const round = missing(endingRounds(stepHome, WHOLE, walk), 4);
    expect(names(tuneSoFar(round, []))).toBe('C4 D4 E4 F4 G4 E4 F4 E4');
    expect(names(tuneSoFar(round, played(round, 'F4 E4')))).toBe('C4 D4 E4 F4 G4 E4 F4 E4 F4 E4');
  });
});

describe('which tune stops next (ft_1_75 rule 6)', () => {
  it('ft_1_75.AC5 one the student has learned, never the piece in hand nor the same bars twice running', () => {
    const ends = ['F E D E | D2 C2', 'E F G F | D2 C2', 'G F E F | D2 C2', 'E D E F | D2 C2'];
    const tunes = ends.map((end, i) => ({ chart: tune(`C D E F | G2 E2 | ${end} |]`, 'C', `t${i}`), learned: i !== 3, level: 3 }));
    const drawn = (who: Parameters<typeof nextEndingRound>[1]) => new Set(Array.from({ length: 40 }, (_, i) => nextEndingRound(tunes, who, step, `s${i}`)!.piece));
    expect(drawn({ level: 3, inHand: null })).toEqual(new Set(['t0', 't1', 't2']));
    expect(drawn({ level: 3, inHand: 't1' })).toEqual(new Set(['t0', 't2', 't3']));
    expect(drawn({ level: 3, inHand: null, last: 't0:0' })).not.toContain('t0');
    expect(nextEndingRound([], { level: 3, inHand: null }, step, 's')).toBeNull();
  });

  it('each step has the name it is saved by', () => {
    expect(ENDING_STEPS.map((s) => s.id)).toEqual([...ENDING_STEP_IDS]);
  });
});
