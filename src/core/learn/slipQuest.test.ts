// Covers ft_1_68.AC5 (an Ear round: four bars, one wrong note) and ft_1_68.AC6 (what clears a step, which steps a piece has).
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { slipChoices } from '../variation';
import { learnProgressSchema, DEFAULT_LEARN_SETTINGS, START_PROGRESS, startOver } from './progress';
import { SIDE_QUEST_RULES } from './sideQuests';
import { ROUND_BARS } from './fourBars';
import { barEnds, rowShown, rowWon, stepNow } from './rowQuest';
import { afterSlipRound, isTimeStep, SLIP_STEPS, START_SLIP, type SlipProgress, type SlipStep } from './slipProgress';
import { afterBar, playedAsWritten, slipLit, slipQuestFits, slipQuestStatus, slipRound, slipSteps } from './slipQuest';

const RIGHT = 'C2 G2 | A2 E2 | F2 A2 | G4 | C2 G2 | A2 F2 | E2 D2 | C4 |]';
const TWO = `V:RH\n${RIGHT}\nV:LH\nC,4 | F,4 | F,4 | [E,G,]4 | C,4 | F,4 | G,4 | C,4 |]`;
const rules = { ...SIDE_QUEST_RULES };
let two: Chart, one: Chart;

beforeAll(() => {
  two = chartFromAbc(TWO);
  one = chartFromAbc(RIGHT);
});
afterEach(() => void Object.assign(SIDE_QUEST_RULES, rules));

const seeds = Array.from({ length: 60 }, (_, i) => `s${i}`);

describe('a round of the Ear quest (ft_1_68 rule 4)', () => {
  it('ft_1_68.AC5 plays four bars with exactly one note changed, while the staff stands as written', () => {
    for (const step of slipSteps(two).filter((s) => !isTimeStep(s))) {
      for (const seed of seeds) {
        const round = slipRound(two, step, seed)!;
        expect(round.written.bars).toHaveLength(ROUND_BARS);
        const written = round.written.notes[round.note]!;
        // the heard notes are the written ones of the hands that sound, but for the slip
        const sounding = round.written.notes.filter((n) => round.heard.notes.some((h) => h.track === n.track));
        const off = sounding.filter((n, i) => n.midi !== round.heard.notes[i]!.midi);
        expect(round.heard.notes).toHaveLength(sounding.length);
        expect(off).toEqual([written]);
        expect(round.midi).not.toBe(written.midi);
        const bars = round.places[round.place]!;
        expect([written.bar >= bars.from, written.bar <= bars.to]).toEqual([true, true]);
        // each sounding note lights its own on the staff, the slip the note it was written as
        expect(round.lights).toEqual(round.heard.notes.map((h) => round.written.notes.findIndex((n) => n.track === h.track && n.tick === h.tick && (n.midi === h.midi || n === written))));
      }
    }
  });

  it('ft_1_68.AC5 sounds the melody\'s hand alone in the first two steps, and every hand after them', () => {
    const tracks = (step: SlipStep) => new Set(slipRound(two, step, 's')!.heard.notes.map((n) => n.track));
    expect(slipRound(two, 'outside', 's')!.hand).toBe('RH');
    expect(tracks('unlit')).toEqual(new Set(['rh']));
    expect(slipRound(two, 'together', 's')!.hand).toBeUndefined();
    expect(tracks('together')).toEqual(new Set(['rh', 'lh']));
    expect(slipRound(one, 'outside', 's')!.hand).toBeUndefined();
  });

  it('ft_1_68.AC5 asks no phrase where another bar has a key of its own outside the key, or no note to hear', () => {
    // bar 2's F# belongs to the piece: beside it no wrong note is the only odd one
    const odd = chartFromAbc('C2 G2 | A2 ^F2 | F2 A2 | G4 | C2 G2 | A2 F2 | E2 D2 | C4 |]');
    const rest = chartFromAbc('C2 G2 | z4 | F2 A2 | G4 | C2 G2 | A2 F2 | E2 D2 | C4 |]');
    const bar = 1;
    for (const chart of [odd, rest]) {
      const rounds = SLIP_STEPS.filter((s) => !isTimeStep(s)).flatMap((step) => seeds.flatMap((seed) => slipRound(chart, step, seed) ?? []));
      expect(rounds.length).toBeGreaterThan(0);
      for (const { bars, heard, note, places, step, written } of rounds) {
        expect(places.every((p) => heard.notes.some((n) => n.bar >= p.from && n.bar <= p.to))).toBe(true);
        // the swapped leap is told by the page alone, so there the F# is no second answer
        if (chart === odd && step !== 'swapped') expect(bars.from > bar || written.notes[note]!.bar + bars.from === bar).toBe(true);
      }
    }
    // the raised seventh of a minor key is the key's own
    const minor = chartFromAbc('A2 c2 | e2 ^G2 | c2 A2 | e2 c2 |]', { key: 'Am' });
    expect(seeds.some((seed) => slipRound(minor, 'outside', seed) !== null)).toBe(true);
    expect(seeds.some((seed) => slipRound(chartFromAbc('A2 c2 | e2 ^F2 | c2 A2 | e2 c2 |]'), 'outside', seed)?.place === 2)).toBe(false);
  });

  it('ft_1_68.AC5 the last step swaps a leap for another that fits, every hand sounding', () => {
    expect(slipSteps(two).at(-1)).toBe('swapped');
    for (const seed of seeds) {
      const { bars, hand, midi, written, note } = slipRound(two, 'swapped', seed)!;
      expect(hand).toBeUndefined();
      expect(slipChoices({ chart: two, bars }, 'leap').some((c) => c.note.midi === written.notes[note]!.midi && Math.abs(midi - c.note.midi) >= 3)).toBe(true);
    }
  });

  it('ft_1_68.AC5 a hand alone sounds by itself also when the other hand leaves no slip for both', () => {
    // the left hand has a key outside the key in every bar
    const dark = chartFromAbc(`V:RH\n${RIGHT}\nV:LH\n^F,4 | ^F,4 | ^F,4 | ^F,4 | ^F,4 | ^F,4 | ^F,4 | ^F,4 |]`);
    expect(slipSteps(dark)).not.toContain('together');
    const rounds = seeds.flatMap((seed) => slipRound(dark, 'outside', seed) ?? []);
    expect(rounds.length).toBeGreaterThan(0);
    for (const round of rounds) expect([round.hand, new Set(round.heard.notes.map((n) => n.track))]).toEqual(['RH', new Set(['rh'])]);
  });

  it('ft_1_68.AC5 a hand alone takes only a slip that is fair by itself and with the other hand', () => {
    const alone = { ...two, notes: two.notes.filter((n) => n.track === 'rh') };
    for (const seed of seeds) {
      const { bars, slip, midi } = slipRound(two, 'outside', seed)!;
      const fair = (chart: Chart) => slipChoices({ chart, bars }, 'sign').some((c) => slip === `rh@${c.note.tick}` && Math.abs(midi - c.note.midi) === 1);
      expect([fair(two), fair(alone)]).toEqual([true, true]);
    }
  });

  it('puts the slip in each of the four places about as often, so no bar is the likelier guess', () => {
    const places = seeds.map((seed) => slipRound(two, 'outside', seed)!.place);
    const count = (place: number) => places.filter((p) => p === place).length;
    const met = [...new Set(places)];
    expect(met.length).toBeGreaterThanOrEqual(3);
    for (const place of met) expect(count(place)).toBeGreaterThan(seeds.length / met.length / 2);
  });

  it('never takes the note of the round before, and is the same for the same seed', () => {
    let last = slipRound(two, 'outside', 'a')!.slip;
    for (const seed of seeds) {
      const round = slipRound(two, 'outside', seed, last)!;
      expect(round.slip).not.toBe(last);
      expect(slipRound(two, 'outside', seed, last)).toEqual(round);
      last = round.slip;
    }
  });

  it('a pick-up counts with the bar after it, and a repeat inside the four bars is played once', () => {
    const pickup = chartFromAbc('G | C2 G2 | A2 E2 | F2 A2 | G3 |]');
    const round = slipRound(pickup, 'outside', 's')!;
    expect(round.written.bars).toHaveLength(5);
    expect(round.places).toEqual([{ from: 0, to: 1 }, { from: 2, to: 2 }, { from: 3, to: 3 }, { from: 4, to: 4 }]);
    const repeated: Chart = { ...one, repeats: [{ startBar: 0, endBar: 1 }] };
    for (const seed of seeds) expect(slipRound(repeated, 'outside', seed)!.heard.repeats).toBeUndefined();
  });
});

describe('a slip in time (ft_1_68 rule 4)', () => {
  const RHYTHM = 'C D E2 | F E D2 | E F G2 | C D C2 | G2 F E | D2 E F | E D C2 | C4 |]';
  const chart = chartFromAbc(`V:RH\n${RHYTHM}\nV:LH\nC,4 | F,4 | C,4 | C,4 | C,4 | G,4 | G,4 | C,4 |]`);
  const steps = SLIP_STEPS.filter(isTimeStep);
  const rounds = (step: SlipStep) => seeds.map((seed) => slipRound(chart, step, seed)!);

  it('ft_1_68.AC12 every key is the written one, one note alone has another length, and the melody sounds alone', () => {
    expect(slipSteps(chart).filter(isTimeStep)).toEqual(steps);
    for (const step of steps) {
      for (const { heard, written, lights, note, midi, time, place, places, hand } of rounds(step)) {
        expect(hand).toBe('RH');
        expect(heard.notes.map((n) => n.midi)).toEqual(lights.map((i) => written.notes[i]!.midi));
        const slip = heard.notes[lights.indexOf(note)]!;
        expect([slip.midi, slip.dur, written.notes[note]!.dur]).toEqual([midi, time!.heard, time!.written]);
        expect(time!.heard).not.toBe(time!.written);
        const bars = places[place]!;
        const outside = lights.flatMap((i, h) => (written.notes[i]!.bar >= bars.from && written.notes[i]!.bar <= bars.to ? [] : [[heard.notes[h]!.dur, written.notes[i]!.dur]]));
        expect(outside.every(([was, is]) => was === is)).toBe(true);
      }
    }
  });

  it('ft_1_68.AC12 a held note stops the tune longer than anything else in the four bars, and the rest comes as much later', () => {
    for (const { heard, written, lights, note } of rounds('held')) {
      const slip = heard.notes[lights.indexOf(note)]!;
      expect(slip.dur).toBeGreaterThanOrEqual(2.5 * written.notes[note]!.dur);
      expect(slip.dur).toBeGreaterThan(Math.max(...heard.notes.filter((n) => n !== slip).map((n) => n.dur)));
      expect(heard.bars.at(-1)!.endTick - written.bars.at(-1)!.endTick).toBe(slip.dur - written.notes[note]!.dur);
    }
  });

  it('ft_1_68.AC12 in the other two steps the beat goes on, and a note moves by half a beat and a quarter of a second at least', () => {
    for (const { step, heard, written, time } of [...rounds('traded'), ...rounds('dotted')]) {
      expect(heard.bars).toEqual(written.bars);
      const most = Math.max(...time!.onsets.heard.map((ms, i) => Math.abs(ms - time!.onsets.written[i]!)));
      expect(most).toBeGreaterThanOrEqual(step === 'traded' ? 500 : 250);
    }
    // at twice the speed an even pair of quarters heard dotted moves too little
    const fast = { ...chart, tempoMap: [{ tick: 0, bpm: 200 }] };
    expect(slipSteps(fast)).not.toContain('dotted');
  });

  it('ft_1_68.AC12 the bar played back in the written rhythm passes at any pace and a little unsteady, in the heard one it does not', () => {
    for (const step of steps) {
      for (const { time } of rounds(step)) {
        const { written, heard } = time!.onsets;
        for (const pace of [0.5, 1, 2.5]) {
          expect(playedAsWritten(time!, written.map((t) => 5000 + t * pace))).toBe(true);
          expect(playedAsWritten(time!, heard.map((t) => 5000 + t * pace))).toBe(false);
        }
        expect(playedAsWritten(time!, written.map((t, i) => t + (i % 2 === 0 ? 40 : -40)))).toBe(true);
        expect(playedAsWritten(time!, heard.map((t, i) => t + (i % 2 === 0 ? 40 : -40)))).toBe(false);
      }
    }
  });

  it('ft_1_68.AC12 a wrong rhythm asks the bar again, timeTries times at most, and the written one ends the round at once', () => {
    const { time } = slipRound(chart, 'dotted', 's')!, { written, heard } = time!.onsets;
    expect([1, 2, 3].map((tries) => afterBar(time, heard, tries))).toEqual([{ offRhythm: true, over: false }, { offRhythm: true, over: false }, { offRhythm: true, over: true }]);
    expect(afterBar(time, written, 1)).toEqual({ offRhythm: false, over: true });
    // a wrong key has no rhythm to ask
    expect(afterBar(undefined, heard, 1)).toEqual({ offRhythm: false, over: true });
    SIDE_QUEST_RULES.timeTries = 1;
    expect(afterBar(time, heard, 1)).toEqual({ offRhythm: false, over: true });
  });

  it('ft_1_68.AC12 a bar that begins with a note tied over from the bar before is asked its rhythm too: that note is struck when the bar is played by itself', () => {
    const tied = chartFromAbc('C D E2- | E E F G | A G F E | D C D2- | D D E F | G F E D |]');
    const key = (round: NonNullable<ReturnType<typeof slipRound>>) => round.written.bars[round.places[round.place]!.from]!;
    const open = seeds.flatMap((seed) => slipRound(tied, 'held', seed) ?? []).filter((r) => r.written.notes.some((n) => n.tieNext && n.tick + n.dur === key(r).startTick));
    expect(open.length).toBeGreaterThan(0);
    for (const { time, written, places, place } of open) {
      const struck = new Set(written.notes.filter((n) => n.bar === places[place]!.from).map((n) => n.tick)).size;
      expect([time!.onsets.written.length, time!.onsets.heard.length]).toEqual([struck, struck]);
      expect([playedAsWritten(time!, time!.onsets.written), playedAsWritten(time!, time!.onsets.heard)]).toEqual([true, false]);
    }
    // within the bars of the place a note tied on is still not struck again
    expect(slipRound(chartFromAbc('C D E2 | F E D2 | E F G2 | G F C2 |]'), 'held', 's')!.time!.onsets.written).toHaveLength(3);
  });

  it('ft_1_68.AC12 asks no bar with a run too fast to play back, no dotted first note, and beside its printed twin only the note held too long', () => {
    // sixteenths at 80 a minute last 188 ms
    const run = 'C/4D/4E/4F/4 G D2 | F/4E/4D/4C/4 D E2 | E/4F/4G/4F/4 E G2 | G/4F/4E/4D/4 F C2 |]';
    expect(slipSteps(chartFromAbc(run)).filter(isTimeStep)).toEqual([]);
    for (const { bars, slip } of rounds('dotted')) expect(slip).not.toBe(`rh@${chart.bars[bars.from]!.startTick}`);
    const twins = chartFromAbc('C D E2 | C D E2 | F E D2 | F E D2 |]');
    expect(slipSteps(twins).filter(isTimeStep)).toEqual(['held']);
  });

  it('ft_1_68.AC12 no slip in time on a tie, a grace, a tuplet, under a swing or in a bar of two notes', () => {
    const none = (abc: string, options = {}) => expect(slipSteps(chartFromAbc(abc, options)).filter(isTimeStep)).toEqual([]);
    none('C2 G2 | A2 E2 | F2 A2 | G4 |]');
    none('C- C E2 | F- F D2 | E- E G2 | C- C C2 |]');
    none('{B,}C D E2 | {G}F E D2 | {D}E F G2 | {B,}C D C2 |]');
    expect(slipSteps({ ...chart, swing: true }).filter(isTimeStep)).toEqual([]);
  });

  it('lights the notes in the first timeLitSteps steps with a wrong length, whatever the wrong keys have', () => {
    const own = slipSteps(chart);
    expect(steps.map((s) => slipLit(own, s))).toEqual([true, false, false]);
    SIDE_QUEST_RULES.timeLitSteps = 0;
    expect(slipLit(own, 'held')).toBe(false);
  });
});

describe('the steps of a piece (ft_1_68 rule 4)', () => {
  it('ft_1_68.AC6 leaves out a step the piece cannot serve: both hands together for one hand, or too few slips', () => {
    expect(slipSteps(two).filter((s) => !isTimeStep(s)).slice(0, 3)).toEqual(['outside', 'unlit', 'together']);
    // no bar of the tune has three notes, so none could show how it was played
    expect(slipSteps(two).some(isTimeStep)).toBe(false);
    expect(slipSteps(one)).not.toContain('together');
    SIDE_QUEST_RULES.slipChoices = 500;
    expect(slipSteps(two)).toEqual([]);
  });

  it('ft_1_68.AC6 a piece with fewer than two steps or four bars has no Ear quest', () => {
    expect(slipQuestFits(two)).toBe(true);
    expect(slipQuestFits(chartFromAbc('C2 G2 | A2 E2 | C4 |]'))).toBe(false);
    expect(slipQuestFits(chartFromAbc('C4 | C4 | C4 | C4 | C4 |]'))).toBe(false);
  });

  it('lights the notes in the first slipLitSteps steps only', () => {
    const steps = slipSteps(two);
    expect(steps.map((s) => slipLit(steps, s))).toEqual(steps.map((_, i) => i === 0));
    SIDE_QUEST_RULES.slipLitSteps = 0;
    expect(slipLit(steps, 'outside')).toBe(false);
  });
});

describe('what a round does to the quest (ft_1_68 rule 4)', () => {
  const play = (from: SlipProgress, step: SlipStep, found: boolean[]) => found.reduce((p, f, i) => afterSlipRound(p, step, f, `rh@${i}`), from);

  it('ft_1_68.AC6 three rounds found in a row clear the step, and one not found starts the row again', () => {
    expect(play(START_SLIP, 'outside', [true, true])).toMatchObject({ cleared: [], row: 2, rounds: 2 });
    expect(play(START_SLIP, 'outside', [true, true, false, true, true])).toMatchObject({ cleared: [], row: 2 });
    expect(play(START_SLIP, 'outside', [true, true, true])).toMatchObject({ cleared: ['outside'], row: 0, last: 'rh@2' });
  });

  it('ft_1_68.AC6 no step cleared is ever taken away, and practice after the last changes nothing', () => {
    const cleared = play(START_SLIP, 'outside', [true, true, true]);
    expect(play(cleared, 'unlit', [false, false, false]).cleared).toEqual(['outside']);
    expect(play(cleared, 'outside', [true, true, true]).cleared).toEqual(['outside']);
  });

  it('ft_1_68.AC5 the found bar ends the round only with every key right', () => {
    expect([barEnds(0), barEnds(1)]).toEqual([true, false]);
  });

  it('ft_1_68.AC6 the quest is won with every step of the piece cleared, and a round shows the row it made', () => {
    const cleared = (steps: SlipStep[]) => ({ ...START_SLIP, cleared: steps });
    expect([rowWon(['outside', 'unlit'], cleared(['outside'])), rowWon(['outside', 'unlit'], cleared(['unlit', 'outside'])), rowWon([], START_SLIP)]).toEqual([false, true, false]);
    // the third in a row shows as three, though the kept row has started again
    expect([rowShown({ ...START_SLIP, row: 2 }, true), rowShown({ ...START_SLIP, row: 2 }, false)]).toEqual([3, 0]);
  });

  it('ft_1_68.AC6 the step now is the first not cleared, then the last again; clearing the last wins the quest', () => {
    const steps = slipSteps(two);
    expect(stepNow(steps, START_SLIP)).toBe('outside');
    expect(stepNow(steps, { ...START_SLIP, cleared: ['outside'] })).toBe('unlit');
    expect(stepNow(steps, { ...START_SLIP, cleared: [...steps] })).toBe(steps.at(-1));
    const status = (cleared: SlipStep[]) => slipQuestStatus(two, { ...START_PROGRESS, ear: { ...START_SLIP, cleared } });
    expect(status(['outside'])).toEqual({ won: false, numbers: [{ kind: 'count', done: 1, of: steps.length }] });
    expect(status([...steps]).won).toBe(true);
  });

  it('a quest won stays won when the piece\'s steps change, and starting Notes over keeps where it stands', () => {
    const kept = { ...START_PROGRESS, quests: { ear: '2000-01-02' }, ear: { ...START_SLIP, cleared: [...SLIP_STEPS] } };
    SIDE_QUEST_RULES.slipChoices = 500;
    expect(slipQuestStatus(two, kept).won).toBe(true);
    expect(learnProgressSchema.parse(kept)).toEqual(kept);
    expect(startOver(kept, DEFAULT_LEARN_SETTINGS, '2000-01-03')).toMatchObject({ quests: kept.quests, ear: kept.ear });
  });
});
