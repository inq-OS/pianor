import { describe, expect, it } from 'vitest';
import chordsJson from '../../../content/trainer/chords.json';
import { chartSchema, chordSymbols, noteName, sliceChart, spellingToMidi, type Chart } from '../chart';
import { WaitMode, type JudgeEvent, type NoteEvent } from '../judge';
import { CHORD_KINDS, checkStory, chordNotes, linesKept, linesOf, opens, parseStory, puzzleChart, reaches, tuneRun, unwritten, type Puzzle, type TuneRun } from './index.ts';

const HINTS = { noteNames: false, fingers: false };
const read = (play: string, more = '') => parseStory([['a.story', `[part a]
[puzzle door]
at = plaza 0 0 40 40
play = ${play}
clue.et = V
clue.en = C
${more}`]]);
const puzzleOf = (play: string, more = ''): Puzzle => read(play, more).story.parts[0]!.things[0] as Puzzle;
const mistakes = (play: string, more = '') => read(play, more).issues.map((i) => i.message);
const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'midi' });
const names = (chart: Chart) => chart.notes.map((n) => noteName(n.spelling));
/** `keys` played one after the other over `chart`. */
const played = (chart: Chart, keys: readonly number[]): JudgeEvent[] => {
  const mode = new WaitMode(chart, { hints: HINTS });
  return keys.flatMap((midi, i) => mode.handle(on(midi, i * 400)));
};

describe('the rope: long reaches (ft_1_84 rule 12)', () => {
  const rope = puzzleOf('notes C4 D4 C4 A4 | G4 E4 C4+C5:2', 'tool = rope 2');
  const at = (step: number) => puzzleChart(rope, step, () => undefined)!;

  it('ft_1_84.AC16 two notes are written to be played at once, no wider than an octave and no key twice', () => {
    expect(names(at(0))).toEqual(['C4', 'D4', 'C4', 'A4', 'G4', 'E4', 'C4', 'C5']);
    expect(chartSchema.safeParse(at(3)).success).toBe(true);
    expect(mistakes('notes C5+C4:4')).toEqual([]);
    for (const wide of ['C4+D5:4', 'C4+C#5:4']) expect(mistakes(`notes ${wide}`), wide).toEqual([expect.stringContaining('wider than an octave')]);
    for (const wrong of ['C4+C4:4', 'C4+:4', '+C4:4', 'C4+H4:4']) expect(mistakes(`notes ${wrong}`), wrong).toEqual([expect.stringContaining('is no note')]);
  });

  it('ft_1_84.AC16 it ties two notes farther apart than the five keys under a hand, in turn or together', () => {
    expect(reaches(at(0))).toEqual([[2, 3], [6, 7]]);
    // a fifth lies under the hand; from a chord the hand moves by its nearest key
    expect(reaches(puzzleChart(puzzleOf('notes C4 G4 C4+G4 C5'), 0, () => undefined)!)).toEqual([]);
  });

  it('ft_1_84.AC16 a small rope gives the fingers of the first bar, a grown one all; no other puzzle has any', () => {
    const fingered = (chart: Chart) => chart.notes.filter((n) => n.finger !== undefined).map((n) => n.bar);
    expect(fingered(at(1))).toEqual([0, 0, 0, 0]);
    expect(fingered(at(2))).toHaveLength(8);
    expect(at(2).notes.slice(6).map((n) => n.finger)).toEqual([1, 5]);
    expect(fingered(puzzleChart(puzzleOf('notes C4 A4 C4:2'), 3, () => undefined)!)).toEqual([]);
  });

  it('ft_1_84.AC2 a rope with nothing to reach for is a mistake', () => {
    expect(mistakes('notes C4 D4 E4 G4', 'tool = rope 1')).toEqual([expect.stringContaining('the rope helps with a long reach')]);
    expect(mistakes('rhythm 1 1 2', 'tool = rope 1')).toEqual(['the rope helps with notes, not with a rhythm']);
  });

  it('ft_1_84.AC16 the notes of a reach are taken in any order and open the puzzle', () => {
    const keys = [60, 62, 60, 69, 67, 64, 72, 60];
    expect(opens(rope.play, at(0), played(at(0), keys))).toBe(true);
    expect(opens(rope.play, at(0), played(at(0), keys.slice(0, 7)))).toBe(false);
  });
});

describe('the signal flags: chords by name (ft_1_84 rule 13)', () => {
  const flags = puzzleOf('chords C:2 F:2 | G7:2 Am:2', 'tool = flags 2'), chart = puzzleChart(flags, 0, () => undefined)!;

  it('ft_1_84.AC17 every kind of chord has the notes the chord trainer gives it', () => {
    for (const kind of ['', ...CHORD_KINDS]) {
      const { intervals } = chordsJson.qualities.find((q) => q.suffix === kind)!;
      expect(chordNotes(`C${kind}`)?.map((s) => spellingToMidi(s) - 60) ?? 'none', kind).toEqual(intervals);
    }
    expect(['Bb', 'F#m', 'B7', 'Edim'].map((name) => chordNotes(name)!.map(noteName).join(' '))).toEqual(['Bb4 D5 F5', 'F#4 A4 C#5', 'B4 D#5 F#5 A5', 'E4 G4 Bb4']);
    // two flats on one note are no beginner's reading
    for (const none of ['Cb', 'Cbm', 'Ebdim7', 'Cbdim', 'H', 'C/E', 'N.C.', 'c']) expect(none === 'Cb' ? chordNotes(none)!.length : chordNotes(none), none).toBe(none === 'Cb' ? 3 : null);
  });

  it('ft_1_84.AC17 a chord stands on the staff as its name over its root', () => {
    expect(chartSchema.safeParse(chart).success).toBe(true);
    expect(chordSymbols(chart)).toEqual([{ tick: 0, name: 'C' }, { tick: 960, name: 'F' }, { tick: 1920, name: 'G7' }, { tick: 2880, name: 'Am' }]);
    const plain = puzzleOf('chords C:2 F:2 | G7:2 Am:2'), shown = new Set(unwritten(plain, chart, 3, []));
    expect(names({ ...chart, notes: chart.notes.filter((_, i) => !shown.has(i)) })).toEqual(['C4', 'F4', 'G4', 'A4']);
    expect(mistakes('chords C:2 Xy:2')).toEqual([expect.stringContaining('"Xy:2" is no chord')]);
    expect(mistakes('chords C:2 F:2', 'tool = lamp 1')).toEqual(['the lamp helps with a rhythm or notes, not with chords']);
  });

  it('ft_1_84.AC17 small flags write out the first bar, grown ones all', () => {
    const bars = (step: number) => [...new Set(unwritten(flags, chart, step, []).map((i) => chart.notes[i]!.bar))];
    expect([0, 1, 2, 3].map(bars)).toEqual([[1], [1], [], []]);
  });

  it('ft_1_84.AC17 a note played shows at once, and a chord missed twice is written out, so nobody is stuck', () => {
    const plain = puzzleOf('chords C:2 F:2'), two = puzzleChart(plain, 0, () => undefined)!, left = (...keys: number[]) => unwritten(plain, two, 0, played(two, keys));
    expect(left()).toEqual([1, 2, 4, 5]);
    expect(left(60, 67)).toEqual([1, 4, 5]);
    expect(left(60, 65)).toEqual([1, 2, 4, 5]);
    expect(left(60, 65, 66)).toEqual([4, 5]);
    expect(opens(plain.play, two, played(two, [60, 64, 67, 65, 72, 69]))).toBe(true);
    expect(opens(plain.play, two, played(two, [60, 65, 66, 64, 67, 65, 72, 69]))).toBe(false);
  });

  it('ft_1_84.AC17 a try with a chord written out never opens, however long the puzzle', () => {
    const long = puzzleOf(`chords ${Array.from({ length: 20 }, () => 'C:2 F:2').join(' | ')}`), all = puzzleChart(long, 0, () => undefined)!, keys = all.notes.map((n) => n.midi);
    expect(opens(long.play, all, played(all, [61, ...keys.slice(0, 3), 61, ...keys.slice(3)]))).toBe(true);
    expect(opens(long.play, all, played(all, [61, 63, ...keys]))).toBe(false);
  });
});

/** Sixteen quarter notes a line in two or more lines: C D E F and round again. */
const pieceOf = (bars: number, phrases: Chart['phrases']): Chart => {
  const { story } = read(`notes ${Array.from({ length: bars }, () => 'C4 D4 E4 F4').join(' | ')}`);
  return { ...puzzleChart(story.parts[0]!.things[0] as Puzzle, 0, () => undefined)!, id: 'short-tune', phrases };
};
const TUNE = pieceOf(12, [{ name: 'a', startBar: 0, endBar: 3 }, { name: 'b', startBar: 4, endBar: 7 }, { name: 'c', startBar: 8, endBar: 11 }]);

/** The next try from the bookmark: every line right but those of `bad`, which have two wrong keys; how it ended and where the next one begins. */
function attempt(run: TuneRun, chart: Chart, bad: readonly number[]): [string, number] {
  for (run.begin(); ;) {
    const part = sliceChart(chart, run.line.from, run.line.to);
    const turn = run.ended(played(part, [...(bad.includes(run.at) ? [61, 63] : []), ...part.notes.map((n) => n.midi)]));
    if (turn !== 'on') return [turn, run.bookmark];
  }
}

describe('the tune book: a whole piece (ft_1_84 rule 14)', () => {
  const book = puzzleOf('piece short-tune', 'tool = tune-book 2');

  it('ft_1_84.AC18 a piece is named by its id and must be an approved one of a sitting\'s length', () => {
    expect(book.play).toEqual({ kind: 'piece', piece: 'short-tune' });
    expect(mistakes('piece Short Tune')).toEqual([expect.stringContaining('is no piece')]);
    expect(mistakes('piece short-tune', 'meter = 3/4')).toEqual(['a piece has a meter of its own']);
    expect(mistakes('piece short-tune', 'tool = shell 1')).toEqual(['the shell helps with notes, not with a piece']);
    const wait = '[wait fog]\nat = plaza 60 0 9 9\nafter = door\nclue.et = U\nclue.en = F', scenes = new Set(['plaza']);
    const told = (bars?: number) => checkStory(read('piece short-tune', wait).story, { all: scenes, open: scenes, pieces: new Map(bars === undefined ? [] : [['short-tune', bars]]) }).errors.map((e) => e.message);
    expect(told(32)).toEqual([]);
    expect(told(33)).toEqual([expect.stringContaining('33 bars as played')]);
    expect(told()).toEqual([expect.stringContaining('no such approved piece')]);
    expect(puzzleChart(book, 0, () => undefined)).toBeNull();
  });

  it('ft_1_84.AC18 its lines are its phrases in fours, a pick-up with the first; the staff has the line played and the next', () => {
    const lines = (...ends: number[]) => linesOf(pieceOf(ends.at(-1)! + 1, ends.map((endBar, i) => ({ name: `${i}`, startBar: i === 0 ? 0 : ends[i - 1]! + 1, endBar })))).map(({ from, to }) => [from, to]);
    expect(lines(3, 7, 11)).toEqual([[0, 3], [4, 7], [8, 11]]);
    expect(lines(8, 16)).toEqual([[0, 4], [5, 8], [9, 12], [13, 16]]);
    expect(lines(1, 3)).toEqual([[0, 1], [2, 3]]);
    // phrases that do not go through the piece
    expect(linesOf(pieceOf(6, [{ name: 'a', startBar: 0, endBar: 3 }])).map(({ from, to }) => [from, to])).toEqual([[0, 2], [3, 5]]);
    const run = tuneRun(book, TUNE, 0), pages = [0, 1, 2].map((at) => { run.at = at; return [run.page.from, run.page.to]; });
    expect(pages).toEqual([[0, 7], [4, 11], [4, 11]]);
  });

  it('ft_1_84.AC18 no line ends within a held note or has nothing to play', () => {
    const tied = (...bars: number[]) => { const chart = pieceOf(12, TUNE.phrases); return { ...chart, notes: chart.notes.map((n, i) => (n.midi === 65 && bars.includes(n.bar) && chart.notes[i + 1] ? { ...n, tieNext: true as const } : n)) }; };
    const ends = (chart: Chart) => linesOf(chart).map(({ to }) => to);
    expect(ends(tied(3))).toEqual([4, 7, 11]);
    expect(ends(tied(3, 4))).toEqual([2, 7, 11]);
    expect(ends(tied(2, 3, 4))).toEqual([7, 11]);
    expect(ends({ ...TUNE, notes: TUNE.notes.filter(({ bar }) => bar < 4 || bar > 7) })).toEqual([2, 7, 11]);
  });

  it('ft_1_84.AC18 played through with few wrong keys it opens, with a book or without', () => {
    for (const step of [0, 3]) expect(attempt(tuneRun(book, TUNE, step), TUNE, [])).toEqual(['done', step === 0 ? 1 : 2]);
    expect(attempt(tuneRun(puzzleOf('piece short-tune'), TUNE, 3), TUNE, [])).toEqual(['done', 0]);
  });

  it('ft_1_84.AC18 a line with too many wrong keys ends the try; a small book goes back to the second line at most, a grown one to the line itself, none to the start', () => {
    const none = tuneRun(puzzleOf('piece short-tune'), TUNE, 0), small = tuneRun(book, TUNE, 1), grown = tuneRun(book, TUNE, 2);
    expect([linesKept(book, 1, 3), linesKept(book, 2, 3)]).toEqual([1, 3]);
    expect([none, small, grown].map((run) => attempt(run, TUNE, [2]))).toEqual([['lost', 0], ['lost', 1], ['lost', 2]]);
    // the next tries begin there and go through to the end
    expect([none, small, grown].map((run) => attempt(run, TUNE, [])[0])).toEqual(['done', 'done', 'done']);
  });

  it('ft_1_84.AC18 the bookmark never goes back, whatever a later try does', () => {
    const run = tuneRun(book, TUNE, 3);
    expect([attempt(run, TUNE, [1]), attempt(run, TUNE, [1]), attempt(run, TUNE, [2]), attempt(run, TUNE, [2])]).toEqual([['lost', 1], ['lost', 1], ['lost', 2], ['lost', 2]]);
  });
});
