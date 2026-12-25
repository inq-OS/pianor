import { describe, expect, it } from 'vitest';
import { Random } from '../random';
import type { RoundTune } from '../boatround';
import { emberTuneInSteps } from '../ember';
import { allCoins, chartOf, coinsOf, facesOver, pageNotes, pageOf, restShown, studentNotes, studentRound, TURN_BAR, turnsRoundOf } from '../turns';
import { layoutStaff } from '../layout/staff';
import { FIRST_HALF, firstHalfGame, halfHeldFor, HALVES_RULES, HALVES_STEPS, halvesOf, halvesStepAfter, heldHalves, OTHER_HALF, restsOf, tuneOfText, tuneText, TWO_HALVES, twoHalvesGame } from './game';

function made(seed: number, eighths = true): RoundTune {
  const steps = emberTuneInSteps({ low: 0, high: eighths ? 7 : 5, eighths }, Random.derive('halves', seed));
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}
const tunes = Array.from({ length: 16 }, (_, i) => made(i + 1, i % 2 === 0)), tune = tunes[0]!;
const [halfBars, beats, own] = HALVES_STEPS as [typeof HALVES_STEPS[number], typeof HALVES_STEPS[number], typeof HALVES_STEPS[number]];

describe('the two halves (ft_1_88.AC1)', () => {
  it('share every tune, each note one player\'s, and neither is left with less than a third', () => {
    for (const t of tunes) for (const step of HALVES_STEPS) {
      const halves = halvesOf(pageNotes(t), step), first = halves.filter((h) => h === 0).length;
      expect(first).toBeGreaterThanOrEqual(halves.length / 3);
      expect(first).toBeLessThanOrEqual((halves.length * 2) / 3);
    }
  });

  it('change at half bars in the first step, later with every beat a note begins on, eighths of one beat together', () => {
    const notes = [[0, 480], [480, 480], [960, 240], [1200, 240], [1440, 480], [1920, 960], [2880, 960]].map(([tick, dur]) => ({ tick: tick!, dur: dur!, step: 0, bar: Math.floor(tick! / TURN_BAR) }));
    expect(halvesOf(notes, halfBars)).toEqual([0, 0, 1, 1, 1, 0, 1]);
    expect(halvesOf(notes, beats)).toEqual([0, 1, 0, 0, 1, 0, 1]);
  });

  it('a half is written with its rests: together they fill every bar, and the staff can draw it', () => {
    for (const t of tunes) for (const step of HALVES_STEPS) {
      const { notes, bars, rests } = firstHalfGame(t, step).rounds[0]!;
      for (let bar = 0; bar < bars; bar++) {
        const inBar = [...notes, ...rests!].filter((n) => Math.floor(n.tick / TURN_BAR) === bar).sort((a, b) => a.tick - b.tick);
        let at = bar * TURN_BAR;
        for (const n of inBar) { expect(n.tick).toBe(at); at += n.dur; }
        expect(at).toBe((bar + 1) * TURN_BAR);
      }
      expect(() => layoutStaff(chartOf('t', { notes, bars, rests: rests! }, 60), { viewport: { width: 1800, height: 700 }, staffSpace: 20 })).not.toThrow();
    }
    // three beats of silence: the half rest stands on the third beat, never across the middle
    expect(restsOf([{ tick: 0, dur: 480, step: 0, bar: 0 }], 2)).toEqual([{ tick: 480, dur: 480 }, { tick: 960, dur: 960 }, { tick: 1920, dur: 1920 }]);
  });
});

describe('the rounds (ft_1_88.AC2)', () => {
  it('the first half is played with the character an octave lower, then alone', () => {
    const { rounds } = firstHalfGame(tune, beats);
    expect(rounds[0]!.others.map((n) => n.tick)).toEqual(rounds[0]!.notes.map((n) => n.tick));
    expect(rounds[1]!.others).toEqual([]);
    expect(studentNotes(firstHalfGame(tune, beats), 1)).toHaveLength(rounds[1]!.notes.length);
  });

  it('then the student has the first half, the other half, and all of it, the character always the rest', () => {
    const game = twoHalvesGame(tune, beats), count = pageNotes(tune).length;
    const [a, b, all] = [0, 1, 2].map((round) => studentNotes(game, round)) as [number[], number[], number[]];
    expect([...a, ...b].sort((x, y) => x - y)).toEqual(all);
    expect(all).toHaveLength(count);
    expect([0, 1].map((round) => game.rounds[round]!.others.length + studentNotes(game, round).length)).toEqual([count, count]);
    expect(a.map((i) => game.rounds[0]!.notes[i]!.tick)).toEqual(firstHalfGame(tune, beats).rounds[0]!.notes.map((n) => n.tick));
    // read alone, each part has its own rests
    const parts = twoHalvesGame(tune, own).rounds.map(({ rests, part }) => rests!.filter((r) => r.part === part).length);
    expect(parts[0]).toBe(firstHalfGame(tune, own).rounds[0]!.rests!.length);
    expect(parts[1]).toBeGreaterThan(0);
    expect([parts[2], game.rounds[0]!.rests]).toEqual([0, []]);
    expect([twoHalvesGame(tune, beats).whole, twoHalvesGame(tune, own).whole]).toEqual([true, false]);
  });

  it('has the character\'s face at the start of the page while they play, over no bar, for in every bar the student plays too', () => {
    const first = firstHalfGame(tune, beats), none = Array.from({ length: 8 }, () => null);
    expect([facesOver(first, 0, 0), facesOver(first, 0, 5), facesOver(first, 1, 0)]).toEqual([{ start: 0, bars: none }, { start: 0, bars: none }, { start: null, bars: none }]);
  });

  it('a coin is two bars with nothing amiss', () => {
    const game = twoHalvesGame(tune, beats);
    expect(allCoins(game)).toBe(12);
    expect(coinsOf(game, 0, new Set([0, 5]))).toEqual([false, true, false, true]);
    expect(allCoins(firstHalfGame(tune, beats))).toBe(8);
  });
});

describe('the two hands (ft_1_88.AC7)', () => {
  const hands = HALVES_STEPS[3]!, game = twoHalvesGame(tune, hands), page = pageOf(game, 0, 60);

  it('have a half each: the first the right hand\'s, the other the left\'s an octave lower, on both staves', () => {
    const plain = pageNotes(tune), halves = halvesOf(plain, hands);
    expect(page.tracks.map((t) => t.hand)).toEqual(['RH', 'LH']);
    expect(page.notes.map((n) => n.track)).toEqual(halves.map((h) => (h === 0 ? 'RH' : 'LH')));
    expect(page.notes.map((n) => n.midi)).toEqual(pageOf(twoHalvesGame(tune, halfBars), 0, 60).notes.map((n, i) => n.midi - (halves[i] === 1 ? 12 : 0)));
    expect(firstHalfGame(tune, hands).rounds[0]!.notes.every((n) => !n.left)).toBe(true);
  });

  it('are learned one by one with the character, then play the whole alone, each staff with its rests all the time', () => {
    expect([0, 1, 2].map((round) => new Set(studentRound(game, round, 60).tracks.map((t) => t.hand)))).toEqual([new Set(['RH']), new Set(['LH']), new Set(['RH', 'LH'])]);
    expect(game.rounds[2]!.others).toEqual([]);
    for (const round of game.rounds) expect(round.rests!.every((rest) => restShown(rest, round))).toBe(true);
    for (const track of ['RH', 'LH']) {
      const filled = [...page.notes, ...page.rests].filter((n) => n.track === track).reduce((sum, n) => sum + n.dur, 0);
      expect(filled).toBe(8 * TURN_BAR);
    }
    expect(() => layoutStaff(page, { viewport: { width: 1800, height: 700 }, staffSpace: 20 })).not.toThrow();
  });

  it('wait until the student plays by turns in both', () => {
    const own = [{ kind: TWO_HALVES, step: 'own-part', counted: true }];
    expect([halvesStepAfter(own).id, halvesStepAfter(own, true).id, halvesStepAfter([], true).id]).toEqual(['own-part', 'two-hands', 'half-bars']);
  });
});

describe('the half carried over the island (ft_1_88.AC3)', () => {
  const learned = { ...turnsRoundOf(firstHalfGame(tune, halfBars), Array.from({ length: 8 }, () => true), 0, false), by: 'puuvaim', asked: tuneText(tune) };
  const whole = { ...turnsRoundOf(twoHalvesGame(tune, halfBars), Array.from({ length: 12 }, (_, i) => i < HALVES_RULES.toMoveOn), 0, false), by: 'fisherman', asked: tuneText(tune) };

  it('is the same tune with the other character, whatever the student has learned meanwhile', () => {
    expect(tuneOfText(tuneText(tune))).toEqual({ phrases: tune.phrases.map(({ steps, lengths }) => ({ steps, lengths })) });
    expect(heldHalves([learned])[0]).toMatchObject({ by: 'puuvaim', step: halfBars, tune: tuneOfText(tuneText(tune)) });
    for (const text of ['', '1:2', 'a:b|1:16|1:16|1:16', '1:16|1:16|1:16|1:15']) expect(tuneOfText(text)).toBeNull();
  });

  it('is carried until the tune was made whole: a half not held, or a game lost or left, changes nothing', () => {
    expect([[], [learned], [learned, whole], [learned, { ...whole, left: true as const, counted: false }], [learned, { ...whole, right: 0, counted: false }], [{ ...learned, counted: false }]].map((r) => heldHalves(r).length > 0)).toEqual([false, true, false, true, true, false]);
    expect(['puuvaim', 'fisherman'].map((who) => halfHeldFor([learned], who))).toEqual(['mine', 'other']);
    expect(halfHeldFor([], 'puuvaim')).toBe('none');
  });

  it('is of two who share their tunes: the fiddler\'s goes to the traveler and to nobody else, and is carried beside the oak spirit\'s (ft_1_88.AC8)', () => {
    const other = tuneText(tunes[1]!), fiddlers = { ...learned, by: 'fiddler', asked: other };
    for (const [one, two] of Object.entries(OTHER_HALF)) expect(OTHER_HALF[two]).toBe(one);
    const seen = (rounds: Parameters<typeof halfHeldFor>[0]) => ['puuvaim', 'fisherman', 'fiddler', 'traveller'].map((who) => halfHeldFor(rounds, who));
    expect(seen([fiddlers])).toEqual(['none', 'none', 'mine', 'other']);
    expect(seen([learned, fiddlers])).toEqual(['mine', 'other', 'mine', 'other']);
    expect(heldHalves([learned, fiddlers]).map((h) => h.text)).toEqual([learned.asked, other]);
    // making one whole leaves the other; a new half of the same two takes the old one's place
    expect(seen([learned, fiddlers, whole])).toEqual(['none', 'none', 'mine', 'other']);
    expect(seen([learned, fiddlers, { ...whole, by: 'traveller', asked: other }])).toEqual(['mine', 'other', 'none', 'none']);
    expect(heldHalves([fiddlers, { ...learned, by: 'traveller' }])).toMatchObject([{ by: 'traveller', text: learned.asked }]);
  });

  it('goes one step further with eight coins of twelve, never back', () => {
    expect([[], [learned], [whole], [whole, { ...whole, counted: false }], [whole, { ...whole, step: 'beats' }], [{ ...whole, step: 'own-part' }]].map((r) => halvesStepAfter(r).id)).toEqual(['half-bars', 'half-bars', 'beats', 'beats', 'own-part', 'own-part']);
    expect(whole).toMatchObject({ kind: TWO_HALVES, counted: true });
    expect(learned.kind).toBe(FIRST_HALF);
  });
});
