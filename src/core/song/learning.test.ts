import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile.ts';
import { learnPlan } from '../learn/plan.ts';
import { hearsFirst } from '../learn/hearFirst.ts';
import { afterRun, DEFAULT_LEARN_SETTINGS, isLearned, learnRewards, START_PROGRESS } from '../learn/progress.ts';
import { prizeFocus } from '../learn/view.ts';
import { prizeColumn } from '../layout/learnPrizes.ts';
import { pieceAfter, songLearning, wholeStands } from './learning.ts';
import { pieceFactsOf, resolveSong } from './resolve.ts';
import { songSchema, type Song } from './schema.ts';
import { songChart } from './songChart.ts';

const piece = (id: string, bars: number) => {
  const abc = `X:1\nT:${id}\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\n${Array.from({ length: bars }, () => 'C D E F |').join(' ')}]\n`;
  const meta = { id, title: id, level: 1, status: 'draft', hands: ['RH'], styles: [], source: 'original', license: 'CC0-1.0', generator: { kind: 'manual' }, phrases: [] };
  return compilePiece({ abc, meta: JSON.stringify(meta) }).chart!;
};
const charts = [piece('p1', 6), piece('p2', 4), piece('p3', 4)];
const chartOf = (id: string) => charts.find((c) => c.id === id);
const song: Song = songSchema.parse({
  schemaVersion: 1, id: 'test-song', title: 'Test Song', status: 'draft', source: 'original', license: 'CC0-1.0', bpm: 80, key: { fifths: 0, mode: 'major' }, meter: { num: 4, den: 4 },
  nodes: [
    { kind: 'piece', id: 'a', piece: 'p1' },
    { kind: 'group', id: 'g', name: 'Verse', nodes: [{ kind: 'piece', id: 'b', piece: 'p2' }, { kind: 'blank', id: 'x', name: 'Later', bars: 8 }] },
    { kind: 'link', id: 'a2', to: 'a' },
    { kind: 'piece', id: 'c', piece: 'p3' },
  ],
});
const rows = (off: string[] = []) => resolveSong(song, (id) => { const c = chartOf(id); return c ? pieceFactsOf(c) : undefined; }, new Set(off)).rows;
const among = (...ids: string[]) => (id: string) => ids.includes(id);

describe('learning a song', () => {
  it('ft_1_36.AC19 a song learned whole is asked again once a part learned after it stands in it', () => {
    const whole = '2000-01-05T10:00:00.000Z';
    expect(wholeStands(whole, ['2000-01-01T10:00:00.000Z', undefined, whole])).toBe(true);
    expect(wholeStands(whole, ['2000-01-01T10:00:00.000Z', '2000-01-06T10:00:00.000Z'])).toBe(false);
    expect(wholeStands(undefined, ['2000-01-06T10:00:00.000Z'])).toBe(true);
  });

  it('ft_1_36.AC19 asks its pieces in song order, a repeated piece once and a blank never, then the whole song', () => {
    const start = songLearning(rows(), among(), false);
    expect(start.pieces.map((p) => p.piece)).toEqual(['p1', 'p2', 'p3']);
    expect(start).toMatchObject({ learned: 0, done: false, next: { kind: 'piece', row: 'a', piece: 'p1' } });
    expect(songLearning(rows(), among('p1'), false).next).toEqual({ kind: 'piece', row: 'b', piece: 'p2' });
    expect(songLearning(rows(), among('p1', 'p3'), false)).toMatchObject({ learned: 2, next: { piece: 'p2' } });
    expect(songLearning(rows(), among('p1', 'p2', 'p3'), false)).toMatchObject({ learned: 3, done: false, next: { kind: 'whole' } });
    expect(songLearning(rows(), among('p1', 'p2', 'p3'), true)).toMatchObject({ done: true, next: null });
  });

  it('ft_1_36.AC19 leaves out a part the player turned off, but learns a piece whose repeat is still on', () => {
    expect(songLearning(rows(['g']), among('p1'), false).next).toEqual({ kind: 'piece', row: 'c', piece: 'p3' });
    expect(songLearning(rows(['a']), among(), false).pieces).toEqual([{ row: 'b', piece: 'p2' }, { row: 'a2', piece: 'p1' }, { row: 'c', piece: 'p3' }]);
  });

  it('ft_1_36.AC19 goes on from a piece to the next one not learned, back to one passed over at the end', () => {
    const at = songLearning(rows(), among(), false);
    expect(pieceAfter(at, 'p1', among('p1'))).toBe('p2');
    expect(pieceAfter(at, 'p1', among('p1', 'p2'))).toBe('p3');
    expect(pieceAfter(at, 'p3', among('p3', 'p2'))).toBe('p1');
    expect(pieceAfter(at, 'p3', among('p1', 'p2', 'p3'))).toBeNull();
  });

  it('ft_1_36.AC19 learns the whole song in three plays, no bar by bar again, and gives its clef alone', () => {
    const { chart } = songChart(song, chartOf)!;
    for (const hands of ['together', 'bar', 'RH'] as const) {
      const plan = learnPlan(chart, 1, hands);
      expect(plan).toEqual([{ kind: 'whole', firstUnit: 0, lastUnit: 19, firstBar: 0, lastBar: 19, runs: 3 }]);
    }
    const plan = learnPlan(chart);
    let progress = START_PROGRESS;
    const column = () => {
      const rewards = learnRewards(plan, progress, chart);
      return prizeColumn(10, 500, rewards, prizeFocus(plan[0]!, plan, rewards)).glyphs.map((g) => `${g.kind}:${g.medal}:${g.lit}`);
    };
    expect(column()).toEqual(['clef:null:true']);
    progress = afterRun(plan, progress, 'flawed', '1998-11-20');
    progress = afterRun(plan, progress, 'perfect', '1998-11-20');
    expect(isLearned(plan, progress)).toBe(false);
    progress = afterRun(plan, progress, 'perfect', '1998-11-21');
    expect(isLearned(plan, progress)).toBe(true);
    expect(column()).toEqual(['clef:silver:true']);
  });

  it('ft_1_36.AC19 does not play the whole song first, as every piece of it was heard and learned', () => {
    const facts = { settings: DEFAULT_LEARN_SETTINGS, progress: START_PROGRESS, heard: [], completions: 0 };
    expect(hearsFirst({ piece: 'p1', ...facts })).toBe(true);
    expect(hearsFirst({ piece: 'song:test-song', ...facts })).toBe(false);
  });
});
