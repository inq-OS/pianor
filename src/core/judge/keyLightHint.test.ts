// Covers ft_Y_06.AC1, ft_Y_06.AC2 (lit only after N wrong presses on the same awaited note; the count starts again on the next note).
import { describe, expect, it } from 'vitest';
import { keyLightAfterEvent, keyLightAwaited, keyLightDueMs, keyLightUse, keyLitNow, markKeyLit, recordWrongPress, shouldLightKey, startKeyLightCounter, startKeyLightPlay } from './keyLightHint';
import { JUDGE_EVENT_VERSION, type WrongNoteJudged } from './types';

describe('key-light hint after N wrong presses', () => {
  it('with N = 0 the awaited key is lit at once, before any wrong press', () => {
    expect(shouldLightKey(startKeyLightCounter(), 0, 0)).toBe(true);
  });

  it('with N = 2 the key is lit only after the second wrong press on that note', () => {
    let counter = startKeyLightCounter();
    expect(shouldLightKey(counter, 2, 3)).toBe(false);
    counter = recordWrongPress(counter, 3);
    expect(shouldLightKey(counter, 2, 3)).toBe(false);
    counter = recordWrongPress(counter, 3);
    expect(shouldLightKey(counter, 2, 3)).toBe(true);
  });

  it('the count starts again on the next note', () => {
    let counter = startKeyLightCounter();
    counter = recordWrongPress(counter, 3);
    counter = recordWrongPress(counter, 3);
    expect(shouldLightKey(counter, 2, 4)).toBe(false);
    counter = recordWrongPress(counter, 4);
    expect(shouldLightKey(counter, 2, 4)).toBe(false);
    counter = recordWrongPress(counter, 4);
    expect(shouldLightKey(counter, 2, 4)).toBe(true);
  });

  it('a press on the next note does not light the key of the note before', () => {
    let counter = startKeyLightCounter();
    counter = recordWrongPress(counter, 3);
    counter = recordWrongPress(counter, 3);
    expect(shouldLightKey(counter, 2, 3)).toBe(true);
    counter = recordWrongPress(counter, 4);
    expect(shouldLightKey(counter, 2, 3)).toBe(false);
  });
});

describe('ft_Y_06 key lights through one play', () => {
  const wrong = (stepIndex: number): WrongNoteJudged => ({
    v: JUDGE_EVENT_VERSION, type: 'NoteJudged', verdict: 'wrong', timeMs: 0, midi: 61, expectedMidi: 60, reason: 'neighbour-key', direction: 'higher', stepIndex, bar: 1, hints: { noteNames: false, fingers: false },
  });
  const on = (afterWrong: number) => ({ enabled: true, afterWrong });

  it('ft_Y_06.AC1 with the option off no key is lit, however many wrong presses', () => {
    let play = startKeyLightPlay();
    for (let i = 0; i < 5; i++) play = keyLightAfterEvent(play, wrong(0));
    expect(keyLitNow(play, { enabled: false, afterWrong: 0 }, 0)).toBe(false);
    expect(keyLightUse(play, { enabled: false, afterWrong: 0 })).toBe('none');
  });

  it('ft_Y_06.AC1 with it on and N = 0 the awaited key is lit at once, and the play used a light from the start', () => {
    let play = startKeyLightPlay();
    expect(keyLitNow(play, on(0), 0)).toBe(true);
    play = markKeyLit(play);
    expect(keyLightUse(play, on(0))).toBe('atOnce');
  });

  it('ft_Y_06.AC2 with N = 2 the key is lit after the second wrong press on the note, and the play used a late light', () => {
    let play = startKeyLightPlay();
    play = keyLightAfterEvent(play, wrong(4));
    expect(keyLitNow(play, on(2), 4)).toBe(false);
    play = keyLightAfterEvent(play, wrong(4));
    expect(keyLitNow(play, on(2), 4)).toBe(true);
    expect(keyLitNow(play, on(2), 5)).toBe(false);
    play = markKeyLit(play);
    expect(keyLightUse(play, on(2))).toBe('late');
  });

  it('ft_Y_06.AC2 a play where the key never had to be lit used no light', () => {
    let play = startKeyLightPlay();
    play = keyLightAfterEvent(play, wrong(1));
    expect(keyLitNow(play, on(2), 1)).toBe(false);
    expect(keyLightUse(play, on(2))).toBe('none');
  });
});

// Covers ft_Y_06.AC15 (a young player's key lights after a wait, or after the wrong presses, whichever comes first).
describe('key light after a wait (ft_Y_06 rule 12)', () => {
  const settings = { enabled: true, afterWrong: 2, afterSeconds: 5 };

  it('ft_Y_06.AC15 the awaited key lights once it has waited the seconds, not before', () => {
    const play = keyLightAwaited(startKeyLightPlay(), 0, 1000);
    expect(keyLitNow(play, settings, 0, 5999)).toBe(false);
    expect(keyLitNow(play, settings, 0, 6000)).toBe(true);
  });

  it('ft_Y_06.AC15 the wrong presses still light it first when they come before the wait is over', () => {
    let play = keyLightAwaited(startKeyLightPlay(), 0, 1000);
    play = { ...play, counter: recordWrongPress(recordWrongPress(play.counter, 0), 0) };
    expect(keyLitNow(play, settings, 0, 2000)).toBe(true);
  });

  it('ft_Y_06.AC15 the wait starts again when the next note is awaited', () => {
    let play = keyLightAwaited(startKeyLightPlay(), 0, 1000);
    play = keyLightAwaited(play, 1, 7000);
    expect(keyLitNow(play, settings, 1, 11_999)).toBe(false);
    expect(keyLitNow(play, settings, 1, 12_000)).toBe(true);
  });

  it('the same step awaited again keeps the time it was first awaited', () => {
    let play = keyLightAwaited(startKeyLightPlay(), 0, 1000);
    play = keyLightAwaited(play, 0, 4000);
    expect(keyLitNow(play, settings, 0, 6000)).toBe(true);
  });

  it('without seconds, or without a time, the wait plays no part', () => {
    const play = keyLightAwaited(startKeyLightPlay(), 0, 0);
    expect(keyLitNow(play, { enabled: true, afterWrong: 2 }, 0, 60_000)).toBe(false);
    expect(keyLitNow(play, settings, 0)).toBe(false);
  });

  it('keyLightDueMs is when the wait ends, and null without a wait', () => {
    const play = keyLightAwaited(startKeyLightPlay(), 3, 2500);
    expect(keyLightDueMs(play, settings, 3)).toBe(7500);
    expect(keyLightDueMs(play, settings, 4)).toBeNull();
    expect(keyLightDueMs(play, { enabled: true, afterWrong: 2 }, 3)).toBeNull();
    expect(keyLightDueMs(play, { ...settings, enabled: false }, 3)).toBeNull();
  });

  it('a light after a wait costs as a late light (the student tried first)', () => {
    const play = markKeyLit(keyLightAwaited(startKeyLightPlay(), 0, 0));
    expect(keyLightUse(play, settings)).toBe('late');
    expect(keyLightUse(play, { enabled: true, afterWrong: 0, afterSeconds: 5 })).toBe('atOnce');
  });
});

describe('a wait after a held note', () => {
  it('ft_1_61.AC31 the wait before a light starts when the note before it is over', () => {
    const settings = { enabled: true, afterWrong: Number.POSITIVE_INFINITY, afterSeconds: 3 };
    const play = keyLightAwaited(startKeyLightPlay(), 1, 1000, 4000);
    expect(keyLightDueMs(play, settings, 1)).toBe(8000);
    expect(keyLitNow(play, settings, 1, 7999)).toBe(false);
    expect(keyLitNow(play, settings, 1, 8000)).toBe(true);
  });
});
