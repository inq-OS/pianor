import { describe, expect, it } from 'vitest';
import { Random } from '../random';
import { SHIPPED_LADDERS } from '../../../tests/helpers/ladders';
import { tuneRequest } from './ask';
import { makeTune, rubs } from './tune';
import { BOAT_RULES, BOAT_STEPS, boatNotes, boatOnPage, boatRoundOf, boatStepAfter, BoatVoice, clicksOf, countAt, onPage, pageChart, paceOf, phraseOf, PHRASE_TICKS, roundPhrases, roundTicks, studentChart } from './voyage';

const tune = makeTune({ low: 0, high: 7, eighths: true }, Random.derive('voyage', 1));
const [waits, sails, behind] = BOAT_STEPS as [typeof BOAT_STEPS[number], typeof BOAT_STEPS[number], typeof BOAT_STEPS[number]];
const degreeOf = (midi: number) => [0, 2, 4, 5, 7, 9, 11].indexOf(midi % 12);

describe('the round (ft_1_86.AC2)', () => {
  it('gives both the same tune, the boat one phrase behind and an octave lower, over two laps', () => {
    const page = pageChart(tune, 60), student = studentChart(tune, waits, 60), boat = boatNotes(tune, waits);
    expect(student.notes).toHaveLength(BOAT_RULES.laps * page.notes.length);
    expect(boat.map((n) => [n.tick - PHRASE_TICKS, n.midi + 12])).toEqual(student.notes.map((n) => [n.tick, n.midi]));
    expect(boat.at(-1)!.end).toBe(roundTicks(tune));
    expect(student.bars.at(-1)!.endTick).toBe(roundTicks(tune));
  });

  it('lets the boat lead by a phrase an octave higher in the last step, so the same notes meet', () => {
    const student = studentChart(tune, behind, 60), boat = boatNotes(tune, behind);
    expect(student.notes[0]!.tick).toBe(PHRASE_TICKS);
    expect(boat.map((n) => [n.tick + PHRASE_TICKS, n.midi - 12])).toEqual(student.notes.map((n) => [n.tick, n.midi]));
  });

  it.each(BOAT_STEPS)('never rubs on a strong beat ($id)', (step) => {
    const student = studentChart(tune, step, 60), boat = boatNotes(tune, step);
    for (let tick = 0; tick < roundTicks(tune); tick += 960) {
      const mine = student.notes.find((n) => n.tick <= tick && tick < n.tick + n.dur), his = boat.find((n) => n.tick <= tick && tick < n.end);
      if (mine && his) expect(rubs(degreeOf(mine.midi), degreeOf(his.midi))).toBe(false);
    }
  });

  it('counts the student in over the bar before their first note, and clicks that bar and the count-in only', () => {
    expect([-1920, -1441, -1440, -1, 0, 500].map((tick) => countAt(sails, tick))).toEqual([1, 1, 2, 4, null, null]);
    expect([-1920, 0, 1919, 1920, 2400, 3839, 3840].map((tick) => countAt(behind, tick))).toEqual([0, 0, 0, 1, 2, 4, null]);
    expect(clicksOf(sails)).toEqual({ beats: 4, silent: [] });
    expect(clicksOf(behind)).toEqual({ beats: 12, silent: [4, 5, 6, 7] });
  });

  it('knows where the boat and a note are on the page', () => {
    const page = pageChart(tune, 60), length = 4 * PHRASE_TICKS;
    expect(boatOnPage(tune, waits, 0)).toBe(0);
    expect(boatOnPage(tune, waits, PHRASE_TICKS + 480)).toBe(480);
    expect(boatOnPage(tune, waits, PHRASE_TICKS + length + 480)).toBe(480);
    expect(boatOnPage(tune, behind, 480)).toBe(480);
    expect(boatOnPage(tune, waits, roundTicks(tune))).toBeNull();
    expect(onPage(tune, page.notes.length + 2)).toEqual({ lap: 1, note: 2 });
    expect(studentChart(tune, sails, 60).notes.map((n, i) => [phraseOf(tune, i), Math.floor(n.tick / PHRASE_TICKS)]).every(([a, b]) => a === b)).toBe(true);
    expect(roundPhrases(tune)).toBe(8);
  });
});

describe('the boat waits for the student (ft_1_86.AC3)', () => {
  const notes = [{ tick: 0, end: 480, midi: 48 }, { tick: 480, end: 960, midi: 48 }, { tick: 960, end: 1920, midi: 52 }];

  it('strikes nothing at or after the note still looked for, and holds what sounds', () => {
    const voice = new BoatVoice(notes);
    expect([voice.begun, voice.sounding]).toEqual([false, false]);
    expect(voice.upTo(500, 480)).toEqual([{ kind: 'on', midi: 48, tick: 0 }]);
    expect(voice.upTo(500, 480)).toEqual([]);
    expect(voice.upTo(500, 960)).toEqual([{ kind: 'off', midi: 48, tick: 480 }, { kind: 'on', midi: 48, tick: 480 }]);
    expect([voice.begun, voice.sounding, voice.over]).toEqual([true, true, false]);
  });

  it('plays on to its end once nobody is waited for', () => {
    const voice = new BoatVoice(notes);
    expect([0, 480, 960, 1920].map((tick) => voice.upTo(tick, null).length)).toEqual([1, 2, 2, 1]);
    expect([voice.sounding, voice.over]).toEqual([false, true]);
  });

  it('leaves out what was over before it could sound when the clock jumps to a student who came in early', () => {
    const voice = new BoatVoice(notes);
    expect(voice.upTo(0, null)).toHaveLength(1);
    expect(voice.upTo(1000, null)).toEqual([{ kind: 'off', midi: 48, tick: 480 }, { kind: 'on', midi: 52, tick: 960 }]);
    expect(new BoatVoice(notes).upTo(1920, null)).toEqual([]);
  });
});

describe('the pace, the steps and what counts (ft_1_86.AC4)', () => {
  it('takes the pace of the student alone, the middle of the gaps, within its bounds', () => {
    const at = (bpm: number) => [0, 480, 960, 1920].map((tick) => ({ tick, timeMs: (tick / 480) * (60000 / bpm) }));
    expect(paceOf(at(66))).toBe(66);
    expect(paceOf(at(30))).toBe(BOAT_RULES.slowest);
    expect(paceOf(at(200))).toBe(BOAT_RULES.fastest);
    expect(paceOf([])).toBe(BOAT_RULES.slowest);
    // one long search for a note is not the pace
    expect(paceOf([{ tick: 0, timeMs: 0 }, { tick: 480, timeMs: 900 }, { tick: 960, timeMs: 9000 }, { tick: 1440, timeMs: 9900 }])).toBe(67);
  });

  it('counts the phrases with nothing amiss and moves on after six of eight, never back', () => {
    const good = boatRoundOf(waits, 8, new Set([1, 5]), 3, false);
    expect(good).toEqual({ kind: 'boat-round', step: 'waits', of: 8, right: 6, wrong: 3, counted: true });
    expect(boatRoundOf(waits, 8, new Set([1, 5, 6]), 3, false).counted).toBe(false);
    expect(boatRoundOf(waits, 7, new Set(), 0, true)).toMatchObject({ counted: false, left: true, right: 7 });
    expect(boatStepAfter([]).id).toBe('waits');
    expect(boatStepAfter([good]).id).toBe('sails');
    expect(boatStepAfter([good, { ...good, step: 'sails', counted: false }, { ...good, kind: 'last-word', step: 'seen' }]).id).toBe('sails');
    expect(boatStepAfter([{ ...good, step: 'behind' }]).id).toBe('behind');
  });
});

describe('the tune asked for (ft_1_86.AC5)', () => {
  it('stays in the keys and lengths the student reads, six keys at least', () => {
    expect(tuneRequest(SHIPPED_LADDERS, {})).toEqual({ low: 0, high: 5, eighths: false });
    const all = Object.fromEntries(SHIPPED_LADDERS.map((l) => [l.id, 99]));
    expect(tuneRequest(SHIPPED_LADDERS, all)).toEqual({ low: 0, high: 9, eighths: true });
  });
});
