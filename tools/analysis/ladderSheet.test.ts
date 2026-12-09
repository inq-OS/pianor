// Covers core_22.AC11.
import { describe, expect, it } from 'vitest';
import { parseLadder } from '../../src/core/concepts';
import { ABCJS_SRI, ABCJS_URL } from '../board/board';
import { ladderExample, quarterBars } from './ladderExamples';
import { renderLadderSheet, sheetData } from './ladderSheet';

const ladder = parseLadder({
  schemaVersion: 1, id: 'reading', kind: 'reading', title: 'Reading <notes>', status: 'drafted',
  sources: [{ id: 'book', name: 'A teaching book', what: 'its order' }, { id: 'other', name: 'Another book', what: 'its order' }],
  levels: [
    { level: 1, adds: 'C4 and D4', sources: ['book'], rule: { kind: 'reading', clef: 'treble', notes: ['C4', 'D4'] } },
    { level: 2, adds: 'E4 </script><script>alert(1)</script>', sources: ['book', 'other'], contested: 'the other book has it later', rule: { kind: 'reading', clef: 'treble', notes: ['E4'] } },
    { level: 3, adds: 'B3 on the bass staff', sources: ['other'], rule: { kind: 'reading', clef: 'bass', notes: ['B3'] } },
  ],
});

describe('a ladder sheet (core_22.AC11)', () => {
  it('core_22.AC11 holds every level with what it adds, its sources by name, its contested mark and its example without title or tempo', () => {
    const data = sheetData(ladder);
    expect(data.levels.map((l) => l.level)).toEqual([1, 2, 3]);
    expect(data.levels[1]).toMatchObject({ sources: ['A teaching book', 'Another book'], contested: 'the other book has it later' });
    expect(data.levels[0]!.contested).toBeUndefined();
    for (const l of data.levels) expect(l.abc).not.toMatch(/^[TQ]:/m);
    expect(data.levels[2]!.abc).toContain('clef=bass');
  });

  it('core_22.AC11 the page loads the pinned abcjs with its fingerprint, or a local copy without, and no text of the ladder can end its script', () => {
    const page = renderLadderSheet(ladder);
    expect(page).toContain(`src="${ABCJS_URL}" integrity="${ABCJS_SRI}"`);
    expect(page).toContain('<title>Ladder sheet: Reading &lt;notes&gt;</title>');
    expect(page.match(/<\/script>/g)).toHaveLength(3);
    expect(renderLadderSheet(ladder, 'file:///abcjs.js')).toContain('<script src="file:///abcjs.js"></script>');
    expect(renderLadderSheet(ladder, 'x"><b>')).toContain('<script src="x&quot;&gt;&lt;b&gt;"></script>');
    const tricky = renderLadderSheet({ ...ladder, title: 'A __DATA__ and __ABCJS__ ladder' });
    expect(tricky).toContain('<title>Ladder sheet: A __DATA__ and __ABCJS__ ladder</title>');
    expect(tricky.match(/<script src=/g)).toHaveLength(1);
    expect(tricky).toContain('"title":"A __DATA__ and __ABCJS__ ladder"');
  });
});

describe('the examples of a ladder (core_22.AC11)', () => {
  it('core_22.AC11 writes a sign only where a note differs from what its bar said of that letter and octave', () => {
    expect(quarterBars(['F#4', 'F4', 'F4', 'F#4', 'F#4', 'F5', 'Bb3', 'C4'])).toBe('^F =F F ^F | ^F f _B, C |');
  });

  it('core_22.AC11 puts the new notes between known white keys of the same staff, and refuses a level the ladder lacks', () => {
    expect(ladderExample(ladder, 2).abc).toContain('E D E C | E D E C |');
    expect(ladderExample(ladder, 1).abc).toContain('C D C D | C D C D |');
    expect(() => ladderExample(ladder, 9)).toThrow(/no level 9/);
  });
});
