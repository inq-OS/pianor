import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import type { PianoSetup } from '../../core/piano/pianoSetup';
import { EZ220_PROFILE, UNKNOWN_PROFILE } from './keyboardProfiles';
import { PianoSetupRecord, profileOfSetup, type PlayedKeyboard, type PortName } from './PianoSetups';

const SYNTH: PortName = { name: 'Some Synth', manufacturer: 'Maker' };
const SETUP: PianoSetup = { low: 21, high: 108, light: { channel: 3, velocity: 30 }, sound: { channel: 0 }, drums: true };

function played(port: PortName | null) {
  const sent: number[][] = [];
  let refreshed = 0;
  const keyboard: PlayedKeyboard = { port: () => port, output: () => ({ send: (d) => sent.push(d) }), refresh: () => { refreshed += 1; }, onChange: () => () => undefined };
  return { keyboard, sent, refreshed: () => refreshed };
}

describe('the pianos set up on this computer', () => {
  it('ft_1_88.AC5 plays by what was found, at once and after a restart', async () => {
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

  it('ft_1_88.AC6 offers the setup for a piano it does not know, never for an EZ-220, and not after "not now"', async () => {
    const offer = async (port: PortName | null, store = new MemoryStore()) => {
      const record = new PianoSetupRecord();
      record.follow(played(port).keyboard);
      await record.load(store);
      return { record, store };
    };
    expect((await offer({ name: 'Digital Keyboard', manufacturer: 'Yamaha Corp.' })).record.attached()?.offer).toBe(false);
    expect((await offer(null)).record.attached()).toBeNull();
    const { record, store } = await offer(SYNTH);
    expect(record.attached()?.offer).toBe(true);
    await record.later(record.attached()!.key);
    expect(record.attached()?.offer).toBe(false);
    expect((await offer(SYNTH, store)).record.attached()?.offer).toBe(false);
  });

  it('ft_1_88.AC6 an EZ-220 keeps its own profile, voice included, until somebody sets it up', () => {
    const record = new PianoSetupRecord();
    expect(record.profileOf({ name: 'Digital Keyboard', manufacturer: 'Yamaha Corp.' })).toBe(EZ220_PROFILE);
    const same: PianoSetup = { low: 36, high: 96, light: { channel: 0, velocity: 1 }, sound: { channel: 1 }, drums: true };
    expect(profileOfSetup(same, EZ220_PROFILE)).toEqual(EZ220_PROFILE);
  });

  it('ft_1_88.AC4 a piano that gave no sound gets no notes and no click by itself', () => {
    expect(profileOfSetup({ ...SETUP, light: null, sound: null, drums: false }, EZ220_PROFILE)).toMatchObject({ lightsKeys: false, light: null, drumChannel: null, autoSound: false, voice: null });
  });

  it('ft_1_88.AC5 a save the browser refuses changes nothing', async () => {
    const store = new MemoryStore();
    const record = new PianoSetupRecord();
    record.follow(played(SYNTH).keyboard);
    await record.load(store);
    store.set = () => Promise.reject(new Error('full'));
    await expect(record.save('maker|some synth', SETUP)).rejects.toThrow('full');
    expect(record.profileOf(SYNTH)).toBe(UNKNOWN_PROFILE);
  });
});
