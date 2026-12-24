import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { placeChords } from './chordLine';
import { layoutStaff } from './staff';
import type { StaffLayoutOptions } from './staffTypes';

const viewport = { width: 1280, height: 600 };
const GRAND = chartFromAbc('V:RH\nc c g g | a a g2 | f f e e | d d c2 |]\nV:LH\nC4 | F,2 C2 | F,2 C2 | G,2 C2 |]');
const SONG = [{ tick: 0, name: 'C' }, { tick: 1920, name: 'F' }, { tick: 2880, name: 'C' }, { tick: 3840, name: 'C' }, { tick: 5760, name: 'G7' }, { tick: 6720, name: 'C' }];
const lay = (options: Partial<StaffLayoutOptions> = {}) => layoutStaff(GRAND, { viewport, barsPerLine: 2, chordRoom: true, ...options });

describe('the chords of a song over its staff (ft_1_81 rule 19)', () => {
  it('ft_1_81.AC19 stand over the note they begin with; one that goes on is named again only where a line begins', () => {
    const layout = lay();
    const placed = placeChords(layout, GRAND, SONG);
    expect(placed.map((c) => [c.system, c.tick, c.name])).toEqual([[0, 0, 'C'], [0, 1920, 'F'], [0, 2880, 'C'], [1, 3840, 'C'], [1, 5760, 'G7'], [1, 6720, 'C']]);
    for (const c of placed) {
      const note = layout.notes.find((n) => GRAND.notes[n.index]!.tick === c.tick)!;
      expect(Math.abs(note.x - note.headRx - c.x)).toBeLessThan(layout.staffSpace * 0.3);
    }
    // the same chord through a line's end
    expect(placeChords(layout, GRAND, [{ tick: 0, name: 'C' }]).map((c) => [c.system, c.tick])).toEqual([[0, 0], [1, 3840]]);
  });

  it('ft_1_81.AC19 none reaches into the next one or past the line', () => {
    const layout = lay();
    const placed = placeChords(layout, GRAND, SONG);
    placed.forEach((c, i) => {
      const next = placed[i + 1];
      expect(c.room).toBeGreaterThan(layout.staffSpace);
      expect(c.x + c.room).toBeLessThan(next?.system === c.system ? next.x : layout.systems[c.system]!.right + 1);
    });
  });

  it('ft_1_81.AC19 the row lies over everything the staff has above it, inside its line, for one staff, two and an ending', () => {
    const high = chartFromAbc("c'4 | d'2 e'2 | c4 | c4 |]");
    const ending = chartFromAbc('|: C E G E |1 F A c A :|2 G B d B | c4 |]');
    for (const chart of [GRAND, high, ending]) {
      const options = { viewport, barsPerLine: 2, staffSpace: 16 };
      const plain = layoutStaff(chart, options), layout = layoutStaff(chart, { ...options, chordRoom: true });
      layout.systems.forEach((line, i) => {
        const S = layout.staffSpace, foot = line.chordLineY! + 0.75 * S;
        const ink = [
          line.topLineY - 1.5 * S,
          ...layout.notes.filter((n) => n.system === i).flatMap((n) => [n.y - n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]),
          ...(layout.endings ?? []).filter((e) => e.system === i).map((e) => e.y),
          ...line.staves.filter((s) => s.arrow.direction === 'down').map((s) => s.arrow.tipY),
        ];
        expect(Math.min(...ink)).toBeGreaterThanOrEqual(foot - 0.01);
        expect(line.chordLineY! - 0.75 * S).toBeGreaterThan(i === 0 ? 0 : layout.systems[i - 1]!.bottomLineY);
      });
      expect(plain.systems.every((s) => s.chordLineY === undefined)).toBe(true);
    }
  });

  it('ft_1_81.AC19 a staff without the row has no names', () => {
    expect(placeChords(lay({ chordRoom: false }), GRAND, SONG)).toEqual([]);
  });
});
