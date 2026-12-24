import { describe, expect, it } from 'vitest';
import soloJson from '../../../content/solo/jazz-cells.json';
import { loadCells, type Cell } from '../../core/solo/cells';
import { INTERVALS_LADDER, VALUES_LADDER } from '../profile/ladders';
import { phraseContent } from './phraseContent';

const solo = loadCells(soloJson);
const riffs = (values: number) => phraseContent({ [VALUES_LADDER.id]: values, [INTERVALS_LADDER.id]: 5 }, { num: 4, den: 4 }, solo).content.riffs!;
const lengths = (cells: readonly Cell[]) => new Set(cells.flatMap((c) => c.notes.map((n) => n.len)));

describe('the riffs a saxophone trades with a student (ft_1_81 rule 20)', () => {
  it('ft_1_81.AC20 are in the lengths the student reads, the easy ones until the others are read', () => {
    const [first, eighths, all] = [riffs(1), riffs(8), riffs(12)];
    expect([...lengths(first)].every((len) => len >= 480)).toBe(true);
    expect(first.some((c) => c.role === 'easy')).toBe(true);
    expect(eighths.length).toBeGreaterThan(first.length);
    expect(eighths.flatMap((c) => c.notes).every((n) => n.len !== 720)).toBe(true);
    expect(all.some((c) => c.role === 'easy')).toBe(false);
    expect(all.filter((c) => c.role === 'riff').length).toBeGreaterThan(40);
    // a triplet cannot be written on the line of a trade
    expect([...lengths(riffs(99))].every((len) => len % 240 === 0)).toBe(true);
    expect(all.some((c) => c.role === 'line')).toBe(false);
  });
});
