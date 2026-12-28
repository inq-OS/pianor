import { describe, expect, it } from 'vitest';
import { checkKey, EchoEar, lightKeys, likelyChannels, reviewWalk, setupOf, soundChannels, startWalk, walkOn, type SetupEvent, type SetupWalk } from './setupWalk';

const key = (midi: number): SetupEvent => ({ kind: 'key', midi });
const yes: SetupEvent = { kind: 'yes' };
const no: SetupEvent = { kind: 'no' };
const run = (walk: SetupWalk, ...events: SetupEvent[]) => events.reduce(walkOn, walk);
const start = startWalk({ canSend: true });

/** Answers the light questions as a piano that lights keys on `channel` from `velocity` up. */
function throughLights(walk: SetupWalk, channel: number, velocity = 1): SetupWalk {
  let now = run(walk, yes);
  if (now.lightVelocity < velocity) now = run(now, no);
  now = run(now, key(lightKeys(now).find((k) => k.channel === channel)!.midi));
  return run(now, key(checkKey(now)!));
}

describe('setting a piano up', () => {
  it('ft_1_89.AC1 an 88-key piano without lights that plays our notes and click', () => {
    expect(setupOf(run(start, key(21), key(108), no, yes, yes, no))).toEqual({ low: 21, high: 108, light: null, sound: { channel: 0 }, drums: true, delay: null });
  });

  it('ft_1_89.AC1 a keyboard with no output is asked only for its two end keys', () => {
    expect(setupOf(run(startWalk({ canSend: false }), key(48), key(72), no))).toEqual({ low: 48, high: 72, light: null, sound: null, drums: false, delay: null });
  });

  it('ft_1_89.AC1 a controller that stays silent on every channel leaves the sound to the computer', () => {
    expect(setupOf(run(start, key(48), key(72), no, no, no, no, no))).toMatchObject({ sound: null, drums: false });
  });

  it('ft_1_89.AC2 the highest key must lie above the lowest; a stray press asks again', () => {
    const walk = run(start, key(36), key(40));
    expect(walk).toMatchObject({ step: 'high', wrongKey: true });
    expect(run(walk, key(96))).toMatchObject({ step: 'hasLights', wrongKey: false });
    expect(run(walk, no)).toMatchObject({ step: 'low', low: null });
  });

  it('ft_1_89.AC2 ends that fit no keyboard are asked about, and may be kept or played again', () => {
    const walk = run(start, key(37), key(97));
    expect(walk.step).toBe('ends');
    expect(run(walk, yes).step).toBe('hasLights');
    expect(run(walk, no)).toMatchObject({ step: 'low', low: null, high: null });
  });

  it('ft_1_89.AC3 finds the light channel from the one lit key, whichever channel it is', () => {
    const at = run(start, key(36), key(96));
    for (const { channel } of lightKeys(at)) expect(throughLights(at, channel)).toMatchObject({ step: 'sound', light: { channel, velocity: 1 } });
    expect(new Set(lightKeys(at).map((k) => k.midi)).size).toBe(15);
    expect(lightKeys(at).every((k) => k.midi >= 36 && k.midi <= 96 && k.channel !== 9)).toBe(true);
  });

  it('ft_1_89.AC3 a piano that lights only louder notes is found on the second try, one that lights none has none', () => {
    const at = run(start, key(36), key(96));
    expect(throughLights(at, 3, 30).light).toEqual({ channel: 3, velocity: 30 });
    expect(run(at, yes, no, no)).toMatchObject({ step: 'sound', light: null });
  });

  it('ft_1_89.AC3 a key pressed at random is not believed: the second lit key must be played too', () => {
    const at = run(start, key(36), key(96), yes);
    const guessed = run(at, key(lightKeys(at)[4]!.midi));
    expect(guessed.step).toBe('lightsCheck');
    const wrong = run(guessed, key(checkKey(guessed)! + 2));
    expect(wrong).toMatchObject({ step: 'lights', light: null, wrongKey: true });
    expect(run(wrong, no)).toMatchObject({ step: 'lights', wrongKey: false, lightVelocity: 30 });
  });

  it('ft_1_89.AC3 a key that no light was tried on is told apart from the lit one', () => {
    const at = run(start, key(36), key(96), yes);
    expect(run(at, key(37))).toMatchObject({ step: 'lights', wrongKey: true });
    expect(run(at, key(37), key(lightKeys(at)[0]!.midi))).toMatchObject({ step: 'lightsCheck', wrongKey: false });
  });

  it('ft_1_89.AC3 the game never sounds its notes on the channel that lights keys', () => {
    expect(soundChannels(throughLights(run(start, key(36), key(96)), 0))).toEqual([1, 3]);
  });

  it('ft_1_89.AC3 an EZ-220 whose player saw no light still gets no notes on the channel that lights its keys', () => {
    expect(likelyChannels({ name: 'Digital Keyboard', manufacturer: 'Yamaha Corp.', lightChannel: 0 })).toEqual([1, 3]);
  });

  it('ft_1_89.AC4 a piano that sends our notes back gets nothing sent', () => {
    expect(setupOf(run(start, key(21), key(108), no, { kind: 'echo' }))).toEqual({ low: 21, high: 108, light: null, sound: null, drums: false, delay: null });
  });

  it('ft_1_89.AC4 tells our notes coming back from keys pressed', () => {
    const ear = new EchoEar();
    ear.note(60, 1000);
    ear.note(64, 1300);
    expect(ear.heard(60, 900)).toBe(false);
    expect(ear.heard(60, 1010)).toBe(true);
    expect(ear.heard(60, 1020)).toBe(false);
    expect(ear.proven).toBe(false);
    expect(ear.heard(64, 1600)).toBe(false);
    ear.note(64, 2000);
    expect(ear.heard(64, 2004)).toBe(true);
    // a student playing along may hit two notes in time
    expect(ear.proven).toBe(false);
    ear.note(67, 2300);
    expect(ear.heard(67, 2303)).toBe(true);
    expect(ear.proven).toBe(true);
    // the clock read twice can put an echo a little before its note, but not far
    ear.note(69, 3000);
    expect(ear.heard(69, 2975)).toBe(false);
    expect(ear.heard(69, 2985)).toBe(true);
  });

  it('ft_1_89.AC8 the tap test keeps the delay with the click it was played along with, and asks again after uneven taps', () => {
    const drums = run(start, key(21), key(108), no, yes, yes);
    expect(drums.step).toBe('tap');
    const uneven = run(drums, { kind: 'taps', lateMs: null });
    expect(uneven).toMatchObject({ step: 'tap', wrongKey: true });
    expect(setupOf(run(uneven, { kind: 'taps', lateMs: 24 }))?.delay).toEqual({ click: 'piano', lateMs: 24 });
    const silent = run(start, key(21), key(108), no, yes, no);
    expect(setupOf(run(silent, { kind: 'taps', lateMs: 84 }))?.delay).toEqual({ click: 'computer', lateMs: 84 });
  });

  it('ft_1_89.AC8 a piano set up before opens at its review, and its tap test can be done again alone', () => {
    const found = { low: 36, high: 96, light: { channel: 0, velocity: 1 }, sound: { channel: 1 }, drums: true, delay: { click: 'piano' as const, lateMs: 30 } };
    const review = reviewWalk({ canSend: true }, found);
    expect(setupOf(review)).toEqual(found);
    const again = run(review, { kind: 'tapAgain' });
    expect(setupOf(run(again, no))).toEqual(found);
    expect(setupOf(run(again, { kind: 'taps', lateMs: 41 }))?.delay?.lateMs).toBe(41);
    expect(run(start, { kind: 'tapAgain' })).toBe(start);
  });

  it('ft_1_89.AC1 tries a Roland on its own channel first', () => {
    expect(likelyChannels({ name: 'Roland Digital Piano', manufacturer: 'Roland' })[0]).toBe(3);
    expect(likelyChannels({ name: 'FP-10', manufacturer: '' })[0]).toBe(3);
    expect(likelyChannels({ name: 'CASIO USB-MIDI', manufacturer: 'CASIO' })[0]).toBe(0);
  });
});
