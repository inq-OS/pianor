// Covers ft_1_68.AC7 (a Mend round: what may fall off, and what is asked), ft_1_68.AC8 (what counts and clears a step) and ft_1_68.AC9 (which steps a piece has).
import { afterEach, describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { diatonicIndex } from '../chart/pitch';
import { gapCharts } from './gaps';
import { afterMendRound, isGap, MEND_STEPS, mendCounts, START_MEND, type GapStep, type MendStep } from './mendProgress';
import { fallenChart, mendLit, mendQuestFits, mendQuestStatus, mendRound, mendSteps, type MendRound } from './mendQuest';
import { DEFAULT_LEARN_SETTINGS, learnProgressSchema, START_PROGRESS, startOver } from './progress';
import { SIDE_QUEST_RULES } from './sideQuests';

const RIGHT = 'C2 G2 | A2 E G | F2 A2 | G4 | C2 G E | A F E2 | D2 G2 | C4 |]';
const two = chartFromAbc(`V:RH\n${RIGHT}\nV:LH\nC,4 | F,4 | F,4 | [E,G,]4 | C,4 | F,4 | G,4 | C,4 |]`);
const one = chartFromAbc(RIGHT);
const rules = { ...SIDE_QUEST_RULES };
afterEach(() => void Object.assign(SIDE_QUEST_RULES, rules));

const seeds = Array.from({ length: 60 }, (_, i) => `s${i}`);
const gapSteps = (chart: Chart) => mendSteps(chart).filter(isGap);
const rounds = (chart: Chart, step: GapStep): MendRound[] => seeds.flatMap((seed) => mendRound(chart, step, seed) ?? []);
/** Every note a step may ask, by its key and bar in the piece. */
const asked = (chart: Chart, step: GapStep) => new Set(rounds(chart, step).flatMap((r) => r.missing.map((i) => `${r.written.notes[i]!.bar + r.bars.from}:${r.written.notes[i]!.midi}`)));

describe('a round of the Mend quest (ft_1_68 rule 6)', () => {
  it('ft_1_68.AC7 shows four bars of the melody\'s hand alone, with a note standing before the first missing one', () => {
    for (const step of gapSteps(two)) {
      for (const { written, missing } of rounds(two, step)) {
        expect(written.bars).toHaveLength(4);
        expect([...new Set(written.notes.map((n) => n.track))]).toEqual(['rh']);
        expect(written.tracks.map((t) => t.id)).toEqual(['rh']);
        expect(missing).not.toContain(0);
      }
    }
  });

  it('ft_1_68.AC7 asks one note, then two in one bar or bars side by side, then a whole bar but never the first', () => {
    for (const step of ['far', 'near', 'heard'] as const) for (const r of rounds(one, step)) expect([r.missing.length, r.play.from === r.play.to]).toEqual([1, true]);
    for (const r of rounds(one, 'two')) expect([r.missing.length, r.play.to - r.play.from <= 1]).toEqual([2, true]);
    for (const r of rounds(one, 'bar')) {
      expect(r.play.from).toBeGreaterThan(0);
      expect(r.missing).toEqual(r.written.notes.flatMap((n, i) => (n.bar === r.play.from ? [i] : [])));
    }
  });

  it('ft_1_68.AC7 three notes fall in the first two steps, first far from the missing one and then close, and none after', () => {
    const away = (r: MendRound) => r.fallen.map((s) => Math.abs(diatonicIndex(s) - diatonicIndex(r.written.notes[r.missing[0]!]!.spelling))).sort((a, b) => a - b);
    for (const r of rounds(one, 'far')) {
      const [own, near, off] = away(r);
      expect([r.fallen.length, own, near! >= 3, off! <= 6]).toEqual([3, 0, true, true]);
    }
    for (const r of rounds(one, 'near')) {
      const [own, near, off] = away(r);
      expect([r.fallen.length, own, near! >= 1, off! <= 2]).toEqual([3, 0, true, true]);
    }
    for (const step of ['heard', 'two', 'bar'] as const) expect(rounds(one, step).every((r) => r.fallen.length === 0)).toBe(true);
  });

  it('ft_1_68.AC7 a fallen note carries no hairpin of its bars', () => {
    const swelling = { ...one, directions: [{ track: 'rh', kind: 'crescendo' as const, startTick: 0, endTick: one.bars.at(-1)!.endTick }] };
    const round = rounds(swelling, 'far')[0]!;
    expect(round.written.directions).toHaveLength(1);
    expect(fallenChart(round, round.fallen[0]!).directions).toBeUndefined();
  });

  it('ft_1_68.AC7 neither the height nor the place of a fallen note tells which is the missing one', () => {
    for (const step of ['far', 'near'] as const) {
      const height = [0, 0, 0], place = [0, 0, 0];
      for (const r of rounds(one, step)) {
        const own = diatonicIndex(r.written.notes[r.missing[0]!]!.spelling), lie = r.fallen.map(diatonicIndex);
        place[lie.indexOf(own)]! += 1;
        height[[...lie].sort((a, b) => a - b).indexOf(own)]! += 1;
      }
      for (const n of [...height, ...place]) expect(n).toBeGreaterThan(seeds.length / 6);
    }
  });

  it.each([
    ['tied', 'C2 G2- | G2 E2 | F2 A2 | G4 |]', '0:67'],
    ['the same key as the one before', 'C2 G2 | G2 E2 | F2 A2 | G4 |]', '1:67'],
    ['too short to hear alone', 'C2 G E | A2 E2 | F2 A2 | G4 |]', null],
    ['outside the key', 'C2 ^F2 | A2 E2 | F2 A2 | G4 |]', '0:66'],
    ['a letter its bar has with another sign', 'C ^F =F2 | A2 E2 | F2 A2 | G4 |]', '0:65'],
    ['under a grace note', 'C2 {A}G2 | A2 E2 | F2 A2 | G4 |]', '0:67'],
    ['one of two keys struck together', 'C2 [EG]2 | A2 E2 | F2 A2 | G4 |]', '0:67'],
    ['right before the same key again', 'C2 G2 | A2 E2 | E2 A2 | G4 |]', '1:64'],
    ['right after a chord', '[CE]2 G2 | A2 E2 | F2 A2 | G4 |]', '0:67'],
    ['under a voice that moves', 'C2 G2 & z2 z E | A2 E2 | F2 A2 | G4 |]', '0:67'],
    ['many lines over its staff', "C2 g'2 | A2 E2 | F2 A2 | G4 |]", '0:91'],
  ])('ft_1_68.AC7 never asks a note that is %s', (_, abc, never) => {
    const chart = chartFromAbc(abc);
    if (never !== null) expect(chart.notes.some((n) => `${n.bar}:${n.midi}` === never)).toBe(true);
    const all = asked(chart, 'heard');
    expect(all.size).toBeGreaterThan(0);
    if (never !== null) expect([...all]).not.toContain(never);
    else expect(chart.notes.filter((n) => n.dur < 480).every((n) => !all.has(`${n.bar}:${n.midi}`))).toBe(true);
  });

  it('ft_1_68.AC7 leaves a bar whole that has one key only, two notes, a chord or a tie over its bar line', () => {
    const chart = chartFromAbc('C2 G2 | A2 A A | [FA]2 A F | G F E2- | E2 C2 | D F A2 |]');
    expect(new Set(rounds(chart, 'bar').map((r) => r.bars.from + r.play.from))).toEqual(new Set([5]));
  });

  it('ft_1_68.AC7 leaves a bar whole that stands elsewhere among the four, to be copied, or that goes too fast to follow', () => {
    const bars = (abc: string) => new Set(rounds(chartFromAbc(abc), 'bar').map((r) => r.bars.from + r.play.from));
    expect(bars('C2 G2 | D F A2 | C4 | D F A2 | E D C2 |]')).toEqual(new Set([4]));
    expect(bars('C2 G2 | D F A2 | C4 | D/2F/2 A3 |]')).toEqual(new Set([1, 3]));
    expect(bars('C2 G2 | D F A2 | C4 | D/4F/4 A3 z/2 |]')).toEqual(new Set([1]));
  });

  it('ft_1_68.AC7 asks no four bars with a silent one', () => {
    expect(rounds(chartFromAbc('C2 G2 | z4 | F2 A2 | G4 |]'), 'heard')).toEqual([]);
  });

  it('ft_1_68.AC7 no fallen note is one its bar writes with another sign, or the same key by another name', () => {
    const chart = chartFromAbc('C2 E2 | G2 ^F2 | A2 ^A2 | G4 |]', { key: 'F' });
    const others = rounds(chart, 'near').map((r) => ({ bar: r.play.from, keys: r.fallen.map((s) => `${s.step}${s.alter}`) }));
    expect(others.some((o) => o.bar === 0 && o.keys.includes('F0'))).toBe(true);
    for (const { bar, keys } of others) {
      if (bar === 1) expect(keys).not.toContain('F0');
      if (bar === 2) expect(keys).not.toContain('B-1');
    }
  });

  it('is the same for the same seed, and never asks the gap of the round before', () => {
    let last = mendRound(one, 'heard', 'a')!.gap;
    for (const seed of seeds) {
      const round = mendRound(one, 'heard', seed, { last })!;
      expect(round.gap).not.toBe(last);
      expect(mendRound(one, 'heard', seed, { last })).toEqual(round);
      last = round.gap;
    }
  });

  it('a fallen note lies on a staff of its own, in the clef, signature and length of the missing one', () => {
    const round = mendRound(chartFromAbc(RIGHT, { key: 'G' }), 'far', 's')!, own = round.written.notes[round.missing[0]!]!;
    const [chart] = round.fallen.map((s) => fallenChart(round, s));
    expect(chart).toMatchObject({ keyMap: [{ fifths: 1 }], tracks: [{ clef: 'treble' }], notes: [{ tick: 0, dur: own.dur }] });
    expect(chart!.bars).toHaveLength(1);
  });

  it('ft_1_68.AC7 the judge waits for the missing notes alone, and the staff has them under the same index', () => {
    const { written, missing } = mendRound(one, 'two', 's')!;
    const { judged, shown, place } = gapCharts(written, missing);
    expect(place.map((i) => shown.notes[i])).toEqual(written.notes);
    expect(judged.notes).toEqual(missing.map((i) => written.notes[i]));
    expect(shown.notes.slice(0, 2)).toEqual(judged.notes);
    expect(new Set(shown.notes)).toEqual(new Set(written.notes));
  });
});

describe('what a round does to the Mend quest (ft_1_68 rule 6)', () => {
  it('ft_1_68.AC8 counts with its note right at the first key, both of two, and all but one of a bar of four', () => {
    expect([mendCounts(1, 0), mendCounts(1, 1), mendCounts(2, 1), mendCounts(3, 1), mendCounts(4, 1), mendCounts(4, 2)]).toEqual([true, false, false, false, true, false]);
    SIDE_QUEST_RULES.mendRight = 0.5;
    expect([mendCounts(2, 1), mendCounts(1, 1)]).toEqual([true, false]);
  });

  it('ft_1_68.AC8 three counted in a row clear the step, and one that did not starts the row again', () => {
    const play = (counts: boolean[]) => counts.reduce((p, c, i) => afterMendRound(p, 'far', c, `g${i}`), START_MEND);
    expect(play([true, true, false, true, true])).toMatchObject({ cleared: [], row: 2, rounds: 5 });
    expect(play([true, true, true])).toEqual({ cleared: ['far'], row: 0, rounds: 3, last: 'g2' });
  });
});

describe('the steps of a piece (ft_1_68 rule 6)', () => {
  it('ft_1_68.AC9 leaves out a step with too few different answers, and a piece with fewer than two steps has no quest', () => {
    // of the wrong signatures its phrases have no far key
    expect(mendSteps(one)).toEqual(MEND_STEPS.filter((s) => s !== 'key'));
    expect(mendQuestFits(chartFromAbc('C2 G2 | A2 E2 | C4 |]'))).toBe(false);
    expect(mendQuestFits(chartFromAbc('C C C C | C C C C | C C C C | C C C C |]'))).toBe(false);
    // many places for one missing note, two answers
    const same = chartFromAbc('C2 G2 | C2 G2 | C2 G2 | C2 G2 | C2 G2 | C2 G2 |]');
    expect([mendSteps(same), mendQuestFits(same)]).toEqual([['two'], false]);
    SIDE_QUEST_RULES.mendChoices = 1000;
    expect(gapSteps(one)).toEqual([]);
  });

  it('lights the notes as they sound in the first mendLitSteps steps only', () => {
    const steps = gapSteps(one);
    expect(steps.map((s) => mendLit(steps, s))).toEqual(steps.map(() => true));
    SIDE_QUEST_RULES.mendLitSteps = 2;
    expect(steps.map((s) => mendLit(steps, s))).toEqual([true, true, false, false, false]);
  });

  it('ft_1_68.AC9 is won with every step cleared, stays won, and is kept when Notes starts over', () => {
    const status = (cleared: MendStep[]) => mendQuestStatus(one, { ...START_PROGRESS, mend: { ...START_MEND, cleared } });
    expect(status(['far'])).toEqual({ won: false, numbers: [{ kind: 'count', done: 1, of: mendSteps(one).length }] });
    expect(status([...MEND_STEPS]).won).toBe(true);
    const kept = { ...START_PROGRESS, quests: { mend: '2000-01-02' }, mend: { ...START_MEND, cleared: [...MEND_STEPS] } };
    SIDE_QUEST_RULES.mendChoices = 1000;
    expect(mendQuestStatus(one, kept).won).toBe(true);
    expect(learnProgressSchema.parse(kept)).toEqual(kept);
    expect(startOver(kept, DEFAULT_LEARN_SETTINGS, '2000-01-03')).toMatchObject({ quests: kept.quests, mend: kept.mend });
  });
});
