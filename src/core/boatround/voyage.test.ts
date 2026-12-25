import { describe, expect, it } from 'vitest';
import { Random } from '../random';
import { SHIPPED_LADDERS } from '../../../tests/helpers/ladders';
import { tuneRequest } from './ask';
import { makeTune, rubs } from './tune';
import { aloneChart, BOAT_RULES, BOAT_STEPS, boatNotes, boatOnPage, boatRoundOf, boatStepAfter, BoatVoice, clicksOf, countAt, mayLook, onPage, pageChart, paceOf, phraseOf, phraseTicks, roundPhrases, roundTicks, studentChart, thirdChart, thirdOnPage } from './voyage';

const tune = makeTune({ low: 0, high: 7, eighths: true }, Random.derive('voyage', 1));
const PHRASE_TICKS = phraseTicks(tune);
const [waits, sails, behind] = BOAT_STEPS as [typeof BOAT_STEPS[number], typeof BOAT_STEPS[number], typeof BOAT_STEPS[number]];
const degreeOf = (midi: number) => [0, 2, 4, 5, 7, 9, 11].indexOf(midi % 12);

describe('the round (ft_1_86.AC2)', () => {
  it('gives both the same tune, the boat one phrase behind and an octave lower, over two laps', () => {
    const page = pageChart(tune, 60), student = studentChart(tune, waits, 60), boat = boatNotes(tune, waits);
    expect(student.notes).toHaveLength(BOAT_RULES.laps * page.notes.length);
    expect(boat.map((n) => [n.tick - PHRASE_TICKS, n.midi + 12])).toEqual(student.notes.map((n) => [n.tick, n.midi]));
    expect(boat.at(-1)!.end).toBe(roundTicks(tune, waits));
    expect(student.bars.at(-1)!.endTick).toBe(roundTicks(tune, waits));
  });

  it('lets the boat lead by a phrase an octave higher in the last step, so the same notes meet', () => {
    const student = studentChart(tune, behind, 60), boat = boatNotes(tune, behind);
    expect(student.notes[0]!.tick).toBe(PHRASE_TICKS);
    expect(boat.map((n) => [n.tick + PHRASE_TICKS, n.midi - 12])).toEqual(student.notes.map((n) => [n.tick, n.midi]));
  });

  it.each(BOAT_STEPS)('never rubs on a strong beat ($id)', (step) => {
    const student = studentChart(tune, step, 60), boat = boatNotes(tune, step);
    for (let tick = 0; tick < roundTicks(tune, step); tick += 960) {
      const mine = student.notes.find((n) => n.tick <= tick && tick < n.tick + n.dur), his = boat.find((n) => n.tick <= tick && tick < n.end);
      if (mine && his) expect(rubs(degreeOf(mine.midi), degreeOf(his.midi))).toBe(false);
    }
  });

  it('counts the student in over the bar before their first note, and clicks that bar and the count-in only', () => {
    expect([-1920, -1441, -1440, -1, 0, 500].map((tick) => countAt(tune, sails, tick))).toEqual([1, 1, 2, 4, null, null]);
    expect([-1920, 0, 1919, 1920, 2400, 3839, 3840].map((tick) => countAt(tune, behind, tick))).toEqual([0, 0, 0, 1, 2, 4, null]);
    expect(clicksOf(tune, sails)).toEqual({ beats: 4, silent: [] });
    expect(clicksOf(tune, behind)).toEqual({ beats: 12, silent: [4, 5, 6, 7] });
  });

  it('knows where the boat and a note are on the page', () => {
    const page = pageChart(tune, 60), length = 4 * PHRASE_TICKS;
    expect(boatOnPage(tune, waits, 0)).toBe(0);
    expect(boatOnPage(tune, waits, PHRASE_TICKS + 480)).toBe(480);
    expect(boatOnPage(tune, waits, PHRASE_TICKS + length + 480)).toBe(480);
    expect(boatOnPage(tune, behind, 480)).toBe(480);
    expect(boatOnPage(tune, waits, roundTicks(tune, waits))).toBeNull();
    expect(onPage(tune, waits, page.notes.length + 2)).toEqual({ lap: 1, note: 2 });
    expect(studentChart(tune, sails, 60).notes.map((n, i) => [phraseOf(tune, sails, i), Math.floor(n.tick / PHRASE_TICKS)]).every(([a, b]) => a === b)).toBe(true);
    expect(roundPhrases(tune)).toBe(8);
  });
});

describe('the round in both hands (ft_1_86.AC11)', () => {
  const hands = BOAT_STEPS.find((s) => s.hands)!, part = (lap: number, track: string) => pageChart(tune, 60, hands, lap).notes.filter((n) => n.track === track).map((n) => [n.tick, n.midi]);
  const whole = pageChart(tune, 60).notes.map((n) => [n.tick, n.midi] as const);
  const shifted = (by: number, down: number) => whole.filter(([tick]) => tick + by < 4 * PHRASE_TICKS).map(([tick, midi]) => [tick + by, midi - down]);

  it('gives the student both parts: on the first page the right hand leads by a phrase, on the second the left', () => {
    expect([part(0, 'RH'), part(0, 'LH')]).toEqual([shifted(0, 0), shifted(PHRASE_TICKS, 12)]);
    expect([part(1, 'LH'), part(1, 'RH')]).toEqual([shifted(0, 12), shifted(PHRASE_TICKS, 0)]);
    expect(aloneChart(tune, hands, 60)).toMatchObject({ tracks: [{ hand: 'LH', clef: 'bass' }] });
    expect(aloneChart(tune, hands, 60).notes.map((n) => [n.tick, n.midi])).toEqual(shifted(0, 12));
    expect(boatNotes(tune, hands)).toEqual([]);
  });

  it('is one round of both pages, whose waiting hand has its rests', () => {
    const student = studentChart(tune, hands, 60), first = pageChart(tune, 60, hands, 0), count = first.notes.length;
    expect(student.notes).toHaveLength(2 * count);
    expect(student.bars.at(-1)!.endTick).toBe(roundTicks(tune, hands));
    student.notes.forEach((n, i) => {
      const at = onPage(tune, hands, i), page = pageChart(tune, 60, hands, at.lap);
      expect([page.notes[at.note]!.midi, page.notes[at.note]!.tick + at.lap * 4 * PHRASE_TICKS]).toEqual([n.midi, n.tick]);
      expect(phraseOf(tune, hands, i)).toBe(Math.floor(n.tick / PHRASE_TICKS));
    });
    expect(first.rests.map((r) => [r.track, r.bar])).toEqual([['LH', 0], ['LH', 1]]);
    expect([0, count - 1, count, count + 1].map((note) => mayLook(tune, hands, note))).toEqual([false, false, true, false]);
    expect(mayLook(tune, waits, pageChart(tune, 60).notes.length)).toBe(false);
  });

  it('never rubs on a strong beat, whichever hand leads, and the hands never want one key', () => {
    for (let seed = 0; seed < 6; seed++) {
      const made = makeTune({ low: 0, high: 6, eighths: seed % 2 === 0 }, Random.derive('hands', seed)), { notes } = studentChart(made, hands, 60);
      const sounds = (track: string, tick: number) => notes.find((n) => n.track === track && n.tick <= tick && tick < n.tick + n.dur);
      for (let tick = 0; tick < roundTicks(made, hands); tick += 960) {
        const right = sounds('RH', tick), left = sounds('LH', tick);
        if (right && left) expect(rubs(degreeOf(right.midi), degreeOf(left.midi))).toBe(false);
      }
      expect(Math.min(...notes.filter((n) => n.track === 'RH').map((n) => n.midi))).toBeGreaterThan(Math.max(...notes.filter((n) => n.track === 'LH').map((n) => n.midi)));
    }
  });

  it('comes after the boat that sails first, for who can play it', () => {
    const behindDone = [{ kind: 'boat-round', step: 'behind', counted: true }];
    expect([boatStepAfter(behindDone).id, boatStepAfter(behindDone, { bothHands: true }).id, boatStepAfter([], { bothHands: true }).id]).toEqual(['behind', 'both-hands', 'waits']);
  });
});

describe('the third voice (ft_1_86.AC15)', () => {
  const three = BOAT_STEPS.find((s) => s.third)!;

  it('has the same tune two phrases behind the student and an octave higher, and ends the round alone', () => {
    const student = studentChart(tune, three, 60), third = thirdChart(tune, three, 60);
    expect(third.notes.map((n) => [n.tick - 2 * PHRASE_TICKS, n.midi - 12])).toEqual(student.notes.map((n) => [n.tick, n.midi]));
    expect(boatNotes(tune, three)).toEqual(boatNotes(tune, sails));
    expect(roundTicks(tune, three)).toBe(roundTicks(tune, sails) + PHRASE_TICKS);
    expect(third.bars.at(-1)!.endTick).toBe(roundTicks(tune, three));
  });

  it('stands at the page\'s beginning until it comes in, then under the note it plays, and is gone when it is through', () => {
    expect([0, 2 * PHRASE_TICKS - 1].map((tick) => thirdOnPage(tune, tick))).toEqual([{ at: 0, begun: false }, { at: 0, begun: false }]);
    expect(thirdOnPage(tune, 6 * PHRASE_TICKS + 480)).toEqual({ at: 480, begun: true });
    expect(thirdOnPage(tune, roundTicks(tune, three)).at).toBeNull();
  });

  it('never rubs on a strong beat with the others, whatever the tune', () => {
    for (let seed = 0; seed < 6; seed++) {
      const made = makeTune({ low: 0, high: seed % 2 ? 9 : 5, eighths: seed % 2 === 1 }, Random.derive('three', seed)), third = thirdChart(made, three, 60).notes;
      const student = studentChart(made, three, 60).notes, boat = boatNotes(made, three).map((n) => ({ tick: n.tick, dur: n.end - n.tick, midi: n.midi }));
      const at = (notes: readonly { tick: number; dur: number; midi: number }[], tick: number) => notes.find((n) => n.tick <= tick && tick < n.tick + n.dur)?.midi;
      for (let tick = 0; tick < roundTicks(made, three); tick += 960) {
        const heard = [student, boat, third].flatMap((notes) => at(notes, tick) ?? []);
        expect(heard).toHaveLength([0, PHRASE_TICKS, 2 * PHRASE_TICKS].filter((from) => tick >= from && tick < from + 8 * PHRASE_TICKS).length);
        for (const [i, a] of heard.entries()) for (const b of heard.slice(i + 1)) expect(rubs(degreeOf(a), degreeOf(b))).toBe(false);
      }
    }
  });

  it('is asked once the student comes in behind the boat and somebody is there for it, also after both hands; then the two come by turns', () => {
    const round = (step: string, counted = true) => ({ kind: 'boat-round', step, counted }), all = { bothHands: true, third: true };
    expect(boatStepAfter([round('sails')], all).id).toBe('behind');
    expect(boatStepAfter([round('behind')], all).id).toBe('three');
    expect(boatStepAfter([round('behind')], { bothHands: true }).id).toBe('both-hands');
    expect(boatStepAfter([round('behind'), round('three', false)], all).id).toBe('three');
    expect(boatStepAfter([round('behind'), round('both-hands', false)], all).id).toBe('three');
    expect(boatStepAfter([round('behind'), round('three')], all).id).toBe('both-hands');
    expect(boatStepAfter([round('behind'), round('three'), round('both-hands')], all).id).toBe('three');
    expect(boatStepAfter([round('behind'), round('both-hands'), round('three')], all).id).toBe('both-hands');
    // nobody there: as before
    expect(boatStepAfter([round('behind'), round('three')], {}).id).toBe('behind');
    expect(boatStepAfter([round('three'), round('both-hands')], { third: true }).id).toBe('three');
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
