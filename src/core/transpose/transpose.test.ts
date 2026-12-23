// Covers ft_1_72.AC1 to AC6 and AC9: the steps, a round's two lines, the reach, the notes asked, and what a wrong key missed.
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart';
import { learnPlan } from '../learn/plan';
import { DEFAULT_LEARN_SETTINGS, learnHands, learnStepBars, START_PROGRESS, type LearnProgress } from '../learn/progress';
import { compilePiece } from '../piece/compile';
import { firstAsked, melodyIn, meantNote, missedIn, movedBy, moveMiss, nextTransposeRound, outOfReach, roundKey, startedAt, transposeBars, transposeCounts, transposePage, transposeRound, transposeRounds, transposeTunes, TRANSPOSE_OPEN, TRANSPOSE_RULES, TRANSPOSE_STEP_IDS, TRANSPOSE_STEPS, type TransposeRound, type TransposeStep } from './index';

const WHOLE = { from: 0, to: 3 };
const [missingNote, missingBar, firstOnly, oneSign, byEar, findStart, wide, farKeys, bothHands] = TRANSPOSE_STEPS as [TransposeStep, TransposeStep, TransposeStep, TransposeStep, TransposeStep, TransposeStep, TransposeStep, TransposeStep, TransposeStep];

function tune(abc: string, key = 'C'): Chart {
  const hands = abc.includes('V:LH') ? ['RH', 'LH'] : ['RH'];
  const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:${key}\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const names = (chart: Chart) => melodyIn(chart).map((n) => `${n.spelling.step}${['b', '', '#'][n.spelling.alter + 1]}${n.spelling.octave}`).join(' ');
const at = (rounds: readonly TransposeRound[], semitones: number) => {
  const round = rounds.find((r) => r.home.semitones === semitones);
  if (!round) throw new Error(`no round ${semitones} away: ${rounds.map((r) => r.home.semitones).join(' ')}`);
  return round;
};

const fiveKeys = tune('C D E F | G2 E2 | F E D E | C4 |]');

describe('a round of transposing (ft_1_72 rule 2)', () => {
  it('ft_1_72.AC1 moves the tune with every interval kept, up and down', () => {
    expect(names(at(transposeRounds(fiveKeys, WHOLE, firstOnly, 's'), 7).moved)).toBe('G4 A4 B4 C5 D5 B4 C5 B4 A4 B4 G4');
    const high = tune('c d e f | g2 e2 | f e d e | c4 |]');
    expect(names(at(transposeRounds(high, WHOLE, firstOnly, 's'), -5).moved)).toBe('G4 A4 B4 C5 D5 B4 C5 B4 A4 B4 G4');
    for (const round of transposeRounds(fiveKeys, WHOLE, farKeys, 's')) {
      round.moved.notes.forEach((n, i) => expect(n.midi - round.written.notes[i]!.midi).toBe(round.home.semitones));
    }
  });

  it('ft_1_72.AC1 names the move as musicians do: up a fifth, down a fourth', () => {
    expect(movedBy(at(transposeRounds(fiveKeys, WHOLE, firstOnly, 's'), 7))).toEqual({ up: true, interval: 5 });
    expect(movedBy(at(transposeRounds(tune('c d e f | g2 e2 | f e d e | c4 |]'), WHOLE, firstOnly, 's'), -5))).toEqual({ up: false, interval: 4 });
  });

  it('ft_1_72.AC1 the first steps move white keys to white keys with the hand in the same shape', () => {
    // F holds a B flat for this tune and D an F sharp: only G is all white
    // (and the G under middle C puts most of it on ledger lines)
    expect(transposeRounds(fiveKeys, WHOLE, missingNote, 's').map((r) => r.home.semitones)).toEqual([7]);
    // a tune that already has a black key waits for a later step
    expect(transposeRounds(tune('D E F G | A2 F2 | G F E F | D4 |]', 'D'), WHOLE, missingNote, 's')).toEqual([]);
    // six keys wide waits too
    const six = tune('C D E F | G2 A2 | F E D E | C4 |]');
    expect(transposeRounds(six, WHOLE, firstOnly, 's')).toEqual([]);
    expect(transposeRounds(six, WHOLE, wide, 's').length).toBeGreaterThan(0);
  });

  it('ft_1_72.AC5 a tune in five flats is never moved to five sharps or more: the page has no room for both signatures', () => {
    const flats = tune('D E F G | A2 F2 | G F E F | B D3 |]', 'Db');
    const keys = transposeRounds(flats, WHOLE, wide, 's').flatMap((r) => [r.moved, ...r.starts.map((s) => s.moved)]).map((c) => c.keyMap[0]!.fifths);
    expect(keys.length).toBeGreaterThan(0);
    expect(Math.max(...keys)).toBeLessThan(5);
  });

  it('ft_1_72.AC1 the first steps refuse a tune with a black key of its own, before or after the move', () => {
    for (const step of [missingNote, missingBar, firstOnly]) {
      expect(transposeRounds(tune('A B c B | ^G2 A2 | c B A ^G | A4 |]', 'Am'), WHOLE, step, 's')).toEqual([]);
      expect(transposeRounds(tune('C D E ^F | G2 E2 | ^F E D E | C4 |]'), WHOLE, step, 's')).toEqual([]);
    }
  });

  it('ft_1_72.AC2 the new key has as many sharps or flats as the step names, and the tune meets one of them', () => {
    const met = (r: TransposeRound) => r.moved.notes.some((n) => n.spelling.alter !== 0);
    for (const [step, least, most] of [[oneSign, 1, 1], [byEar, 1, 1], [farKeys, 2, 3]] as const) {
      const rounds = transposeRounds(fiveKeys, WHOLE, step, 's');
      expect(rounds.length).toBeGreaterThan(0);
      for (const r of rounds) {
        expect(Math.abs(r.home.fifths)).toBeGreaterThanOrEqual(least);
        expect(Math.abs(r.home.fifths)).toBeLessThanOrEqual(most);
        expect(met(r)).toBe(true);
      }
    }
    for (const step of [findStart, wide]) for (const r of transposeRounds(fiveKeys, WHOLE, step, 's')) expect(Math.abs(r.home.fifths)).toBeLessThanOrEqual(1);
  });

  it('ft_1_72.AC2 the ear has exactly one black key to find', () => {
    // C with an F sharp of its own stands all white in F, and in G it has a C sharp and no F
    const own = tune('C D E ^F | G2 E2 | ^F E D E | C4 |]');
    const black = (r: TransposeRound) => new Set(r.moved.notes.filter((n) => [1, 3, 6, 8, 10].includes(n.midi % 12)).map((n) => n.midi % 12)).size;
    for (const chart of [own, fiveKeys]) for (const r of transposeRounds(chart, WHOLE, byEar, 's')) expect(black(r)).toBe(1);
    expect(transposeRounds(own, WHOLE, byEar, 's').map((r) => r.home.fifths)).not.toContain(-1);
  });

  it('ft_1_72.AC2 draws the new signature, or leaves it out for the ear to find', () => {
    const drawn = at(transposeRounds(fiveKeys, WHOLE, oneSign, 's'), 5);
    expect(names(drawn.moved)).toContain('Bb4');
    expect(drawn.moved.keyMap[0]!.fifths).toBe(-1);
    const heard = at(transposeRounds(fiveKeys, WHOLE, byEar, 's'), 5);
    expect(names(heard.moved)).toBe(names(drawn.moved));
    expect(heard.moved.keyMap[0]!.fifths).toBe(0);
    // no note of the tune meets G's F sharp: nothing new is shown
    expect(at(transposeRounds(fiveKeys, WHOLE, missingNote, 's'), 7).moved.keyMap[0]!.fifths).toBe(0);
  });

  it('ft_1_72.AC3 the reach holds all of the moved tune and never all of the written one', () => {
    for (const step of [missingNote, oneSign, findStart, farKeys]) {
      for (const { written, moved, reach } of transposeRounds(fiveKeys, WHOLE, step, 's')) {
        expect(outOfReach(melodyIn(moved), reach)).toEqual([]);
        expect(outOfReach(melodyIn(written), reach).length).toBeGreaterThan(0);
      }
    }
    // where the student finds the start, more than one fits
    const found = at(transposeRounds(fiveKeys, WHOLE, findStart, 's'), 7);
    const starts = Array.from({ length: 23 }, (_, i) => i - 11).filter((by) => outOfReach(melodyIn(found.written).map((n) => ({ midi: n.midi + by })), found.reach).length === 0);
    expect(starts).toEqual([7, 8, 9]);
    expect(found.starts.map((s) => s.home.semitones)).toEqual([7, 8, 9]);
    // a given start is not looked for
    expect(at(transposeRounds(fiveKeys, WHOLE, oneSign, 's'), 5).starts).toEqual([]);
  });

  it('ft_1_72.AC9 any key that brings the whole tune within reach is taken as the start, and the line stands from there', () => {
    const round = at(transposeRounds(fiveKeys, WHOLE, findStart, 's'), 7);
    for (const [key, semitones, line] of [[67, 7, 'G4 A4 B4 C5'], [68, 8, 'Ab4 Bb4 C5 Db5'], [69, 9, 'A4 B4 C#5 D5']] as const) {
      const started = startedAt(round, key)!;
      expect(started.home.semitones).toBe(semitones);
      expect(names(started.moved).startsWith(line)).toBe(true);
      expect(started.starts).toEqual([]);
      expect(outOfReach(melodyIn(started.moved), started.reach)).toEqual([]);
      // a start once found stays
      expect(startedAt(started, 67)).toBeNull();
    }
    for (const key of [60, 66, 70, 79]) expect(startedAt(round, key)).toBeNull();
    // the old signature stands until then, so none of the starts is told; after it the new one
    expect(transposePage(round).chart.keyMap).toHaveLength(1);
    expect(transposePage(startedAt(round, 69)!).chart.keyMap.map((k) => k.fifths)).toEqual([0, 3]);
  });

  it('ft_1_72.AC9 a key with two or three sharps or flats is named by its signature, and one start brings the tune there', () => {
    const rounds = transposeRounds(fiveKeys, WHOLE, farKeys, 's');
    expect(rounds.length).toBeGreaterThan(0);
    for (const r of rounds) {
      expect(r.starts.map((s) => s.home)).toEqual([r.home]);
      expect(Math.abs(transposePage(r).chart.keyMap[1]!.fifths)).toBeGreaterThanOrEqual(2);
      expect(startedAt(r, r.moved.notes[0]!.midi)!.moved).toEqual(r.moved);
    }
    // E flat struck as E: its own sign is what is missing
    const flat = at(rounds, 3);
    expect(missedIn(flat, 0, 64)).toEqual({ miss: 'sign', right: 63 });
  });

  it('ft_1_72.AC9 a wrong start is told from the nearest right one', () => {
    const round = at(transposeRounds(fiveKeys, WHOLE, findStart, 's'), 7);
    expect(missedIn(round, 0, 60)).toEqual({ miss: 'old-place', right: 67 });
    expect(missedIn(round, 0, 66)).toEqual({ miss: 'too-near', right: 67 });
    expect(missedIn(round, 0, 71)).toEqual({ miss: 'too-far', right: 69 });
    expect(missedIn(round, 0, 57)).toEqual({ miss: 'direction', right: 67 });
    expect(missedIn(round, 0, 68)).toBeNull();
    // the start found, the line is judged from there
    expect(missedIn(startedAt(round, 68)!, 3, 74)).toEqual({ miss: 'sign', right: 73 });
  });

  it('ft_1_72.AC4 asks one note, one bar, all but the first, or every note', () => {
    const asked = (step: TransposeStep, seed = 's') => at(transposeRounds(fiveKeys, WHOLE, step, seed), 7);
    const seeds = Array.from({ length: 20 }, (_, i) => `s${i}`);
    for (const seed of seeds) {
      const { asked: [gap, ...more], moved } = asked(missingNote, seed);
      expect(more).toEqual([]);
      // the missing note is one the tune moves to
      expect(moved.notes[gap!]!.midi).not.toBe(moved.notes[gap! - 1]!.midi);
      const bar = asked(missingBar, seed);
      const bars = new Set(bar.asked.map((i) => bar.moved.notes[i]!.bar));
      expect(bars.size).toBe(1);
      expect(bars.has(0)).toBe(false);
      expect(bar.asked).toEqual(bar.moved.notes.flatMap((n, i) => (bars.has(n.bar) ? [i] : [])));
    }
    expect(asked(firstOnly).asked).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(asked(findStart).asked).toHaveLength(11);
    expect(new Set(seeds.map((s) => asked(missingBar, s).asked[0])).size).toBeGreaterThan(1);
  });

  it('ft_1_72.AC4 never asks for a note that is only held on by a tie', () => {
    const tied = tune('C D E F | G2 E2 | F E D C- | C4 |]');
    for (let i = 0; i < 20; i++) {
      const round = at(transposeRounds(tied, WHOLE, missingBar, `t${i}`), 7);
      expect(round.asked.length).toBeGreaterThan(0);
      expect(round.moved.notes[round.asked[0]!]!.bar).not.toBe(3);
    }
    expect(at(transposeRounds(tied, WHOLE, firstOnly, 's'), 7).asked).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('ft_1_72.AC4 both hands move together, and only the melody is held within reach', () => {
    const two = tune('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC D E F | G2 E2 | F E D E | C4 |]\nV:LH\nC,4 | E,4 | G,4 | C,4 |]');
    expect(transposeRounds(two, WHOLE, firstOnly, 's')[0]!.moved.tracks).toHaveLength(1);
    const { moved, reach, asked } = at(transposeRounds(two, WHOLE, bothHands, 's'), 5);
    expect(moved.notes.filter((n) => n.track === 'lh').map((n) => n.midi)).toEqual([53, 57, 60, 53]);
    expect(reach.low).toBeGreaterThan(60);
    expect(asked).toHaveLength(moved.notes.length);
    // either hand may strike first and start the tune
    const round = at(transposeRounds(two, WHOLE, bothHands, 's'), 5);
    const first = (played: number) => meantNote(round, firstAsked(round), played);
    expect(firstAsked(round).map((i) => round.moved.notes[i]!.midi).sort((a, b) => a - b)).toEqual([53, 65]);
    expect(startedAt(round, 67)!.home.semitones).toBe(7);
    expect(startedAt(round, 55)!.home.semitones).toBe(7);
    // a wrong first key is told from the hand it lies nearer to, over any of the starts
    const [right, left] = [first(75), first(57)];
    expect(left).not.toBe(right);
    expect(missedIn(round, left, 57)).toMatchObject({ miss: 'too-far', right: 55 });
    expect(missedIn(round, right, 75)).toMatchObject({ miss: 'too-far', right: 67 });
    // the reach stands on the upper staff, so a tune in the left hand waits
    expect(transposeRounds(tune('V:RH clef=treble\nV:LH clef=bass\nV:RH\nz4 | z4 | z4 | z4 |]\nV:LH\nC, D, E, F, | G,2 E,2 | F, E, D, E, | C,4 |]'), WHOLE, bothHands, 's')).toEqual([]);
    // an empty place stands for one key, so a left hand of chords waits too
    expect(transposeRounds(tune('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC D E F | G2 E2 | F E D E | C4 |]\nV:LH\n[C,E,]4 | E,4 | G,4 | C,4 |]'), WHOLE, bothHands, 's')).toEqual([]);
    // a tune for one hand has no left hand to bring
    expect(transposeRounds(fiveKeys, WHOLE, bothHands, 's')).toEqual([]);
  });

  it('ft_1_72.AC5 puts both lines on one staff of eight bars, the moved one under the written one', () => {
    const round = at(transposeRounds(fiveKeys, WHOLE, oneSign, 's'), 5);
    const { chart, asked, movedFrom } = transposePage(round);
    expect(chartSchema.safeParse(chart).success).toBe(true);
    expect(chart.bars).toHaveLength(8);
    expect(chart.notes.slice(movedFrom).map((n) => n.midi)).toEqual(round.moved.notes.map((n) => n.midi));
    expect(chart.keyMap.map((k) => [k.tick, k.fifths])).toEqual([[0, 0], [chart.bars[4]!.startTick, -1]]);
    expect(asked[0]).toBe(movedFrom + 1);
  });

  it('ft_1_72.AC5 draws the same round for the same seed, and none where no tune serves the step', () => {
    const tunes = [{ chart: fiveKeys, bars: WHOLE }];
    expect(transposeRound(tunes, findStart, 'a')).toEqual(transposeRound(tunes, findStart, 'a'));
    expect(transposeRound(tunes, bothHands, 'a')).toBeNull();
    expect(transposeRound([], missingNote, 'a')).toBeNull();
  });

  it('ft_1_72.AC5 takes four bars of a tune of single notes, never a held pattern or chords', () => {
    expect(transposeBars(tune('C D E F | G2 E2 | F E D E | C4 | E F G F | E2 D2 | E D C D | C4 |]'))).toEqual(expect.arrayContaining([{ from: 0, to: 3 }, { from: 4, to: 7 }]));
    expect(transposeBars(tune('[CE] D E F | G2 E2 | F E D E | C4 |]'))).toEqual([]);
    // a note held under the moving tune
    expect(transposeBars(tune('C D E F | G2 E2 | F E D E | C4 & z E G z |]'))).toEqual([]);
    expect(transposeBars(tune('C D C D | C2 D2 | C D C D | C4 |]'))).toEqual([]);
  });
});

describe('what a wrong key missed (ft_1_72 rule 5)', () => {
  const { written, moved } = at(transposeRounds(fiveKeys, WHOLE, oneSign, 's'), 5); // F G A Bb C ...
  it('ft_1_72.AC6 names the missing flat, the old place, the wrong way, and too far or too near', () => {
    expect(moveMiss(written, moved, 3, 70)).toBeNull();
    expect(moveMiss(written, moved, 3, 71)).toBe('sign');
    expect(moveMiss(written, moved, 2, 64)).toBe('old-place');
    expect(moveMiss(written, moved, 2, 65)).toBe('direction');
    expect(moveMiss(written, moved, 2, 72)).toBe('too-far');
    expect(moveMiss(written, moved, 5, 70)).toBe('too-near'); // C down to A, only to B flat
    expect(moveMiss(written, moved, 2, 67)).toBe('too-near'); // G struck again where the tune moves on
    expect(moveMiss(written, moved, 1, 68)).toBe('sign'); // G with a sharp it does not have
    expect(moveMiss(written, moved, 0, 67)).toBe('too-far'); // the first note, from where it is written
    expect(moveMiss(written, moved, 0, 55)).toBe('direction');
  });

  it('ft_1_72.AC6 a round counts with nine asked notes in ten right at the first key', () => {
    const ten = Array.from({ length: 10 }, (_, i) => i);
    expect(transposeCounts([4], new Set())).toBe(true);
    expect(transposeCounts([4], new Set([4]))).toBe(false);
    expect(transposeCounts([4], new Set([5]))).toBe(true); // a note that stood on the line
    expect(transposeCounts(ten, new Set([1]))).toBe(true);
    expect(transposeCounts(ten, new Set([1, 2]))).toBe(false);
  });
});

describe('which tune comes next (ft_1_72 rule 4)', () => {
  const named = (id: string, abc: string): Chart => ({ ...tune(abc), id });
  const ups = ['C D E F | G2 E2 | F E D E | C4 |]', 'C E G E | F2 D2 | E D C D | C4 |]', 'G F E D | C2 E2 | D E F D | C4 |]', 'E D C D | E2 G2 | F E D E | C4 |]'];
  const tunes = (learned: number, level = () => 3) => ups.map((abc, i) => ({ chart: named(`t${i}`, abc), learned: i < learned, level: level() }));
  const drawn = (from: ReturnType<typeof tunes>, who: Parameters<typeof nextTransposeRound>[1], step = firstOnly) => new Set(Array.from({ length: 40 }, (_, i) => nextTransposeRound(from, who, step, `s${i}`)!.piece));

  it('ft_1_72.AC5 the same tunes, step and seed bring the same round', () => {
    const one = () => nextTransposeRound(tunes(4), { level: 3, inHand: null }, firstOnly, 's');
    expect(one()).toEqual(one());
  });

  it('ft_1_72.AC5 brings learned tunes while enough of them serve the step, never the piece in hand', () => {
    expect(TRANSPOSE_RULES.tunes).toBe(3);
    expect(drawn(tunes(3), { level: 3, inHand: null })).toEqual(new Set(['t0', 't1', 't2']));
    expect(drawn(tunes(4), { level: 3, inHand: 't1' })).toEqual(new Set(['t0', 't2', 't3']));
  });

  it('ft_1_72.AC5 with too few learned, tunes of the level come in, and harder ones only when those do not do', () => {
    expect(drawn(tunes(1), { level: 3, inHand: null }).size).toBeGreaterThan(1);
    const [a, b, c, d] = tunes(0);
    const mixed = [a!, b!, c!, { ...d!, level: 9 }];
    expect(drawn(mixed, { level: 3, inHand: null })).toEqual(new Set(['t0', 't1', 't2']));
    expect(drawn(mixed, { level: 1, inHand: null }).size).toBeGreaterThan(1);
  });

  it('ft_1_72.AC5 never the same bars twice running, unless no others serve the step', () => {
    const last = roundKey({ piece: 't0', bars: WHOLE });
    expect(drawn(tunes(4), { level: 3, inHand: null, last })).not.toContain('t0');
    expect(drawn(tunes(1).slice(0, 1), { level: 3, inHand: null, last })).toEqual(new Set(['t0']));
    expect(nextTransposeRound([], { level: 3, inHand: null, last }, firstOnly, 's')).toBeNull();
  });
});

describe('which tunes are learned (ft_1_72 rule 4)', () => {
  it('ft_1_72.AC5 a piece whose steps are all done is learned, also with no day kept; one begun or never opened is not', () => {
    const plan = learnPlan(fiveKeys, learnStepBars(START_PROGRESS, DEFAULT_LEARN_SETTINGS), learnHands(START_PROGRESS, DEFAULT_LEARN_SETTINGS));
    const learned = (record?: LearnProgress) => transposeTunes([{ chart: fiveKeys, level: 2 }], record ? { t: record } : {}, DEFAULT_LEARN_SETTINGS)[0]!.learned;
    expect(learned({ ...START_PROGRESS, step: plan.length })).toBe(true);
    expect(learned({ ...START_PROGRESS, step: 1 })).toBe(false);
    expect(learned()).toBe(false);
  });
});

describe('the steps by name', () => {
  it('ft_1_72.AC6 each step has the name it is saved by, and the screen opens the first nine', () => {
    expect(TRANSPOSE_STEPS.map((s) => s.id)).toEqual([...TRANSPOSE_STEP_IDS]);
    expect(TRANSPOSE_OPEN.map((s) => s.id)).toEqual(['note', 'bar', 'line', 'sign', 'ear', 'start', 'wide', 'far', 'hands']);
  });
});
