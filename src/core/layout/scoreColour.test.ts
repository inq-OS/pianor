// Covers core_01.AC8.
import { describe, expect, it } from 'vitest';
import type { NoteTiming } from '../judge/types';
import { DEFAULT_TEMPO_WINDOWS, timingOf } from '../judge/timing';
import { NOTE_COLOURS } from './noteColours';
import { mixColour, scoreColour } from './scoreColour';

const W = DEFAULT_TEMPO_WINDOWS; // perfectMs 60, goodMs 150, windowMs 400

const timing = (errorMs: number, verdict: NoteTiming['verdict'], hold?: number): NoteTiming => ({
  errorMs,
  verdict,
  score: timingOf(errorMs, W).score,
  ...(hold === undefined ? {} : { hold }),
});

describe('scoreColour hold grading', () => {
  it('core_01.AC8: a note held in full keeps the colour it has without hold grading', () => {
    const plain = scoreColour(timing(0, 'on-time'), false, W);
    expect(scoreColour(timing(0, 'on-time', 100), false, W)).toBe(plain);
    expect(scoreColour(timing(200, 'late', 100), false, W)).toBe(scoreColour(timing(200, 'late'), false, W));
  });

  it('core_01.AC8: an on-time note let go at once is orange', () => {
    expect(scoreColour(timing(0, 'on-time', 0), false, W)).toBe(NOTE_COLOURS.standard.mistimedWorst);
  });

  it('core_01.AC8: an on-time note held half way is the middle of yellow and orange', () => {
    expect(scoreColour(timing(0, 'on-time', 50), false, W)).toBe(
      mixColour(NOTE_COLOURS.standard.mistimed, NOTE_COLOURS.standard.mistimedWorst, 0.5),
    );
  });

  it('core_01.AC8: a late press whose press colour is worse than the hold keeps the press colour', () => {
    // errorMs 350 scores 15, just past the on-time edge 73: tPress = 0.8; hold 90 gives tHold = 0.1.
    expect(scoreColour(timing(350, 'late', 90), false, W)).toBe(
      mixColour(NOTE_COLOURS.standard.mistimed, NOTE_COLOURS.standard.mistimedWorst, 1 - 15 / 73),
    );
  });

  it('core_01.AC8: a late press let go early takes the worse of press and hold', () => {
    // errorMs 200: tPress = 0.2; hold 0 gives tHold = 1, so the hold shows.
    expect(scoreColour(timing(200, 'late', 0), false, W)).toBe(NOTE_COLOURS.standard.mistimedWorst);
  });

  it('core_01.AC8: a missed note stays red whatever the hold', () => {
    expect(scoreColour(timing(0, 'on-time', 0), true, W)).toBe(NOTE_COLOURS.standard.wrong);
    expect(scoreColour(timing(0, 'on-time', 50), true, W)).toBe(NOTE_COLOURS.standard.wrong);
  });
});

describe('scoreColour after a wrong key', () => {
  it('core_01.AC3: a note on the beat only after a wrong key is pale green; off the beat its timing shows, missed is red', () => {
    expect(scoreColour(timing(0, 'on-time'), false, W, true)).toBe(NOTE_COLOURS.standard.retried);
    expect(scoreColour(timing(0, 'on-time', 100), false, W, true)).toBe(NOTE_COLOURS.standard.retried);
    expect(scoreColour(timing(200, 'late'), false, W, true)).toBe(scoreColour(timing(200, 'late'), false, W));
    expect(scoreColour(null, true, W, true)).toBe(NOTE_COLOURS.standard.wrong);
  });
});

describe('scoreColour at speed', () => {
  it('core_01.AC3: a late note that scores near 0 in a window cut at speed is near orange, not pale yellow', () => {
    // sixteenths at a quick tempo leave 160 ms on each side: 155 ms late is almost lost
    const cut = timingOf(155, W, 160);
    expect(cut).toMatchObject({ verdict: 'late', score: 5 });
    expect(scoreColour(cut, false, W)).toBe(mixColour(NOTE_COLOURS.standard.mistimed, NOTE_COLOURS.standard.mistimedWorst, 1 - 5 / 73));
  });

  it('core_01.AC3: with hold grading the press fades by its own score, not by the score cut by the hold', () => {
    const cut = timingOf(155, W, 160);
    expect(scoreColour({ ...cut, pressScore: cut.score, score: 2, hold: 50 }, false, W)).toBe(scoreColour(cut, false, W));
  });
});
