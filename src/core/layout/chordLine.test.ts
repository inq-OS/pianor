import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { placeChords } from './chordLine';
import { MARKER_RING, markerRingY } from '../learn/markers';
import { laneDots } from './beatLane';
import { markHeight } from './markHeight';
import { layoutStaff } from './staff';
import type { StaffLayout, StaffLayoutOptions } from './staffTypes';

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

  const high = chartFromAbc("c'4 | d'2 e'2 | c4 | c4 | c'4 | c4 |]");
  const low = chartFromAbc('C C D D | E E D2 | C C D D | E D C2 | C4 | C4 |]');
  const ending = chartFromAbc('|: C E G E |1 F A c A :|2 G B d B | c4 |]');
  const sizes = { viewport, barsPerLine: 2, staffSpace: 16, chordRoom: true } as const;
  const inkTop = (layout: StaffLayout, line: number) => Math.min(...layout.notes.filter((n) => n.system === line).flatMap((n) => [n.y - n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]), layout.systems[line]!.topLineY);

  it('ft_1_81.AC19 the row lies over everything the staff has above it: notes, endings, the arrow, the beat lane, a section\'s letter and the rings over mistakes', () => {
    for (const chart of [GRAND, high, ending, low]) for (const staffSpace of [9, 11, 13, 16, 17, 19, 22]) {
      const layout = layoutStaff(chart, { ...sizes, staffSpace });
      const S = layout.staffSpace;
      const lane = laneDots(layout, chart, 'above');
      layout.systems.forEach((line, i) => {
        const { y, foot } = line.chords!;
        expect(y + 0.7 * S).toBeLessThan(foot);
        const dots = lane.filter((d) => d.system === i).map((d) => d.y / S);
        const heads = layout.notes.filter((n) => n.system === i && n.staff === 0);
        const rings = heads.map((n) => markerRingY(line.topLineY, n.y, S, true) / S);
        const base = line.topLineY / S - 1.95;
        const letters = [[], rings].map((by) => markHeight({ base, dots, rings: by, ceiling: foot / S }));
        // a letter hides no dot and no ring
        letters.forEach((at, k) => { for (const other of [...dots, ...(k === 1 ? rings : [])]) expect(Math.abs(at - other)).toBeGreaterThan(1.09); });
        const ink = [
          inkTop(layout, i), ...dots.map((d) => (d - 0.3) * S), ...letters.map((at) => (at - 0.55) * S), ...rings.map((at) => (at - MARKER_RING.radius) * S),
          ...(layout.endings ?? []).filter((e) => e.system === i).map((e) => e.y),
          ...line.staves.filter((s) => s.arrow.direction === 'down').map((s) => s.arrow.tipY),
        ];
        expect(Math.min(...ink)).toBeGreaterThanOrEqual(foot - 0.01);
      });
      expect(layoutStaff(chart, { ...sizes, chordRoom: false }).systems.every((s) => s.chords === undefined)).toBe(true);
    }
  });

  it('ft_1_81.AC19 the names stand nearer to their own line than to the one before', () => {
    for (const chart of [GRAND, high, ending]) {
      const layout = layoutStaff(chart, sizes);
      layout.systems.slice(1).forEach((line, i) => {
        const before = layout.systems[i]!;
        const lowest = Math.max(before.bottomLineY, ...layout.notes.filter((n) => n.system === i).flatMap((n) => [n.y + n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]));
        expect(inkTop(layout, i + 1) - line.chords!.y).toBeLessThan(line.chords!.y - lowest);
      });
    }
  });

  it('ft_1_81.AC19 a staff without the row has no names', () => {
    expect(placeChords(lay({ chordRoom: false }), GRAND, SONG)).toEqual([]);
  });
});
