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

/** Changes each student's curriculum; `failed` are those whose curriculum could not be read or kept, the others are done. */
export async function changeCurricula(saves: Saves, players: readonly string[], change: (curriculum: Curriculum, player: string) => Curriculum): Promise<{ done: Giving[]; failed: string[] }> {
  const done: Giving[] = [], failed: string[] = [];
  for (const player of players) {
    const before = await curriculumOf(saves, player);
    const kept = before !== null && await write(saves, player, change(before, player));
    // as the store gives it back, so that undoing can tell whether it was changed since
    const after = kept ? await curriculumOf(saves, player) : null;
    if (before && after) done.push({ player, before, after }); else failed.push(player);
  }
  return { done, failed };
}

/** Puts back what a change left (`back`) or makes it again; a student whose curriculum was changed elsewhere since is left as they are, and named. */
export async function turnGiving(saves: Saves, givings: readonly Giving[], back: boolean): Promise<string[]> {
  const left: string[] = [];
  for (const { player, before, after } of givings) {
    const [from, to] = back ? [after, before] : [before, after];
    if (JSON.stringify(await curriculumOf(saves, player)) !== JSON.stringify(from) || !(await write(saves, player, to))) left.push(player);
  }
  return left;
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
