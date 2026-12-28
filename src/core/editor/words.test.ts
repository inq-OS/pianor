import { describe, expect, it } from 'vitest';
import { wordKind, isStaffWord } from '../chart/words';
import { sliceChart } from '../chart/section';
import { toAbc } from './abc';
import { copyBars, insertBars } from './bars';
import { toChart } from './chart';
import { fromChart } from './fromChart';
import { editorPieceSchema, emptyPiece, removeNote, type EditorNote, type EditorPiece } from './model';
import { shiftNotes } from './movePick';
import { removeNotes } from './noteEdits';
import { editorStaff } from './staff';
import { toggleWord, WORD_CHOICES, WORD_COLUMNS, wordAt, wordDirections } from './words';

const note = (over: Partial<EditorNote> = {}): EditorNote => ({ hand: 'RH', bar: 0, start: 0, length: 'quarter', step: 'C', octave: 4, alter: 0, ...over });
const piece = (notes: EditorNote[], bars = 3): EditorPiece => ({ ...emptyPiece({ title: 'Words', hands: 'both', beats: 4, bars }), notes });
const toggled = (p: EditorPiece, ref: EditorNote, word: string): EditorPiece => {
  const edit = toggleWord(p, ref, word);
  if (!edit.ok) throw new Error(edit.reason);
  return edit.piece;
};

describe('words along the staff in the piece maker', () => {
  it('core_09.AC119 offers words the game knows, none of them a tempo word, with a place left in the last row', () => {
    expect(WORD_CHOICES.length % WORD_COLUMNS).toBe(WORD_COLUMNS - 1);
    expect(WORD_CHOICES.filter((w) => !isStaffWord(w))).toEqual([]);
    expect(new Set(WORD_CHOICES).size).toBe(WORD_CHOICES.length);
    expect(['Allegro', 'hello', 'dolce\n', '', ' dolce', 'poco'].filter(isStaffWord)).toEqual([]);
    expect(wordKind('Allegro')).toBe('tempo');
  });

  it('core_09.AC119 a chord has one word: another takes its place from any of its notes, and the same again takes it away', () => {
    const c = note(), e = note({ step: 'E' });
    const one = toggled(piece([c, e]), c, 'dolce');
    expect(wordAt(one, e)).toBe('dolce');
    const other = toggled(one, e, 'rit.');
    expect(wordDirections(other).map((d) => [d.track, d.text, d.startTick])).toEqual([['rh', 'rit.', 0]]);
    expect(toAbc(other).match(/"\^/g)).toHaveLength(1);
    const none = toggled(other, c, 'rit.');
    expect(none.notes.some((n) => 'word' in n)).toBe(false);
  });

  it('core_09.AC119 the word stays with the chord when its note is taken away, and goes with the last one', () => {
    const c = note({ word: 'dolce' }), e = note({ step: 'E' });
    const left = removeNote(piece([c, e]), c);
    expect(left.ok && left.piece.notes).toEqual([{ ...e, word: 'dolce' }]);
    const gone = left.ok ? removeNote(left.piece, e) : left;
    expect(gone.ok && gone.piece.notes).toEqual([]);
  });

  it('core_09.AC119 a rit. slows the piece down and a tempo brings it back; a character word changes nothing', () => {
    const p = piece([note({ word: 'dolce' }), note({ bar: 1, word: 'rit.' }), note({ bar: 2, word: 'a tempo' })]);
    const map = toChart(p, { id: 'own-test' }).tempoMap, first = map[0]!.bpm;
    expect(map.filter((t) => t.tick < 1920)).toEqual([{ tick: 0, bpm: first }]);
    expect(map.filter((t) => t.tick >= 1920 && t.tick < 3840).every((t) => t.bpm < first)).toBe(true);
    expect(map.at(-1)).toEqual({ tick: 3840, bpm: first });
  });

  it('core_09.AC119 a copied bar brings its words', () => {
    const p = piece([note({ word: 'dolce' })]);
    const pasted = insertBars(p, 1, copyBars(p, { from: 0, to: 0 }));
    expect(pasted.ok && pasted.piece.notes.map((n) => [n.bar, n.word])).toEqual([[0, 'dolce'], [1, 'dolce']]);
  });

  it('core_09.AC119 a piece saved with a word that is none is refused', () => {
    expect(editorPieceSchema.safeParse(piece([note({ word: 'dolce' })])).success).toBe(true);
    expect(editorPieceSchema.safeParse(piece([note({ word: 'x" C' })])).success).toBe(false);
  });

  it('core_09.AC119 words on a note come in from a chart with the tempo they make; those over a rest, a second one and a tempo word are said', () => {
    const chart = toChart(piece([note({ word: 'rit.' }), note({ bar: 1 })]), { id: 'own-test' });
    const clean = fromChart(chart);
    expect(clean.ok && [clean.warnings, clean.piece.notes[0]!.word]).toEqual([[], 'rit.']);
    const word = (text: string, startTick: number) => ({ track: 'rh', kind: 'words' as const, text, startTick, endTick: startTick });
    const more = fromChart({ ...chart, directions: [word('Allegro', 0), word('poco  rit.', 0), word('dolce', 0), word('dolce', 960)] });
    expect(more.ok && more.piece.notes[0]!.word).toBe('poco rit.');
    expect(more.ok && more.warnings).toEqual(['words along the staff the piece maker cannot write there yet left out: "Allegro" in bar 1, "dolce" in bar 1, "dolce" in bar 1']);
    // a tempo that changes with no word for it
    const faster = fromChart({ ...chart, directions: [], tempoMap: [{ tick: 0, bpm: 80 }, { tick: 1920, bpm: 120 }] });
    expect(faster.ok && faster.warnings).toEqual(['the tempo changes 1 times; the piece keeps the first tempo (80)']);
  });

  it('core_09.AC119 the staff is sized for its words, over and under it, so a full page still fits the screen', () => {
    for (const hands of ['RH', 'both'] as const) for (const viewport of [{ width: 1366, height: 344 }, { width: 1920, height: 864 }]) {
      const notes = Array.from({ length: 12 }, (_, bar) => note({ hand: bar % 2 === 1 && hands === 'both' ? 'LH' : 'RH', bar, word: bar % 2 === 1 ? 'una corda' : 'dolce' }));
      const p: EditorPiece = { ...emptyPiece({ title: 'Words', hands, beats: 4, bars: 12 }), notes };
      const layout = editorStaff(p, toChart(p, { id: 'own-test' }), viewport);
      expect(layout.fits).toBe(true);
      expect(Math.min(...layout.words!.map((w) => w.y))).toBeGreaterThan(layout.staffSpace);
    }
  });

  it('core_09.AC119 the word stays when picked notes of its chord are taken away', () => {
    const c = note({ word: 'rit.' }), e = note({ step: 'E' });
    const left = removeNotes(piece([c, e]), [c]);
    expect(left.ok && left.piece.notes).toEqual([{ ...e, word: 'rit.' }]);
  });

  it('core_09.AC119 a chord moved onto one with no word brings its own, onto one with a word takes that one', () => {
    const c = note({ word: 'rit.' }), e = note({ start: 480, step: 'E' });
    const onto = (there: EditorNote) => { const edit = shiftNotes(piece([c, there]), [c], 480); return edit.ok ? wordDirections(edit.piece).map((d) => [d.startTick, d.text]) : edit.reason; };
    expect(onto(e)).toEqual([[480, 'rit.']]);
    expect(onto({ ...e, word: 'dolce' })).toEqual([[480, 'dolce']]);
  });

  it('core_09.AC119 a tempo out of the range of the piece maker is said, also with a rit.', () => {
    const chart = toChart(piece([note({ bar: 1, word: 'rit.' })]), { id: 'own-test' });
    const slow = fromChart({ ...chart, tempoMap: chart.tempoMap.map((x) => ({ ...x, bpm: (x.bpm * 20) / chart.tempoMap[0]!.bpm })) });
    expect(slow.ok && slow.warnings).toEqual([expect.stringContaining('outside')]);
  });

  it('core_09.AC119 a rit. at the last bar taken gives no false warning, though the whole score slows for longer', () => {
    const long = piece([note({ bar: 1, word: 'rit.' }), note({ bar: 2 })], 3);
    const cut = fromChart(sliceChart(toChart(long, { id: 'own-test' }), 0, 1));
    expect(cut.ok && [cut.warnings, cut.piece.notes[0]!.word]).toEqual([[], 'rit.']);
  });
});
