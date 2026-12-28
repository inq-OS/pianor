import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { toAbc, toMeta } from './abc';
import { toChart } from './chart';
import { emptyPiece, fitBars, MAX_BARS, placeNote, trimBars, type EditorPiece } from './model';
import { exportPieceFile, importPieceFile } from './pieceFile';
import { copyBars, cutBars, insertBlankBars, pasteTimes } from './bars';
import { fromChart } from './fromChart';
import { rebar } from './rebar';
import { endingsAt, removeRepeatAt, repeatAround, repeatAt, repeatsOf } from './repeats';

const piece = (bars = 4): EditorPiece => {
  let p = emptyPiece({ title: 'R', hands: 'RH', beats: 4, bars });
  for (let bar = 0; bar < bars; bar++) {
    const edit = placeNote(p, { hand: 'RH', bar, start: 0, step: 'C', octave: 4, length: 'whole' });
    if (edit.ok) p = edit.piece;
  }
  return p;
};

describe('repeats in the editor', () => {
  // Covers core_09.AC20.
  it('writes the repeat signs to ABC, and the compiled chart equals the editor chart', () => {
    const p = repeatAround(piece(), 1, 2);
    const abc = toAbc(p);
    expect(abc).toContain('|: C8 | C8 :|');
    const compiled = compilePiece({ abc, meta: JSON.stringify(toMeta(p, { id: 'own-r', level: 1, author: 'A' })) });
    expect(compiled.chart?.repeats).toEqual([{ startBar: 1, endBar: 2 }]);
    expect(toChart(p, { id: 'own-r' }).repeats).toEqual([{ startBar: 1, endBar: 2 }]);
  });

  // Covers core_09.AC20.
  it('a piece with repeats saves and reopens unchanged', () => {
    const p = repeatAround(piece(), 0, 2);
    const text = exportPieceFile({ id: 'own-r', author: 'A', contentVersion: 1, piece: p, abc: toAbc(p), meta: JSON.stringify(toMeta(p, { id: 'own-r', level: 1, author: 'A' })) });
    const back = importPieceFile(text);
    expect(back.ok && back.file.piece.repeats).toEqual([{ startBar: 0, endBar: 2 }]);
  });

  it('core_09.AC20 the repeat item puts one repeat from the start bar to the end bar, in either order; the same again takes it away', () => {
    const p = repeatAround(piece(), 2, 1);
    expect(p.repeats).toEqual([{ startBar: 1, endBar: 2 }]);
    expect(repeatAround(p, 1, 2).repeats).toBeUndefined();
    // one bar is a repeat of its own; a repeat it overlaps gives way, one beside it stays
    expect(repeatAround(p, 3, 3).repeats).toEqual([{ startBar: 1, endBar: 2 }, { startBar: 3, endBar: 3 }]);
    expect(repeatAround(p, 0, 1).repeats).toEqual([{ startBar: 0, endBar: 1 }]);
    // bars past the piece's end are held to its last bar
    expect(repeatAround(piece(), 2, 9).repeats).toEqual([{ startBar: 2, endBar: 3 }]);
  });

  it('ft_1_02d.AC39 finds the repeat a bar lies in and takes only that one away', () => {
    const p = repeatAround(repeatAround(piece(), 0, 1), 3, 3);
    expect(repeatAt(p, 1)).toEqual({ startBar: 0, endBar: 1 });
    expect(repeatAt(p, 2)).toBeNull();
    expect(removeRepeatAt(p, 1).repeats).toEqual([{ startBar: 3, endBar: 3 }]);
    expect(removeRepeatAt(removeRepeatAt(p, 0), 3).repeats).toBeUndefined();
    // a bar in no repeat leaves the piece as it is
    expect(removeRepeatAt(p, 2)).toBe(p);
  });
});

/** Repeats as text: "0-2" plain, "0-2 [2|3]" with endings, bars of each. */
const shown = (p: EditorPiece) => repeatsOf(p).map((r) => `${r.startBar}-${r.endBar}${r.endings ? ` [${r.endings.first.startBar}-${r.endings.first.endBar}|${r.endings.second.startBar}-${r.endings.second.endBar}]` : ''}`);
const ended = (p: EditorPiece, from: number, to?: number) => {
  const edit = endingsAt(p, from, MAX_BARS, to);
  if (!edit || typeof edit === 'string') throw new Error(`refused: ${edit}`);
  return edit.piece;
};

describe('core_09.AC117 first and second endings in the piece maker', () => {
  const eight = repeatAround(piece(8), 0, 3);

  it('the first ending runs from the bar to the repeat end, the second takes as many bars after it; in an ending both go again', () => {
    expect(shown(ended(eight, 3))).toEqual(['0-3 [3-3|4-4]']);
    const two = ended(eight, 2);
    expect(shown(two)).toEqual(['0-3 [2-3|4-5]']);
    for (const bar of [2, 3, 4, 5]) expect(shown(ended(two, bar))).toEqual(['0-3']);
    // from a bar before them they start earlier
    expect(shown(ended(two, 1))).toEqual(['0-3 [1-3|4-6]']);
  });

  it('picked bars that go on past the repeat say how long each is; bars picked inside the endings take them away', () => {
    const long = ended(eight, 3, 5);
    expect(shown(long)).toEqual(['0-3 [3-3|4-5]']);
    expect(shown(ended(long, 3, 5))).toEqual(['0-3']);
    expect(shown(ended(long, 3, 3))).toEqual(['0-3']);
    expect(shown(ended(long, 5, 5))).toEqual(['0-3']);
    expect(shown(ended(long, 2, 4))).toEqual(['0-3 [2-3|4-4]']);
    // picked bars that stop before the repeat does: from the first of them, as a press there
    expect(shown(ended(eight, 2, 2))).toEqual(['0-3 [2-3|4-5]']);
    // up to the next repeat and into it: the same bars picked again take away what they wrote
    const near = ended(repeatAround(eight, 5, 7), 2, 6);
    expect([shown(near), shown(ended(near, 2, 6))]).toEqual([['0-3 [2-3|4-4]', '5-7'], ['0-3', '5-7']]);
  });

  it('say why none can go, and stop before the next repeat', () => {
    expect(endingsAt(eight, 0, MAX_BARS)).toBe('first');
    expect(endingsAt(repeatAround(eight, 6, 6), 6, MAX_BARS)).toBe('short');
    expect(endingsAt({ ...eight, pickup: 1 }, 2, MAX_BARS)).toBe('pickup');
    expect(endingsAt(eight, 5, MAX_BARS)).toBeNull(); // in no repeat
    expect(shown(ended(repeatAround(eight, 5, 6), 2))).toEqual(['0-3 [2-3|4-4]', '5-6']);
    expect(endingsAt(repeatAround(eight, 4, 6), 2, MAX_BARS)).toBe('room');
    expect(endingsAt(repeatAround(piece(4), 0, 3), 3, 4)).toBe('room'); // the last bar a piece can have
  });

  it('the piece grows for a second ending past its last bar, and keeps its empty bars', () => {
    const grown = fitBars(ended(repeatAround(piece(4), 0, 3), 2));
    expect([grown.bars, shown(grown)]).toEqual([7, ['0-3 [2-3|4-5]']]);
    expect(trimBars(grown).bars).toBe(6);
  });

  it('a repeat drawn over an ending takes its place, and the repeat is taken away from its second ending too', () => {
    const p = ended(eight, 3);
    expect(shown(repeatAround(p, 4, 6))).toEqual(['4-6']);
    expect(shown(removeRepeatAt(p, 4))).toEqual([]);
  });

  it('go with their bars: put in and cut', () => {
    const p = ended(eight, 2), put = (at: number) => {
      const edit = insertBlankBars(p, at, 1);
      return edit.ok ? shown(edit.piece) : edit.reason;
    };
    expect([put(1), put(2), put(3), put(4), put(5), put(6)]).toEqual([['0-4 [3-4|5-6]'], ['0-4 [3-4|5-6]'], ['0-4 [2-4|5-6]'], ['0-3 [2-3|4-6]'], ['0-3 [2-3|4-6]'], ['0-3 [2-3|4-5]']]);
    const cut = (from: number, to = from) => shown(cutBars(p, { from, to }).piece);
    expect([cut(1), cut(2), cut(3), cut(4), cut(4, 5), cut(6)]).toEqual([['0-2 [1-2|3-4]'], ['0-2 [2-2|3-4]'], ['0-2 [2-2|3-4]'], ['0-3 [2-3|4-4]'], ['0-3'], ['0-3 [2-3|4-5]']]);
    // with an ending gone whole, the rest is a plain repeat; with its first bar gone the repeat goes
    expect([cut(2, 3), cut(3, 4), cut(2, 5), cut(0)]).toEqual([['0-1'], ['0-2 [2-2|3-3]'], ['0-1'], []]);
  });

  it('written over with more or fewer bars, the part they are in gets longer or shorter, for every copy', () => {
    const p = ended(eight, 2), over = (from: number, to: number, bars: number, times = 1) => {
      const made = pasteTimes(p, { from, to }, false, null, copyBars(p, { from: 6, to: 5 + bars }), times);
      return made.piece ? shown(made.piece) : made.refused;
    };
    expect([over(2, 2, 2), over(3, 3, 2), over(5, 5, 2), over(4, 5, 1), over(1, 1, 2), over(2, 2, 1)]).toEqual([['0-4 [2-4|5-6]'], ['0-4 [2-4|5-6]'], ['0-3 [2-3|4-6]'], ['0-3 [2-3|4-4]'], ['0-4 [3-4|5-6]'], ['0-3 [2-3|4-5]']]);
    expect(over(5, 5, 1, 2)).toEqual(['0-3 [2-3|4-6]']);
  });

  it('are written, compiled, saved and read back as they are, also with a repeat right after them', () => {
    const p = repeatAround(ended(eight, 3), 5, 7);
    const abc = toAbc(p);
    expect(abc).toContain('|1 C8 :|2 C8 |: C8');
    const meta = JSON.stringify(toMeta(p, { id: 'own-r', level: 1, author: 'A' }));
    const compiled = compilePiece({ abc, meta });
    expect(compiled.chart?.repeats).toEqual(toChart(p, { id: 'own-r' }).repeats);
    expect(toAbc(ended(eight, 3))).toContain(':|2 C8 || C8');
    const back = importPieceFile(exportPieceFile({ id: 'own-r', author: 'A', contentVersion: 1, piece: p, abc, meta }));
    expect(back.ok && shown(back.file.piece)).toEqual(shown(p));
    const read = fromChart(compiled.chart!);
    expect(read.ok && [shown(read.piece), read.warnings]).toEqual([shown(p), []]);
  });

  it('stay on their music in another time, and go where an edge is no bar line any more, the repeats staying', () => {
    expect(shown(rebar(ended(eight, 2), { beats: 2 }).piece)).toEqual(['0-7 [4-7|8-11]']);
    expect(shown(rebar(repeatAround(ended(eight, 3), 5, 6), { beats: 3 }).piece)).toEqual(['0-5', '6-9']);
    const two = rebar(ended(repeatAround(piece(8), 0, 1), 1), { beats: 2 }).piece;
    expect(shown(two)).toEqual(['0-3 [2-3|4-5]']);
    expect(shown(rebar(ended({ ...two, repeats: [{ startBar: 0, endBar: 1 }] }, 1), { beats: 4 }).piece)).toEqual(['0-0']);
  });

  it('stay when a stretch in one time takes another and its last bar is filled up to the line they end on', () => {
    const mixed = { ...eight, meters: [{ bar: 4, beats: 3 as const }], notes: eight.notes.map((n) => (n.bar < 4 ? n : { ...n, length: 'dottedHalf' as const })) };
    expect(shown(rebar(ended({ ...mixed, repeats: [{ startBar: 0, endBar: 3 }] }, 3), { beats: 3 }, 0).piece)).toEqual(['0-5 [4-5|6-6]']);
  });

  it('that do not fit their repeat in a changed file are left out', () => {
    expect(shown({ ...eight, repeats: [{ startBar: 0, endBar: 3, endings: { first: { startBar: 2, endBar: 2 }, second: { startBar: 6, endBar: 6 } } }] })).toEqual(['0-3']);
  });
});
