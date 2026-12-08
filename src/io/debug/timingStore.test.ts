import { describe, expect, it } from 'vitest';
import { MidiTimingLog } from '../../core/timing/midiLog';
import { MemoryStore } from '../storage/MemoryStore';
import { createTimingStore, KEPT_SESSIONS, MIDI_LOG_ON_KEY } from './timingStore';

function session(startedAt: number) {
  const log = new MidiTimingLog(8, () => startedAt);
  log.enable();
  log.begin(`piece-${startedAt}`);
  log.midi(0x90, 60, 70, 1, 2, 3);
  return log.end()!;
}

describe('the timing store', () => {
  it('ft_Y_27.AC10 the log is on until the switch turns it off, and the switch is its own key', async () => {
    const store = new MemoryStore();
    const timing = createTimingStore(store);
    expect(await timing.logOn()).toBe(true);
    await timing.setLogOn(false);
    expect(await store.get(MIDI_LOG_ON_KEY)).toBe('0');
    expect(await timing.logOn()).toBe(false);
    await timing.setLogOn(true);
    expect(await store.get(MIDI_LOG_ON_KEY)).toBeNull();
    expect(await timing.logOn()).toBe(true);
  });

  it('ft_Y_27.AC2 keeps the newest sessions, oldest first, and clears them', async () => {
    const timing = createTimingStore(new MemoryStore());
    expect(KEPT_SESSIONS).toBe(30);
    for (let i = 1; i <= KEPT_SESSIONS + 3; i++) await timing.saveSession(session(i * 1000));
    const kept = await timing.sessions();
    expect(kept).toHaveLength(KEPT_SESSIONS);
    expect(kept[0]!.label).toBe('piece-4000');
    expect(kept.at(-1)!.label).toBe(`piece-${(KEPT_SESSIONS + 3) * 1000}`);
    await timing.clearSessions();
    expect(await timing.sessions()).toEqual([]);
  });

  it('ft_Y_27.AC6 keeps the delay results on this device', async () => {
    const timing = createTimingStore(new MemoryStore());
    expect(await timing.runs()).toEqual([]);
    await timing.addRun({ kind: 'speakers', valueMs: 55, spreadMs: 1, found: 20, tried: 20, at: 1 });
    await timing.addRun({ kind: 'keyIn', valueMs: -20, spreadMs: 2, found: 18, tried: 20, at: 2 });
    expect((await timing.runs()).map((r) => r.kind)).toEqual(['speakers', 'keyIn']);
  });
});
