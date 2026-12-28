/**
 * The students' saves as the students desk reads and changes them (ft_1_43 rule 6): their road's parts read from the store the
 * game keeps them in, and only the curriculum written, its own document, as the register's Plans page writes it from another
 * window (d159). Every change is made on the curriculum as it is in the store at that moment, and can be undone while nothing
 * else changed it since.
 */
import type { Curriculum } from '../core/curriculum/curriculum';
import { emptyKnowledge } from '../core/knowledge/knowledge';
import { DEFAULT_LEARN_SETTINGS } from '../core/learn/progress';
import type { ProfileRepository } from '../core/progression/repository';
import { readRoadInput, type RoadInput, type RoadSource } from '../game/road/roadData';
import { trainerRounds } from '../game/road/trainerRounds';

type Saves = Pick<ProfileRepository, 'load' | 'loadDocument' | 'saveDocument' | 'loadKnowledge' | 'exists'>;

/** One change of the students' curricula: each student's before and after. */
export interface Giving { readonly player: string; readonly before: Curriculum; readonly after: Curriculum }

const curriculumOf = async (saves: Saves, id: string): Promise<Curriculum | null> => {
  const read = await saves.loadDocument(id, 'curriculum').catch(() => null);
  return read?.ok ? read.value : null;
};

export function readStudent(saves: Saves, id: string, pieces: RoadSource['pieces']): Promise<RoadInput> {
  const profile = saves.load(id).then((read) => (read.ok ? read.profile : null)).catch(() => null);
  return readRoadInput({ pieces, profiles: {
    curriculumOf: (player) => curriculumOf(saves, player),
    knowledgeOf: (player) => saves.loadKnowledge(player).catch(() => emptyKnowledge()),
    practiceLogOf: async () => (await profile)?.practice ?? null,
    trainerRoundsOf: async () => trainerRounds(await profile),
    learnSettingsOf: async () => (await profile)?.settings.learn ?? DEFAULT_LEARN_SETTINGS,
  } }, id);
}

/** What became of each student: done, not changed (`same`: what was asked no longer fits what they hold), or not read or not kept (`failed`). */
export interface Changed { readonly done: Giving[]; readonly same: string[]; readonly failed: string[] }

/** Changes each student's curriculum as it is in the store now; a `change` that gives back the very same curriculum changes nothing. */
export async function changeCurricula(saves: Saves, players: readonly string[], change: (curriculum: Curriculum, player: string) => Curriculum): Promise<Changed> {
  const out: Changed = { done: [], same: [], failed: [] };
  for (const player of players) {
    try {
      const before = await curriculumOf(saves, player), next = before && change(before, player);
      if (before && next === before) { out.same.push(player); continue; }
      // as the store gives it back, so that undoing can tell whether it was changed since
      const after = next && await write(saves, player, next) ? await curriculumOf(saves, player) : null;
      if (before && after) out.done.push({ player, before, after }); else out.failed.push(player);
    } catch {
      out.failed.push(player);
    }
  }
  return out;
}

/** Puts back what a change left (`back`) or makes it again; a student whose curriculum was changed elsewhere since is left as they are (`same`). */
export async function turnGiving(saves: Saves, givings: readonly Giving[], back: boolean): Promise<Changed> {
  const out: Changed = { done: [], same: [], failed: [] };
  for (const giving of givings) {
    const [from, to] = back ? [giving.after, giving.before] : [giving.before, giving.after];
    const now = await curriculumOf(saves, giving.player);
    if (now && JSON.stringify(now) !== JSON.stringify(from)) out.same.push(giving.player);
    else if (now && await write(saves, giving.player, to)) out.done.push(giving);
    else out.failed.push(giving.player);
  }
  return out;
}

async function write(saves: Saves, player: string, curriculum: Curriculum): Promise<boolean> {
  try {
    if (!(await saves.exists(player))) return false;
    await saves.saveDocument(player, 'curriculum', curriculum);
    return true;
  } catch {
    return false;
  }
}
