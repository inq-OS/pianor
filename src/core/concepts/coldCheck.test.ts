import { describe, expect, it } from 'vitest';
import { shippedLadders } from '../../../tests/helpers/ladders';
import type { ItemAnswer, PracticeRecord } from '../trainer/noteBook';
import { keepAnswers } from '../trainer/practiceRecord';
import { coldRows } from './coldCheck';

const trunk = shippedLadders('reading-c4')[0]!;
const at = (day: number) => new Date(Date.UTC(1999, 0, day, 12)).toISOString();
const dayOf = (iso: string) => iso.slice(0, 10);
const right = (item: string, latencyMs?: number): ItemAnswer => ({ item, firstTry: true, ...(latencyMs === undefined ? {} : { latencyMs }) });
const wrong = (item: string): ItemAnswer => ({ item, firstTry: false });

/** E4 (level 2) met on `days` days: its first answer of the day as `first` says, then ten right ones. */
const metOn = (days: number, first: (day: number) => ItemAnswer): PracticeRecord => {
  let record: PracticeRecord = { items: {}, drill: [] };
  for (let day = 1; day <= days; day++) record = keepAnswers(record, [first(day), ...Array.from({ length: 10 }, () => right('note:64'))], at(day), dayOf);
  return record;
};

describe('the levels against the first answers of a day (core_22.AC22)', () => {
  it('core_22.AC22 a held level missed cold slips, however well it goes later the same day', () => {
    const slips = coldRows(trunk, metOn(10, (day) => (day % 2 === 0 ? wrong('note:64') : right('note:64'))), 2, '1999-01-01');
    expect(slips.find((r) => r.level === 2)).toEqual({ level: 2, held: true, asked: 10, right: 5, ms: null, verdict: 'slips' });
    const holds = coldRows(trunk, metOn(10, () => right('note:64')), 2, '1999-01-01');
    expect(holds.find((r) => r.level === 2)).toMatchObject({ right: 10, verdict: 'holds' });
  });

  it('core_22.AC22 few cold answers say nothing, days before the ones read do not count, and a level above the student is marked so', () => {
    const rows = coldRows(trunk, metOn(10, () => wrong('note:64')), 1, '1999-01-06');
    expect(rows.find((r) => r.level === 2)).toEqual({ level: 2, held: false, asked: 5, right: 0, ms: null, verdict: 'few' });
  });

  it('core_22.AC22 the time is the usual one of the first keys found in pieces that day', () => {
    let record = metOn(9, () => right('note:64'));
    for (let day = 1; day <= 9; day++) record = keepAnswers(record, [right('reach:64', 700 + day), right('reach:64', 100)], at(day), dayOf);
    expect(coldRows(trunk, record, 2, '1999-01-01').find((r) => r.level === 2)!.ms).toBe(705);
  });

  it('core_22.AC25 a hands level passed over for want of answers is not one the student holds, so its slips say nothing of the rule', () => {
    let record: PracticeRecord = { items: {}, drill: [] };
    for (let day = 1; day <= 9; day++) record = keepAnswers(record, [wrong('hands:by-turns'), ...Array.from({ length: 10 }, () => right('hands:parallel'))], at(day), dayOf);
    const rows = coldRows(shippedLadders('hands')[0]!, record, 4, '1999-01-01');
    expect(rows.filter((r) => r.asked > 0).map((r) => [r.level, r.held])).toEqual([[3, false], [4, true]]);
  });
});
