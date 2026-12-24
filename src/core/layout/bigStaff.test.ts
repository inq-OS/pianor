// Covers ft_1_61.AC17 (the songs on the big staff: each bubble at its note's height).
import { describe, expect, it } from 'vitest';
import songsJson from '../../../content/young/songs.json';
import { parseSongs, songForHand, songWithPairs } from '../young/songs';
import { stripesOf } from './colourRow';
import { bigStaffLayout, BIG_STAFF, staffNeeds } from './bigStaff';

const songs = parseSongs(songsJson);
const areas = [{ x: 70, y: 100, width: 1760, height: 660 }, { x: 50, y: 90, width: 1180, height: 380 }];

describe('the big staff of the colour row (ft_1_61)', () => {
  it('ft_1_61.AC17, AC21 and AC23 every song fits, for either hand, its lengths shown or not: each in its area, bubbles clear of each other, of the clef and of the edges, Kiur\'s room over the highest', () => {
    for (const area of areas) {
      for (const [clef, song] of songs.flatMap((s) => [['treble', s], ['bass', songForHand(s, 'left')]] as const)) {
        const needs = staffNeeds(song.phrases.flatMap((p) => p.dots), clef);
        const sizes = { plain: new Set<number>(), striped: new Set<number>() };
        for (const phrase of song.phrases) for (const stripes of [undefined, stripesOf(phrase.dots, song.phrases.map((p) => p.dots))]) {
          const { dots, radius, staff } = bigStaffLayout(phrase.dots, 0, needs, area, 'used', clef, stripes);
          sizes[stripes ? 'striped' : 'plain'].add(Math.round(staff.space));
          expect(dots).toHaveLength(phrase.dots.length);
          dots.forEach((d, i) => {
            expect(d.y + radius, song.id).toBeLessThanOrEqual(area.y + area.height);
            expect(d.y - radius - staff.space, song.id).toBeGreaterThanOrEqual(area.y);
            if (i > 0) expect(d.x - dots[i - 1]!.x, song.id).toBeGreaterThan(2 * radius);
            // a stripe ends before the next bubble, inside the area (AC21)
            if (d.end !== undefined) expect(d.end, song.id).toBeLessThan(dots[i + 1] ? dots[i + 1]!.x - radius : area.x + area.width);
          });
          expect(dots[0]!.x - radius).toBeGreaterThan(area.x + (BIG_STAFF.clef - 0.7) * staff.space);
          expect(staff.lines).toHaveLength(5);
          // the treble clef is 7 spaces tall, the bass clef 3.2
          expect(staff.clef.y).toBeGreaterThanOrEqual(area.y);
          expect(staff.clef.y + (clef === 'treble' ? 7 : 3.2) * staff.space).toBeLessThanOrEqual(area.y + area.height);
        }
        // a song with its lengths shown keeps one size of staff from phrase to phrase
        expect(sizes.striped.size, song.id).toBe(1);
      }
    }
  });

  it('ft_1_61.AC17 a note stands on its line or in its space, middle C on its own short line', () => {
    const dots = [{ letter: 'C', midi: 60, beats: 1 }, { letter: 'E', midi: 64, beats: 1 }, { letter: 'F', midi: 65, beats: 1 }, { letter: 'B', midi: 71, beats: 1 }] as const;
    const { dots: at, staff } = bigStaffLayout(dots, 0, staffNeeds(dots, 'treble'), areas[0]!, 'used', 'treble');
    expect(at[1]!.y).toBeCloseTo(staff.lines[0]!);
    expect(at[2]!.y).toBeCloseTo((staff.lines[0]! + staff.lines[1]!) / 2);
    expect(at[3]!.y).toBeCloseTo(staff.lines[2]!);
    expect(at[0]!.y).toBeCloseTo(staff.lines[0]! + staff.space);
    expect(staff.ledgers).toHaveLength(1);
    expect(staff.ledgers[0]!.y).toBeCloseTo(at[0]!.y);
    // the clef's loop is round the G line
    expect(staff.clef.y + 4.5 * staff.space).toBeCloseTo(staff.lines[1]!);
  });

  it('ft_1_61.AC23 the left hand\'s notes stand on the staff of the bass clef: C in the second space from the bottom, its clef from the top line', () => {
    const dots = [{ letter: 'C', midi: 48, beats: 1 }, { letter: 'F', midi: 53, beats: 1 }, { letter: 'G', midi: 43, beats: 1 }] as const;
    const { dots: at, staff } = bigStaffLayout(dots, 0, staffNeeds(dots, 'bass'), areas[0]!, 'used', 'bass');
    expect(at[0]!.y).toBeCloseTo((staff.lines[1]! + staff.lines[2]!) / 2);
    expect(at[1]!.y).toBeCloseTo(staff.lines[3]!);
    expect(at[2]!.y).toBeCloseTo(staff.lines[0]!);
    expect(staff.bands.map((b) => b.letter)).toEqual(['G', 'C', 'F']);
    expect(staff.clef).toMatchObject({ kind: 'bass', y: staff.lines[4] });
  });

  it('ft_1_61.AC17 the lines and spaces of the song\'s notes are tinted, or every one, or none', () => {
    const { dots } = songs.find((s) => s.id === 'hot-cross-buns')!.phrases[0]!;
    const bands = (tint: 'used' | 'all' | false) => bigStaffLayout(dots, 0, staffNeeds(dots, 'treble'), areas[0]!, tint, 'treble').staff.bands;
    expect(bands('used').map((b) => b.letter)).toEqual(['C', 'D', 'E']);
    expect(bands('all')).toHaveLength(11);
    expect(bands(false)).toEqual([]);
  });

  it('ft_1_61.AC24 the two bubbles of a pair stand at their own heights and never cover each other; the under one is on the staff for the lines, the tint and the range too', () => {
    for (const song of songs) for (const hand of ['right', 'left'] as const) {
      const clef = hand === 'left' ? 'bass' : 'treble';
      const paired = songForHand(songWithPairs(song), hand);
      const needs = staffNeeds(paired.phrases.flatMap((p) => p.dots), clef);
      for (const area of areas) for (const { id, dots } of paired.phrases) {
        const { dots: at, radius, staff } = bigStaffLayout(dots, 0, needs, area, 'used', clef);
        dots.forEach((dot, i) => {
          const place = at[i]!;
          expect(place.under !== undefined, id).toBe(dot.under !== undefined);
          if (place.under === undefined) return;
          expect(place.under - place.y, id).toBeGreaterThanOrEqual(2 * place.r! - 1e-9);
          expect(place.r!, id).toBeGreaterThan(radius * 0.75);
          expect(place.under + place.r!).toBeLessThan(area.y + area.height);
          expect(staff.bands.map((b) => b.letter)).toContain(dot.under!.letter);
        });
      }
    }
    const [c] = [[{ letter: 'E', midi: 64, beats: 1, under: { letter: 'C', midi: 60 } }]] as const;
    expect(staffNeeds(c, 'treble')).toEqual({ low: -2, high: 0 });
    expect(bigStaffLayout(c, 0, staffNeeds(c, 'treble'), areas[0]!, 'used', 'treble').staff.ledgers).toHaveLength(1);
  });
});
