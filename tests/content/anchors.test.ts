// Covers core_08.AC20.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BEGINNER_TOP, checkAnchors, fileProblems, readAnchorsFile } from '../../tools/analysis/anchors';

/** The anchor pieces of content/anchors (d359): the scale is pinned where outside knowledge puts it. */
const root = join(__dirname, '../..');
const file = readAnchorsFile(join(root, 'content/anchors/anchors.json'));
const results = checkAnchors(file, root);

describe('the anchor pieces (core_08.AC20)', () => {
  it('core_08.AC20 the file holds no fault and every anchor score is read', () => {
    expect(fileProblems(file)).toEqual([]);
    expect(results.filter((r) => r.points === null).map((r) => `${r.id}: ${r.reason}`)).toEqual([]);
  });

  it('core_08.AC20 every anchor in the Beginner grade lands inside its band', () => {
    const outliers = new Set(file.anchors.filter((a) => a.outlier).map((a) => a.id));
    const beginner = results.filter((r) => r.band.max <= BEGINNER_TOP && !outliers.has(r.id));
    expect(beginner.length).toBeGreaterThan(0);
    expect(beginner.every((r) => r.counted)).toBe(true);
    const outside = results.filter((r) => r.counted && r.band.max <= BEGINNER_TOP && !r.inside).map((r) => `${r.id}: ${r.points} points, band ${r.band.min} to ${r.band.max}`);
    expect(outside).toEqual([]);
  });

  it('core_08.AC20 an entry marked outlier lies outside its band, so one that now lands inside becomes an anchor', () => {
    const stale = results.filter((r) => file.anchors.find((a) => a.id === r.id)?.outlier && r.inside).map((r) => `${r.id}: ${r.points} points inside ${r.band.min} to ${r.band.max}`);
    expect(stale, 'drop the `outlier` line of each in content/anchors/anchors.json').toEqual([]);
  });

  it('core_08.AC20 the anchors above the Beginner grade inside their bands never fall below the ratchet, and the ratchet is raised when more land', () => {
    const inside = results.filter((r) => r.counted && r.band.max > BEGINNER_TOP && r.inside).length;
    expect(inside).toBeGreaterThanOrEqual(file.ratchet);
    expect(inside, 'raise the ratchet in content/anchors/anchors.json').toBe(file.ratchet);
  });
});
