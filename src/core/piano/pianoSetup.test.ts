import { describe, expect, it } from 'vitest';
import { NO_PIANOS, parsePianoSetups, pianoKey, readEnds, serializePianoSetups, withPiano, type PianoSetup } from './pianoSetup';

const SETUP: PianoSetup = { low: 21, high: 108, light: null, sound: { channel: 3 }, drums: true, delay: null };

describe('the pianos set up on this computer', () => {
  it('ft_1_89.AC5 reads back what it wrote', () => {
    const setups = withPiano(NO_PIANOS, 'roland|fp-30x', SETUP);
    expect(parsePianoSetups(serializePianoSetups(setups))).toEqual(setups);
  });

  it('ft_1_89.AC5 reads a broken or unknown record as empty, and leaves out a broken piano alone', () => {
    for (const raw of [null, '{', '{"schemaVersion":9,"pianos":{}}', '[]']) expect(parsePianoSetups(raw)).toEqual(NO_PIANOS);
    const raw = JSON.stringify({ schemaVersion: 1, pianos: { good: SETUP, bad: { ...SETUP, sound: { channel: 16 } }, upsideDown: { ...SETUP, low: 108, high: 21 },
      givesAnswersAway: { ...SETUP, light: { channel: 3, velocity: 1 } }, lightsOnDrums: { ...SETUP, light: { channel: 9, velocity: 1 } } } });
    expect(Object.keys(parsePianoSetups(raw).pianos)).toEqual(['good']);
  });

  it('ft_1_89.AC5 a setup kept before there was a tap test reads as not measured', () => {
    const { delay, ...before } = SETUP;
    expect(delay).toBeNull();
    expect(parsePianoSetups(JSON.stringify({ schemaVersion: 1, pianos: { old: before } })).pianos).toEqual({ old: SETUP });
  });

  it('ft_1_89.AC5 knows a piano again in another USB socket', () => {
    expect(pianoKey({ name: '2- Roland Digital Piano', manufacturer: 'Roland' })).toBe(pianoKey({ name: 'Roland Digital Piano', manufacturer: 'Roland ' }));
    expect(pianoKey({ name: 'Digital Piano', manufacturer: 'Yamaha' })).not.toBe(pianoKey({ name: 'Digital Piano', manufacturer: 'Casio' }));
  });
});

describe('what the two end keys say', () => {
  it.each([[21, 108, 88], [36, 96, 61], [28, 103, 76], [28, 100, 73], [48, 72, 25], [36, 84, 49]])('ft_1_89.AC2 keys %i to %i are a %i-key piano as built', (low, high, keys) => {
    expect(readEnds(low, high)).toEqual({ keys, odd: false, shift: 0 });
  });

  it('ft_1_89.AC2 finds a transpose or octave button left on', () => {
    expect(readEnds(37, 97).shift).toBe(1);
    expect(readEnds(48, 108).shift).toBe(12);
    expect(readEnds(19, 106).shift).toBe(-2);
    expect(readEnds(49, 73).shift).toBe(1);
  });

  it('ft_1_89.AC2 lets a small keyboard stand on any octave: its octave buttons are there to be used', () => {
    expect(readEnds(36, 60).shift).toBe(0);
    expect(readEnds(60, 84).shift).toBe(0);
  });

  it('ft_1_89.AC2 calls a size no keyboard has odd', () => {
    expect(readEnds(36, 95)).toEqual({ keys: 60, odd: true, shift: 0 });
  });
});
