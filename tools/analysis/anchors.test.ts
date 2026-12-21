// Covers core_08.AC19.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../tests/helpers/charts';
import { PPQ } from '../../src/core/chart/time';
import { anchorReport, anchorsFileSchema, checkAnchors, fileProblems, standing, stepBand, type AnchorsFile } from './anchors';

const URL = 'https://example.org/syllabus.pdf';
const file = (anchors: unknown[]): AnchorsFile =>
  anchorsFileSchema.parse({
    schemaVersion: 1,
    scales: { d138: { name: 'steps', step: 2 }, RCM: { name: 'levels', step: 7 }, Henle: { name: 'levels', step: 11 } },
    ratchet: 0,
    anchors,
  });
const own = { grader: 'd138', grade: 'step 1', points: [1, 2], why: 'three notes' };
const rcm = (points: [number, number]) => ({ grader: 'RCM', grade: 'Level 3', points, url: URL, page: 31, why: 'a list' });
const henle = (points: [number, number]) => ({ grader: 'Henle', grade: '2', points, url: URL, why: 'its page' });
const entry = (id: string, band: [number, number], sources: object[]) => ({ id, title: id, piece: `p/${id}`, band: { min: band[0], max: band[1] }, kind: 'k', sources });

describe('anchor pieces (core_08.AC19)', () => {
  it('core_08.AC19 counts a Beginner anchor by the steps of d138, and one above only when two graders agree', () => {
    const f = file([
      entry('a', [1, 4], [own]),
      entry('b', [1, 4], [rcm([1, 4])]),
      entry('c', [27, 33], [rcm([27, 33])]),
      entry('d', [21, 33], [rcm([27, 33]), henle([16, 26])]),
      entry('e', [21, 60], [rcm([27, 33]), henle([50, 60])]),
    ]);
    expect(f.anchors.map((a) => standing(a, f).counted)).toEqual([true, false, false, true, false]);
    expect(standing(f.anchors[2]!, f).why).toContain('a second is needed');
    expect(standing(f.anchors[4]!, f).why).toContain('disagree');
  });

  it('core_08.AC19 an entry marked outlier is a candidate whatever its graders say, with the reason printed', () => {
    const f = file([{ ...entry('a', [1, 4], [own]), outlier: 'hands: a held note costs too much' }, entry('b', [1, 4], [own])]);
    expect(f.anchors.map((a) => standing(a, f).counted)).toEqual([false, true]);
    expect(standing(f.anchors[0]!, f).why).toBe('outlier: hands: a held note costs too much');
  });

  it('core_08.AC19 finds faults in the file: an unknown grader, a source with no address, a source outside its band, an id twice', () => {
    const f = file([entry('a', [1, 4], [own, { ...rcm([1, 4]), url: undefined, grader: 'RCM' }]), entry('a', [27, 33], [{ ...rcm([40, 46]) }, { ...henle([27, 33]), grader: 'Nobody' }])]);
    const problems = fileProblems(f).join('\n');
    expect(problems).toContain('a: RCM has no address');
    expect(problems).toContain('a: named twice');
    expect(problems).toContain('lies outside the band');
    expect(problems).toContain('no scale for grader Nobody');
    expect(fileProblems(file([entry('ok', [1, 4], [own])]))).toEqual([]);
  });

  it('core_08.AC19 holds a Beginner band to its step of d138 and one step either side', () => {
    const problems = (band: [number, number], sources: object[]) => fileProblems(file([entry('x', band, sources)])).join('\n');
    expect(stepBand(1)).toEqual({ min: 1, max: 4 });
    expect(stepBand(6)).toEqual({ min: 9, max: 14 });
    expect(problems([1, 10], [own])).toContain('the band of step 1 is 1 to 4');
    expect(problems([1, 4], [rcm([1, 4])])).toContain('needs a step of d138');
    expect(problems([1, 4], [{ ...own, grade: 'easy' }])).toContain('is not');
  });

  it('core_08.AC19 scores each entry against its band, says which dimension adds most, and lists a score it cannot read', () => {
    const f = file([entry('easy', [1, 4], [own]), entry('hard', [1, 4], [own]), entry('gone', [1, 4], [own])]);
    const easy = chartWith([60, 62, 64, 62].map((midi, i) => ({ tick: i * PPQ, dur: PPQ, midi })));
    const hard = chartWith([60, 73, 62, 75, 64, 78, 61, 80].map((midi, i) => ({ tick: (i * PPQ) / 4, dur: PPQ / 4, midi })), { tempoMap: [{ tick: 0, bpm: 200 }] });
    const results = checkAnchors(f, '/repo', (path) => (path.endsWith('easy') ? { ok: true, chart: easy } : path.endsWith('hard') ? { ok: true, chart: hard } : { ok: false, reason: 'no such file' }));
    expect(results.map((r) => [r.id, r.inside])).toEqual([['easy', true], ['hard', false], ['gone', false]]);
    expect(results[1]!.top).not.toBeNull();
    expect(results[2]).toMatchObject({ points: null, reason: 'no such file' });
    const text = anchorReport(results, 0).join('\n');
    expect(text).toContain('1 of 3 inside');
    expect(text).toMatch(/OUT hard/);
    expect(text).toContain('Nothing written.');
  });
});
