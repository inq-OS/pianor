import type { KeyValueStore } from '../../core/progression';
import { DELAY_RUNS_KEY, parseDelayRuns, serializeDelayRuns, type DelayRun } from '../../core/timing/delays';
import { parseLogSession, serializeLogSession } from '../../core/timing/logFile';
import type { LogSession } from '../../core/timing/midiLog';

/** Key of the MIDI timing log's switch (ft_Y_27 rule 1): on unless it holds '0'. Own key, like the drafts switch. */
export const MIDI_LOG_ON_KEY = 'pianor-admin/midi-log-on';

/** Where each saved session lies, under its start time, so the keys sort oldest first. */
export const MIDI_LOG_PREFIX = 'pianor-admin/midi-log/';

/** Sessions kept: older ones are deleted as new ones are saved (many passes of a piece and the screens around them, a few MB). */
export const KEPT_SESSIONS = 30;

/**
 * The MIDI timing log and the delay tests' results on this device (ft_Y_27): outside every profile (`pianor-admin/`), so
 * they never move with a player's saves. A read that fails means none.
 */
export interface TimingStore {
  logOn(): Promise<boolean>;
  setLogOn(on: boolean): Promise<void>;
  saveSession(session: LogSession): Promise<void>;
  sessions(): Promise<LogSession[]>;
  clearSessions(): Promise<void>;
  runs(): Promise<DelayRun[]>;
  addRun(run: DelayRun): Promise<void>;
}

const sessionKey = (session: LogSession, n: number) => `${MIDI_LOG_PREFIX}${String(Math.max(0, Math.floor(session.startedAt))).padStart(15, '0')}-${n}`;

export function createTimingStore(store: KeyValueStore): TimingStore {
  const keys = async () => (await store.keys(MIDI_LOG_PREFIX).catch(() => [])).sort();
  let saved = 0;
  return {
    logOn: async () => (await store.get(MIDI_LOG_ON_KEY).catch(() => null)) !== '0',
    setLogOn: async (on) => {
      if (on) await store.remove(MIDI_LOG_ON_KEY);
      else await store.set(MIDI_LOG_ON_KEY, '0');
    },
    saveSession: async (session) => {
      await store.set(sessionKey(session, saved++), serializeLogSession(session));
      const all = await keys();
      for (const key of all.slice(0, Math.max(0, all.length - KEPT_SESSIONS))) await store.remove(key);
    },
    sessions: async () => {
      const out: LogSession[] = [];
      for (const key of await keys()) {
        const session = parseLogSession(await store.get(key).catch(() => null));
        if (session) out.push(session);
      }
      return out;
    },
    clearSessions: async () => {
      for (const key of await keys()) await store.remove(key);
    },
    runs: async () => parseDelayRuns(await store.get(DELAY_RUNS_KEY).catch(() => null)),
    addRun: async (run) => {
      const runs = parseDelayRuns(await store.get(DELAY_RUNS_KEY).catch(() => null));
      await store.set(DELAY_RUNS_KEY, serializeDelayRuns([...runs, run]));
    },
  };
}
