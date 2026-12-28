import { describe, expect, it } from 'vitest';
import type { PhraseSource } from '../../src/core/autoplay';
import { compilePiece } from '../../src/core/piece/compile';
import { shippedLadders } from '../../tests/helpers/ladders';
import { pieceChart } from './labelledSet';
import { ladderExample } from '../../src/core/concepts';
import { offerTrial, placingStudents, placingTrial, renderOfferTrial, renderPlacingTrial } from './placingTrial';

const ladders = shippedLadders('reading', 'values', 'intervals');
const made = new Map<string, ReturnType<PhraseSource>>();
/** Each level's example of its ladder's sheet (core_22 rule 11), in place of the phrase generator, which takes seconds a level. */
const source: PhraseSource = ({ ladder: id, level }) => {
  const key = `${id}:${level}`;
  let tunes = made.get(key);
  if (!tunes) {
    const { abc, hands } = ladderExample(ladders.find((l) => l.id === id)!, level, ladders);
    const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
    made.set(key, (tunes = [{ id: key, chart: compilePiece({ abc, meta }).chart! }]));
  }
  return tunes;
};

describe('the placing round on simulated students (ft_1_74.AC5)', () => {
  const rows = placingTrial(source, ladders, placingStudents(ladders), { runs: 8, rounds: 1, seed: 1 });
  const row = (student: string) => rows.find((r) => r.student === student)!;

  it('ft_1_74.AC5 who reads nothing is done in a few tunes and starts at or near nothing; more reading is given more', () => {
    expect(row('reads nothing').tunes).toBeLessThan(6);
    expect(row('reads nothing').given).toBeLessThan(2);
    const order = ['reads nothing', 'first months', 'a first book', 'reads everything'].map((s) => row(s).given);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(row('reads everything').given).toBeGreaterThan(45);
  });
  it('ft_1_74.AC5 the round keeps to its minutes and seldom gives a level more than one too high', () => {
    for (const r of rows) expect(r.minutes, r.student).toBeLessThan(6);
    const places = rows.reduce((sum, r) => sum + r.places, 0), far = rows.reduce((sum, r) => sum + r.farOver, 0);
    expect(far / places).toBeLessThan(0.05);
  });
  it('ft_1_74.AC5 the page names each student, their levels and the share given too high', () => {
    const page = renderPlacingTrial(rows);
    for (const { student } of rows) expect(page).toContain(`${student}: given`);
    expect(page).toMatch(/Of \d+ levels given \d+ were above what the student reads, \d+ by more than one\./);
  });
});

describe('whom Kiur offers the round (ft_1_74.AC6)', () => {
  it('ft_1_74.AC6 a reader is offered it within days of the first pieces, a student who guesses seldom', () => {
    const pieces = ['twinkle-twinkle', 'beyer-op101-01', 'beyer-op101-03', 'au-clair-de-la-lune', 'evening-bell', 'winter-lamp', 'evening-chords', 'bach-prelude-in-c-bwv846'].map((id) => pieceChart(id)!);
    const rows = offerTrial(pieces, ladders, placingStudents(ladders).filter((s) => ['reads nothing', 'reads everything'].includes(s.name)), 8, 1);
    const offered = (student: string) => rows.find((r) => r.student === student)!.days.filter((d) => d !== null).length;
    expect(offered('reads everything')).toBeGreaterThanOrEqual(7);
    expect(offered('reads nothing')).toBeLessThanOrEqual(2);
    expect(renderOfferTrial(rows)).toMatch(/reads everything: offered to \d of 8, usually on day \d/);
  });
});
