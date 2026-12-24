import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import type { PianoSetup } from '../../core/piano/pianoSetup';
import type { NoteJudged } from '../../core/judge/types';
import { PIANO_SHIFT } from '../../core/piano/shiftWatch';
import { PIANO_KEYS } from '../../core/piano/standIn';
import { CLICK_FROM, keyArrivedAt, keysLateMs, midiKeyTime, MIDI_LATENCY, PIANO_DELAY } from '../../core/transport/latency';
import { EZ220_PROFILE, UNKNOWN_PROFILE } from './keyboardProfiles';
import { PianoSetupRecord, profileOfSetup, type PlayedKeyboard, type PortName } from './PianoSetups';

const SYNTH: PortName = { name: 'Some Synth', manufacturer: 'Maker' };
const SETUP: PianoSetup = { low: 21, high: 108, light: { channel: 3, velocity: 30 }, sound: { channel: 0 }, drums: true, delay: null };

function played(port: PortName | null) {
  const sent: number[][] = [];
  let refreshed = 0;
  const keyboard: PlayedKeyboard = { port: () => port, output: () => ({ send: (d) => sent.push(d) }), refresh: () => { refreshed += 1; }, onChange: () => () => undefined };
  return { keyboard, sent, refreshed: () => refreshed };
}

describe('the pianos set up on this computer', () => {
  it('ft_1_89.AC5 plays by what was found, at once and after a restart', async () => {
    const store = new MemoryStore();
    const record = new PianoSetupRecord();
    const { keyboard, refreshed } = played(SYNTH);
    record.follow(keyboard);
    await record.load(store);
    expect(record.profileOf(SYNTH)).toBe(UNKNOWN_PROFILE);
    const before = refreshed();
    await record.save(record.attached()!.key, SETUP);
    expect(refreshed()).toBe(before + 1);
    const again = new PianoSetupRecord();
    await again.load(store);
    for (const r of [record, again]) {
      expect(r.profileOf(SYNTH)).toMatchObject({ known: true, lightsKeys: true, light: { channel: 3, velocity: 30 }, soundChannel: 0, voice: null, drumChannel: 9, autoSound: true });
      expect(r.profileOf({ name: 'Another', manufacturer: 'Maker' })).toBe(UNKNOWN_PROFILE);
    }
  });

  it('ft_1_89.AC6 offers the setup for a piano it does not know, never for an EZ-220 in any socket, and not after "not now" until the next start', async () => {
    const offer = async (port: PortName | null, store = new MemoryStore()) => {
      const record = new PianoSetupRecord();
      record.follow(played(port).keyboard);
      await record.load(store);
      return { record, store };
    };
    expect((await offer({ name: 'Digital Keyboard', manufacturer: 'Yamaha Corp.' })).record.attached()?.offer).toBe(false);
    expect((await offer({ name: '2- Digital Keyboard', manufacturer: 'Yamaha Corp.' })).record.attached()?.offer).toBe(false);
    expect((await offer(null)).record.attached()).toBeNull();
    const { record, store } = await offer(SYNTH);
    expect(record.attached()?.offer).toBe(true);
    record.notNow(record.attached()!.key);
    expect(record.attached()?.offer).toBe(false);
    expect((await offer(SYNTH, store)).record.attached()?.offer).toBe(true);
  });

  it('ft_1_89.AC6 an EZ-220 keeps its own profile, voice included, until somebody sets it up', () => {
    const record = new PianoSetupRecord();
    expect(record.profileOf({ name: 'Digital Keyboard', manufacturer: 'Yamaha Corp.' })).toBe(EZ220_PROFILE);
    const same: PianoSetup = { low: 36, high: 96, light: { channel: 0, velocity: 1 }, sound: { channel: 1 }, drums: true, delay: null };
    expect(profileOfSetup(same, EZ220_PROFILE)).toEqual(EZ220_PROFILE);
  });

  it('ft_1_90 rule 13: the end keys are those found in the setup, an EZ-220 by its name, and nobody\'s guess', async () => {
    const keysOf = async (port: PortName | null, setup?: PianoSetup) => {
      const record = new PianoSetupRecord();
      record.follow(played(port).keyboard);
      await record.load(new MemoryStore());
      if (setup) await record.save(record.attached()!.key, setup);
      return record.keys();
    };
    expect(await keysOf({ name: 'Digital Keyboard', manufacturer: 'Yamaha Corp.' })).toEqual({ low: 36, high: 96 });
    expect(await keysOf(SYNTH, SETUP)).toEqual({ low: 21, high: 108 });
    expect(await keysOf(SYNTH)).toBeNull();
    expect(await keysOf(null)).toBeNull();
  });

  it('ft_1_89.AC4 a piano that gave no sound gets no notes and no click by itself', () => {
    expect(profileOfSetup({ ...SETUP, light: null, sound: null, drums: false }, EZ220_PROFILE)).toMatchObject({ lightsKeys: false, light: null, drumChannel: null, autoSound: false, voice: null });
  });

  it('ft_1_89.AC3 the game\'s notes never go to the light channel, even on a piano that gave no sound', () => {
    for (const channel of [0, 1, 3]) {
      const profile = profileOfSetup({ ...SETUP, light: { channel, velocity: 1 }, sound: null }, UNKNOWN_PROFILE);
      expect(profile.soundChannel).not.toBe(channel);
      expect(profile.autoSound).toBe(false);
    }
  });

  it('ft_1_89.AC3 the band keeps the voices known by the name, unless one of them would light keys or the piano gave no sound', () => {
    const own: PianoSetup = { low: 36, high: 96, light: { channel: 0, velocity: 1 }, sound: { channel: 1 }, drums: true, delay: null };
    expect(profileOfSetup(own, EZ220_PROFILE).band).toEqual(EZ220_PROFILE.band);
    expect(profileOfSetup({ ...own, light: { channel: 3, velocity: 1 } }, EZ220_PROFILE).band).toBeNull();
    // the band would change the voice of the game's own notes
    expect(profileOfSetup({ ...own, sound: { channel: 3 } }, EZ220_PROFILE).band).toBeNull();
    expect(profileOfSetup({ ...own, sound: null }, EZ220_PROFILE).band).toBeNull();
    expect(profileOfSetup(SETUP, UNKNOWN_PROFILE).band).toBeNull();
  });

  it('ft_1_89.AC5 a record that cannot be read is not written over', async () => {
    const store = new MemoryStore();
    const read = store.get.bind(store);
    store.get = () => Promise.reject(new Error('busy'));
    const record = new PianoSetupRecord();
    record.follow(played(SYNTH).keyboard);
    await record.load(store);
    expect(record.attached()?.offer).toBe(false);
    await expect(record.save('maker|some synth', SETUP)).rejects.toThrow();
    store.get = read;
    expect(await store.get('pianor-admin/pianos')).toBeNull();
  });

  it('ft_1_89.AC1 a screen opened before the browser allowed MIDI hears of the piano', () => {
    const record = new PianoSetupRecord();
    let told = 0;
    record.onChange(() => { told += 1; });
    record.follow(played(SYNTH).keyboard);
    expect(told).toBe(1);
  });

  it('ft_1_89.AC8 the delay measured on a piano comes off its keys only, and only while the click sounds where it was measured', async () => {
    const store = new MemoryStore();
    let port: PortName | null = SYNTH;
    let changed = () => undefined as void;
    const record = new PianoSetupRecord();
    record.follow({ port: () => port, output: () => null, refresh: () => changed(), onChange: (listener) => { changed = listener; return () => undefined; } });
    try {
      MIDI_LATENCY.lateMs = 10;
      await record.load(store);
      expect(keysLateMs()).toBe(10);
      await record.save(record.attached()!.key, { ...SETUP, delay: { click: 'computer', lateMs: 84 } });
      expect(keysLateMs()).toBe(84);
      expect(PIANO_KEYS.now).toEqual({ low: SETUP.low, high: SETUP.high });
      // a second tap test measures the whole delay again, not what is left of it
      expect(keyArrivedAt(midiKeyTime(1000, false), false)).toBe(1000);
      expect(keyArrivedAt(midiKeyTime(1000, true), true)).toBe(1000);
      CLICK_FROM.keyboard = true;
      expect(keysLateMs()).toBe(0);
      CLICK_FROM.keyboard = false;
      // what was noticed of its Transpose stays while it is attached, and goes with it (AC11)
      [60, 62, 64, 65, 67].forEach((note, stepIndex) => PIANO_SHIFT.judged({ type: 'NoteJudged', verdict: 'wrong', midi: note + 1, stepIndex } as NoteJudged, note, 'a'));
      changed();
      expect(PIANO_SHIFT.shift).toBe(1);
      port = { name: 'Another', manufacturer: 'Maker' };
      changed();
      expect(PIANO_SHIFT.shift).toBe(0);
      expect(PIANO_KEYS.now).toBeNull();
      expect(keysLateMs()).toBe(10);
      port = SYNTH;
      changed();
      expect(keysLateMs()).toBe(84);
    } finally {
      MIDI_LATENCY.lateMs = 0;
      CLICK_FROM.keyboard = false;
      PIANO_KEYS.now = null;
      Object.assign(PIANO_DELAY, { keyboardClick: null, computerClick: null });
    }
  });

  it('ft_1_89.AC5 a save the browser refuses changes nothing', async () => {
    const store = new MemoryStore();
    const record = new PianoSetupRecord();
    record.follow(played(SYNTH).keyboard);
    await record.load(store);
    store.set = () => Promise.reject(new Error('full'));
    await expect(record.save('maker|some synth', SETUP)).rejects.toThrow('full');
    expect(record.profileOf(SYNTH)).toBe(UNKNOWN_PROFILE);
  });
});
