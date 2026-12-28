import type { DayString } from '../../core/contracts';
import type { KeyValueStore } from '../../core/progression';
import { DEFAULT_TEACHER_RECORD, TEACHER_RECORD_KEY } from '../../core/admin/teacherRecord';
import { CONTACT_KEY, parseContact, serializeContact } from '../../core/report/contact';
import { createPasswordLock, type RenewableLock } from '../admin/passwordLock';
import { createHomeClient, type Fetch, type HomeClient } from '../home/homeClient';
import type { LessonSource } from '../../core/lessons/source';
import type { Plan, PlanRefs } from '../../core/plans/plan';
import { canGive } from '../../core/studio/planBoard';
import { readStudio } from '../../core/studio/studioStore';
import { lessonFor } from '../../core/studio/variants';

/** Where an older Pianor kept the last pairing key; it is removed, as the laptop keeps no key (SEC-11). */
export const HOME_KEY_KEY = 'pianor-teacher/home-key';

/**
 * What the teacher's screen needs besides the players' saves (ft_1_26): her own password (d140). The curricula are each
 * player's `curriculum` save document, through `ProfileService` (d136). Scenes get only this.
 */
export interface TeacherDesk {
  readonly lock: RenewableLock;
  /** Errands from home (ft_Y_17): the game's calls to its own server. */
  readonly home: HomeClient;
  /**
   * The lessons the teacher wrote in the studio (ft_1_43), read fresh from the studio document at each call, so a lesson
   * written in the studio's tab is there without a reload; none when the document cannot be read.
   * For `player`, each as that player gets it (core_17 rule 4): their version, nothing in it that is the teacher's alone.
   */
  lessons(player?: string): Promise<readonly LessonSource[]>;
  /**
   * The plans the teacher wrote on the studio's plans desk (ft_1_43 rule 5) that can be given, read fresh as the lessons are:
   * one still missing something, or naming a lesson, a piece or a test not in `known`, is left out.
   */
  plans(known: PlanRefs): Promise<readonly Plan[]>;
  /** The developer's mail address typed on this device (ft_1_26.AC6), never in the repository (d140); null when none is kept. */
  contact(): Promise<string | null>;
  /** Keeps the address, or forgets it when null; false when the store refused. */
  keepContact(address: string | null): Promise<boolean>;
}

/** The teacher's desk on the device's store, where her password record is kept (d140). `now` is the clock, for tests. */
export function createTeacherDesk(store: KeyValueStore, now?: () => number, fetch?: Fetch): TeacherDesk {
  void store.remove(HOME_KEY_KEY).catch(() => undefined);
  return {
    lock: createPasswordLock(store, TEACHER_RECORD_KEY, DEFAULT_TEACHER_RECORD, now),
    home: createHomeClient({ kind: 'game' }, fetch),
    lessons: async (player) => {
      const read = await readStudio(store).catch(() => null);
      if (!read?.ok) return [];
      return read.studio.lessons.map((l) => (player === undefined ? l.source : lessonFor(read.studio, l.source.id, player) ?? l.source));
    },
    plans: async (known) => {
      const read = await readStudio(store).catch(() => null);
      if (!read?.ok) return [];
      const lessons = known.lessons && new Set([...known.lessons, ...read.studio.lessons.map((l) => l.source.id)]);
      return (read.studio.plans ?? []).filter((plan) => canGive(plan, { ...known, ...(known.lessons ? { cards: known.lessons } : {}), ...(lessons ? { lessons } : {}) }));
    },
    contact: () => store.get(CONTACT_KEY).catch(() => null).then(parseContact),
    keepContact: (address) => (address === null ? store.remove(CONTACT_KEY) : store.set(CONTACT_KEY, serializeContact(address))).then(() => true).catch(() => false),
  };
}

/** The local calendar day of `date`, as a `DayString` ('YYYY-MM-DD'). */
export function dayString(date: Date): DayString {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
