import { describe, expect, it } from 'vitest';
import type { PracticeRecord } from '../trainer/noteBook';
import { GAP_RULE, LEVEL_RISE, gapFactor, itemDemand, levelItems, passesLevel, riseLevel } from './studentLevel';
import { shippedLadders } from '../../../tests/helpers/ladders';

const reading = shippedLadders('reading-c4')[0]!;
const ear = shippedLadders('ear')[0]!;
const C4 = 60, D4 = 62, E4 = 64, F4 = 65;

/** A record from `[midi or item, day, asked, missed]` rows; a number is a reading note (`note:<midi>`). */
function record(rows: [number | string, string, number, number][]): PracticeRecord {
  const items: Record<string, { days: Record<string, [number, number]>; times: []; lates: [] }> = {};
  for (const [key, day, asked, missed] of rows) {
    const stat = (items[typeof key === 'number' ? `note:${key}` : key] ??= { days: {}, times: [], lates: [] });
    const [a, m] = stat.days[day] ?? [0, 0];
    stat.days[day] = [a + asked, m + missed];
  }
  return { items, drill: [] };
}

/** The same answers also on the day before: the rule holds the bar on two days (LEVEL_RISE.days). */
const steady = (rows: [number | string, string, number, number][]): PracticeRecord => record(steadyRows(rows));
function steadyRows(rows: [number | string, string, number, number][]): [number | string, string, number, number][] {
  const before = (d: string) => new Date(Date.parse(d) - 86400000).toISOString().slice(0, 10);
  return [...rows, ...rows.map(([k, d, a, m]) => [k, before(d), a, m] as [number | string, string, number, number])];
}

describe('the student\'s reading level rises by what was played (core_22.AC14)', () => {
  it('core_22.AC14 forty answers on the keys of level 1 over two days, 95 in 100 right, raise the level from 0 to 1', () => {
    expect(riseLevel(reading, steady([[C4, '1998-10-01', 10, 1], [D4, '1998-10-01', 10, 0]]), 0)).toBe(1);
  });

  it('core_22.AC14 fewer than twenty answers, or more than one in ten wrong, leave the level where it is', () => {
    expect(riseLevel(reading, record([[C4, '1998-10-01', 9, 0], [D4, '1998-10-01', 9, 0]]), 0)).toBe(0);
    expect(riseLevel(reading, record([[C4, '1998-10-01', 10, 2], [D4, '1998-10-01', 10, 1]]), 0)).toBe(0);
    expect(riseLevel(reading, steady([[C4, '1998-10-01', 10, 1], [D4, '1998-10-01', 10, 1]]), 0)).toBe(0); // nine in ten is no longer enough;
  });

  it('core_22.AC14 a level needs answers on its new key: old keys alone do not pass it', () => {
    const old = steady([[C4, '1998-10-01', 20, 0], [D4, '1998-10-01', 20, 0]]);
    expect(passesLevel(reading, old, 2)).toBe(false);
    const withE = steady([[C4, '1998-10-01', 10, 0], [D4, '1998-10-01', 10, 0], [E4, '1998-10-01', 10, 0]]);
    expect(passesLevel(reading, withE, 2)).toBe(true);
  });

  it('core_22.AC14 a lucky handful on the new key raises nothing: its bar is held over twenty answers', () => {
    const known: [number, string, number, number][] = [[C4, '1998-10-01', 20, 0], [D4, '1998-10-01', 20, 0]];
    expect(passesLevel(reading, steady([...known, [E4, '1998-10-01', 9, 0]]), 2)).toBe(false);
    expect(passesLevel(reading, steady([...known, [E4, '1998-10-01', 10, 0]]), 2)).toBe(true);
  });

  it('core_22.AC14 misses on the new key are not hidden by known keys played right: nine in ten of its own answers are right too', () => {
    const known: [number, string, number, number][] = [[C4, '1998-10-01', 60, 0], [D4, '1998-10-01', 60, 0]];
    // three in ten missed on E4 is 2 in 100 over all the answers
    expect(passesLevel(reading, steady([...known, [E4, '1998-10-01', 10, 3]]), 2)).toBe(false);
    expect(passesLevel(reading, steady([...known, [E4, '1998-10-01', 10, 1]]), 2)).toBe(true);
  });

  it('core_22.AC14 the latest answers count: old mistakes do not hold a student back', () => {
    const r = record([[C4, '1998-08-01', 20, 15], [C4, '1998-10-02', 10, 0], [D4, '1998-10-02', 10, 0], [C4, '1998-10-01', 10, 0], [D4, '1998-10-01', 10, 0]]);
    expect(passesLevel(reading, r, 1)).toBe(true);
  });

  it('core_22.AC14 clean play of a tune passes the levels of its notes: other keys on the same days do not dilute the new one', () => {
    // a five-note tune C4 to G4, nine answers a note a day, three days: its notes are levels 1 to 5
    const G4 = 67;
    const days = ['1998-10-01', '1998-10-02', '1998-10-03'];
    const rows = days.flatMap((d) => [C4, D4, E4, F4, G4].map((k) => [k, d, 9, 0] as [number, string, number, number]));
    expect(passesLevel(reading, record(rows), 2)).toBe(true);
    expect(riseLevel(reading, record(rows), 0)).toBeGreaterThanOrEqual(4);
  });

  it('core_22.AC14 a new item missed every time holds its level back, however well the level\'s other new items go', () => {
    // level 1 of the ear ladder adds C4, E4 and G4; two of them right every time are 96 in 100 of the answers
    const clean: [string, string, number, number][] = [['ear:60', '1998-10-01', 25, 0], ['ear:64', '1998-10-01', 25, 0]];
    expect(passesLevel(ear, steady([...clean, ['ear:67', '1998-10-01', 2, 2]]), 1)).toBe(false);
    // half right is enough for the item alone, and one never asked or asked twice holds nothing back
    expect(passesLevel(ear, steady([...clean, ['ear:67', '1998-10-01', 2, 1]]), 1)).toBe(true);
    expect(passesLevel(ear, steady(clean), 1)).toBe(true);
    expect(passesLevel(ear, record([...clean, ...clean.map(([k, , a, m]) => [k, '1998-09-30', a, m] as [string, string, number, number]), ['ear:67', '1998-10-01', 2, 2]]), 1)).toBe(true);
  });

  it('core_22.AC14 a level waits until each of its new keys has answers of its own, however many the others have', () => {
    const sharps = 8; // adds C#4, D#4, F#4 and G#4
    const known: [number, string, number, number][] = [[C4, '1998-10-01', 10, 0], [D4, '1998-10-01', 10, 0]];
    const three: [number, string, number, number][] = [61, 63, 66].map((k) => [k, '1998-10-01', 10, 0]);
    expect(passesLevel(reading, steady([...known, ...three]), sharps)).toBe(false);
    expect(passesLevel(reading, steady([...known, ...three, [68, '1998-10-01', 1, 0]]), sharps)).toBe(false);
    // three answers are enough, whenever they were given
    expect(passesLevel(reading, steady([...known, ...three, [68, '1998-10-01', 1, 0], [68, '1998-09-01', 1, 0]]), sharps)).toBe(true);
  });

  it('core_22.AC14 a new key asked seldom and often missed holds its level back, however well the level\'s other new keys go', () => {
    const sharps = 8; // adds C#4, D#4, F#4 and G#4
    const known: [number, string, number, number][] = [[C4, '1998-10-01', 10, 0], [D4, '1998-10-01', 10, 0]];
    const three: [number, string, number, number][] = [61, 63, 66].map((k) => [k, '1998-10-01', 10, 0]);
    // G#4 on days of its own, two answers a day: how many of the two were missed, the oldest first
    const gSharp = (...missed: number[]) => missed.map((m, i) => [68, `1998-09-${10 + i}`, 2, m] as [number, string, number, number]);
    const passes = (...missed: number[]) => passesLevel(reading, record([...steadyRows([...known, ...three]), ...gSharp(...missed)]), sharps);
    // one or two of six missed: the other sharps' sixty clean answers do not speak for it
    expect(passes(0, 1, 1)).toBe(false);
    expect(passes(1, 0, 0)).toBe(false);
    // read clean it waits for no more answers, one slip in eight is a slip, and first misses are forgotten after ten answers
    expect(passes(0, 0)).toBe(true);
    expect(passes(1, 0, 0, 0)).toBe(true);
    expect(passes(2, 2, 0, 0, 0, 0)).toBe(false);
    expect(passes(2, 2, 0, 0, 0, 0, 0)).toBe(true);
  });

  it('core_22.AC14 an item missed in its first days and read since holds nothing back, however rarely it is asked', () => {
    const clean: [string, string, number, number][] = [['ear:60', '1998-10-01', 25, 0], ['ear:64', '1998-10-01', 25, 0]];
    const rows = (last: number): [string, string, number, number][] => [['ear:67', '1998-09-01', 1, 1], ['ear:67', '1998-09-02', 1, 1], ['ear:67', '1998-09-20', 1, last], ['ear:67', '1998-09-21', 1, last], ['ear:67', '1998-09-22', 1, last]];
    const other = clean.map(([k, , a, m]) => [k, '1998-09-30', a, m] as [string, string, number, number]);
    expect(passesLevel(ear, record([...clean, ...other, ...rows(0)]), 1)).toBe(true);
    expect(passesLevel(ear, record([...clean, ...other, ...rows(1)]), 1)).toBe(false);
  });

  it('core_22.AC14 every fifth level needs its new keys on a second day', () => {
    // level 5 adds C4 and B3 on the bass staff: B3 is the key not met before
    const B3 = 59;
    const others = [...levelItems(reading, 4)].map((i) => Number(i.slice(5))).filter((k) => k !== C4);
    const rows = others.flatMap((k) => ['1998-10-01', '1998-09-30'].map((d) => [k, d, 8, 0] as [number, string, number, number]));
    rows.push([C4, '1998-10-01', 8, 0]); // C4 counts as new here too, on the bass staff
    // the new key only on one of the two days: the bar is held, the key is not met on a second day
    expect(passesLevel(reading, record([...rows, [B3, '1998-10-01', 20, 0]]), 5)).toBe(false);
    const twoDays = record([...rows, [B3, '1998-10-01', 19, 0], [B3, '1998-09-30', 1, 0]]);
    expect(passesLevel(reading, twoDays, 5)).toBe(true);
  });

  it('core_22.AC14 a level is never lowered, and it climbs several levels at once when the record holds them', () => {
    expect(riseLevel(reading, record([]), 7)).toBe(7);
    const climb = steady([[C4, '1998-10-01', 10, 0], [D4, '1998-10-01', 10, 0], [E4, '1998-10-01', 10, 0], [F4, '1998-10-01', 20, 0]]);
    expect(riseLevel(reading, climb, 0)).toBe(3);
  });
});

describe('a reading level also needs its new keys read without long hesitation (core_22.AC21)', () => {
  /** Level 3 (F4) passed by its answers; `times` are the ms of the kept right answers per item. */
  const answered = (times: Readonly<Record<string, readonly number[]>>): PracticeRecord => {
    const plain = steady([[C4, '1998-10-01', 10, 0], [D4, '1998-10-01', 10, 0], [E4, '1998-10-01', 10, 0], [F4, '1998-10-01', 10, 0]]);
    const items = { ...plain.items };
    for (const [item, ms] of Object.entries(times)) items[item] = { days: {}, lates: [], ...items[item], times: ms.map((t) => ['1998-10-01', t] as const) };
    return { ...plain, items };
  };
  const nine = (ms: number) => Array.from({ length: 9 }, (_, i) => ms + i);

  it('core_22.AC21 new keys answered far slower than the keys two levels below hold the level back, as slow for a child as for an adult', () => {
    for (const own of [600, 3000]) {
      const known = { 'note:60': nine(own), 'note:62': nine(own) };
      expect(passesLevel(reading, answered({ ...known, 'note:65': nine(own * 1.4) }), 3), `own ${own}`).toBe(true);
      expect(passesLevel(reading, answered({ ...known, 'note:65': nine(own * 1.7) }), 3), `own ${own}`).toBe(false);
    }
  });

  it('core_22.AC21 the time to the key in pieces is held apart from the trainer\'s answer times, and either one can hold the level back', () => {
    const pieces = { 'reach:60': nine(500), 'reach:62': nine(500) };
    expect(passesLevel(reading, answered({ ...pieces, 'reach:65': nine(1200) }), 3)).toBe(false);
    // a trainer time is never set against a piece's
    expect(passesLevel(reading, answered({ ...pieces, 'note:65': nine(1200) }), 3)).toBe(true);
    expect(passesLevel(reading, answered({ ...pieces, 'reach:65': nine(600), 'note:60': nine(500), 'note:65': nine(1200) }), 3)).toBe(false);
  });

  it('core_22.AC21 with too few times, or no keys two levels below, speed says nothing', () => {
    expect(passesLevel(reading, answered({ 'note:60': nine(500), 'note:65': [9000, 9000] }), 3)).toBe(true);
    expect(passesLevel(reading, answered({ 'note:60': nine(500), 'note:64': nine(9000) }), 2)).toBe(true);
  });

  it('core_22.AC21 the first level of a branch is held against the keys of the branches it grew from', () => {
    const [c5, ...grown] = shippedLadders('reading-c5', 'reading-c4', 'reading-g4');
    const C5 = 72;
    const plain = steady([[C4, '1998-10-01', 10, 0], [D4, '1998-10-01', 10, 0], [E4, '1998-10-01', 10, 0], [C5, '1998-10-01', 10, 0]]);
    const at = (ms: number): PracticeRecord => ({
      ...plain,
      items: Object.fromEntries(Object.entries(plain.items).map(([item, stat]) => [item, { ...stat, times: nine(item === 'note:72' ? ms : 800).map((t) => ['1998-10-01', t] as const) }])),
    });
    expect(passesLevel(c5!, at(1000), 1, grown)).toBe(true);
    expect(passesLevel(c5!, at(1600), 1, grown)).toBe(false);
  });

  it('core_22.AC21 one key the student hesitates on does not hold back a level of several', () => {
    const sharps = 8; // four black keys
    const below = [...levelItems(reading, sharps)];
    const plain = steady(below.map((item) => [item, '1998-10-01', 6, 0]));
    const items = Object.fromEntries(Object.entries(plain.items).map(([item, stat]) => [item, { ...stat, times: nine(item === 'note:61' ? 5000 : 800).map((t) => ['1998-10-01', t] as const) }]));
    expect(passesLevel(reading, { ...plain, items }, sharps)).toBe(true);
  });
});

describe('the student\'s ear level rises by the ear trainer\'s answers (core_22.AC15)', () => {
  it('core_22.AC15 the notes it hears and finds raise the ear level as the reading rule does', () => {
    const notes = steady([['ear:60', '1998-10-01', 7, 0], ['ear:64', '1998-10-01', 7, 0], ['ear:67', '1998-10-01', 7, 1]]);
    expect(riseLevel(ear, notes, 0)).toBe(1);
  });

  it('core_22.AC15 an interval is one item each way, and a level of intervals needs a third of its answers on them', () => {
    const below = [...levelItems(ear, 3)].map((item) => [item, '1998-10-01', 2, 0] as [string, string, number, number]);
    expect(passesLevel(ear, record(below), 4)).toBe(false);
    expect(passesLevel(ear, steady([...below, ['ear:up4', '1998-10-01', 5, 0], ['ear:down4', '1998-10-01', 5, 0]]), 4)).toBe(true);
    expect(itemDemand(ear, 'ear:down4')).toBe(4);
    expect(itemDemand(ear, 'ear:up7')).toBe(6);
  });
});

describe('the student\'s hands level rises by the pieces played (core_22.AC25)', () => {
  const hands = shippedLadders('hands')[0]!;
  const day = '1998-10-01';
  /** Asked twice over two days, all right. */
  const played = (...items: string[]) => steady(items.map((item) => [`hands:${item}`, day, 20, 0]));

  it('core_22.AC25 climbs a level at a time, each by its own answers', () => {
    expect(riseLevel(hands, played('right-hand'), 0)).toBe(1);
    expect(riseLevel(hands, played('right-hand', 'left-hand', 'by-turns', 'parallel'), 0)).toBe(4);
  });

  it('core_22.AC25 passes over a level hardly any piece asks once the next one passes, never two in a row', () => {
    expect(riseLevel(hands, played('right-hand', 'left-hand', 'parallel', 'over-held'), 0)).toBe(5);
    // a right hand alone with two notes at once has shown nothing of two hands together
    expect(riseLevel(hands, played('right-hand', 'two-at-once'), 0)).toBe(1);
    // the reading ladder passes over none
    expect(riseLevel(reading, steady([[C4, day, 20, 0], [D4, day, 20, 0], [F4, day, 20, 0]]), 0)).toBe(1);
  });

  it('core_22.AC25 a level asked often enough, or missed more than once in ten, is never passed over', () => {
    const levelAfter = (asked: number, missed: number) => riseLevel(hands, record([
      ...['right-hand', 'left-hand', 'parallel'].flatMap((item) => [[`hands:${item}`, day, 60, 0], [`hands:${item}`, '1998-10-02', 60, 0]] as [string, string, number, number][]),
      ['hands:by-turns', day, asked, missed],
    ]), 0);
    expect([levelAfter(4, 0), levelAfter(4, 1), levelAfter(19, 1)]).toEqual([4, 4, 4]);
    expect([levelAfter(1, 1), levelAfter(2, 2), levelAfter(4, 3), levelAfter(19, 9), levelAfter(20, 3)]).toEqual([2, 2, 2, 2, 2]);
  });
});

describe('a key\'s reading demand and the gap rule (ft_0_10.AC12, d356)', () => {
  it('a key needs the lowest level that adds it, on either staff; a key no level holds needs none', () => {
    expect(itemDemand(reading, `note:${C4}`)).toBe(1);
    expect(itemDemand(reading, `note:${E4}`)).toBe(2);
    expect(itemDemand(reading, `note:${59}`)).toBe(5); // B3, on the bass staff
    expect(itemDemand(reading, `note:${20}`)).toBeNull();
    expect(LEVEL_RISE.answers).toBe(40);
  });

  it('ft_0_10.AC12 a passage above the level of the student pays a bonus, capped, and one at it or below it pays as it is', () => {
    expect(gapFactor(4, 4)).toBe(1);
    expect(gapFactor(20, 5)).toBe(1);
    expect(gapFactor(4, 12)).toBeCloseTo(1 + 8 * GAP_RULE.bonusPerLevel, 5);
    expect(gapFactor(0, 50)).toBeCloseTo(1 + GAP_RULE.bonusLevels * GAP_RULE.bonusPerLevel, 5);
    expect(gapFactor(30, 0)).toBe(1);
  });
});
