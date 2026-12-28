// ft_1_94.AC7, AC8: the pieces in the styles are ours and have their style's own left hand
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { playbackLengthMs, type Chart } from '../../src/core/chart';
import { checkPieceFolder } from './folder';
import { loadLevelsFile } from './levels';

const DIR = join(__dirname, '../../content/pieces');
const { levels } = loadLevelsFile(join(__dirname, '../../content/curriculum/levels.json'));

/** Each piece's style tag and where its left hand strikes, in eighths from the bar's beginning (sixteenths in the two quick ones), one row a bar, coming round. */
const PIECES: Record<string, { tag: string; ticks: number; rows: number[][] }> = {
  'fire-circle': { tag: 'rumba', ticks: 240, rows: [[0, 3, 6]] },
  'dry-well': { tag: 'soleares', ticks: 240, rows: [[0, 4], [0, 4], [0, 2], [0, 4]] },
  'warm-sand': { tag: 'bossa-nova', ticks: 240, rows: [[0, 3, 6], [0, 2, 5]] },
  'two-chairs': { tag: 'tango', ticks: 240, rows: [[0, 3, 4, 6]] },
  'button-dance': { tag: 'klezmer', ticks: 240, rows: [[0, 2, 4, 6]] },
  'barn-floor': { tag: 'labajalg', ticks: 240, rows: [[0, 4]] },
  'paper-lamps': { tag: 'musette', ticks: 240, rows: [[0, 2, 4]] },
  'quick-kettle': { tag: 'choro', ticks: 120, rows: [[0, 2, 3, 4, 6, 7]] },
  'late-ferry': { tag: 'blues', ticks: 240, rows: [[0, 2, 3, 5, 6, 8, 9, 11]] },
  'cracked-teacup': { tag: 'ragtime', ticks: 120, rows: [[0, 2, 4, 6]] },
  'wet-street': { tag: 'noir', ticks: 240, rows: [[0, 4]] },
  'grey-umbrella': { tag: 'chanson', ticks: 240, rows: [[0, 2, 4]] },
};

describe('the pieces in the styles (ft_1_94 rule 10)', () => {
  it.each(Object.entries(PIECES))('ft_1_94.AC7 %s is our own, keeps its chords and has its style in the left hand', (id, { tag, ticks, rows }) => {
    const meta = JSON.parse(readFileSync(join(DIR, id, 'piece.meta.json'), 'utf-8')) as { tags: string[]; chords: string; license: string; status: string };
    expect(meta).toMatchObject({ license: 'CC0-1.0', status: 'approved' });
    expect(meta.tags).toContain(tag);
    const chart = checkPieceFolder(DIR, id, levels).compiled!.chart!;
    expect(meta.chords.split('|')).toHaveLength(chart.bars.length);
    const struck = chart.bars.map((bar) => [...new Set(chart.notes.filter((n) => n.track === 'lh' && n.tick >= bar.startTick && n.tick < bar.endTick).map((n) => (n.tick - bar.startTick) / ticks))].sort((a, b) => a - b));
    // the last bars of a line may rest on a chord, a cadence may turn
    const own = struck.filter((row, i) => row.join() === rows[i % rows.length]!.join()).length;
    expect(own / struck.length, id).toBeGreaterThanOrEqual(0.75);
  });

  it.each(Object.keys(PIECES))('ft_1_94.AC8 %s has a beginner\'s version: the same song, one note a hand at a time, slower and lighter', (id) => {
    const read = (folder: string) => JSON.parse(readFileSync(join(DIR, folder, 'piece.meta.json'), 'utf-8')) as { title: string; level: number; chords: string; status: string; tags: string[] };
    const full = read(id), easy = read(`${id}-beginner`);
    expect(easy).toMatchObject({ title: full.title, chords: full.chords, level: 6, status: 'approved' });
    expect(easy.tags).toEqual(expect.arrayContaining([PIECES[id]!.tag, 'beginner']));
    const [hard, simple] = [id, `${id}-beginner`].map((folder) => checkPieceFolder(DIR, folder, levels).compiled!.chart!) as [Chart, Chart];
    for (const hand of simple.tracks) {
      const starts = simple.notes.filter((n) => n.track === hand.id).map((n) => n.tick);
      expect(new Set(starts).size, hand.id).toBe(starts.length);
    }
    expect(playbackLengthMs(simple)).toBeGreaterThan(playbackLengthMs(hard));
    expect(simple.bars).toHaveLength(hard.bars.length);
    expect(simple.notes.length).toBeLessThan(hard.notes.length);
  });
});
