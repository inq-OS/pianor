import type { DayString } from '../../core/contracts';
import type { KeyValueStore } from '../../core/progression';
import { DEFAULT_TEACHER_RECORD, TEACHER_RECORD_KEY } from '../../core/admin/teacherRecord';
import { parseAdminRecord } from '../../core/admin/adminRecord';
import { helperMayTurnOn } from '../../core/errands/homeFile';
import { createPasswordLock, type PasswordLock } from '../admin/passwordLock';
import { sha256Hex } from '../admin/sha256';
import { createHomeClient, type Fetch, type HomeClient } from '../home/homeClient';

/** Where the last pairing key is kept on this device, so the teacher's screen can open the parent's page here too (ft_Y_17). */
export const HOME_KEY_KEY = 'pianor-teacher/home-key';

/**
 * What the teacher's screen needs besides the players' saves (ft_1_26, WP-14): her own password (d140). The curricula are each
 * player's `curriculum` save document, through `ProfileService` (d136). Scenes get only this.
 */
export interface TeacherDesk {
  readonly lock: PasswordLock;
  /** Errands from home (ft_Y_17): the game's calls to its own server. */
  readonly home: HomeClient;
  /** Whether the helper may be turned on: the teacher's password is not the public default (Security). */
  helperMayTurnOn(): Promise<boolean>;
  /** The last pairing key made on this device, or null. */
  homeKey(): Promise<string | null>;
  setHomeKey(key: string): Promise<void>;
}

/** The teacher's desk on the device's store, where her password record is kept (d140). `now` is the clock, for tests. */
export function createTeacherDesk(store: KeyValueStore, now?: () => number, fetch?: Fetch): TeacherDesk {
  return {
    lock: createPasswordLock(store, TEACHER_RECORD_KEY, DEFAULT_TEACHER_RECORD, now),
    home: createHomeClient({ kind: 'game' }, fetch),
    helperMayTurnOn: async () => {
      const text = await store.get(TEACHER_RECORD_KEY).catch(() => null);
      return helperMayTurnOn(parseAdminRecord(text, DEFAULT_TEACHER_RECORD), sha256Hex);
    },
    homeKey: () => store.get(HOME_KEY_KEY).catch(() => null),
    setHomeKey: (key) => store.set(HOME_KEY_KEY, key),
  };
}

/** The local calendar day of `date`, as a `DayString` ('YYYY-MM-DD'). */
export function dayString(date: Date): DayString {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
