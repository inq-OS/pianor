/**
 * The day the student's whole band plays on the plaza (ft_1_82 rule 19): once a week every musician they have won stands there.
 * Pure.
 */
import { bandMembers } from '../band/persuade';
import type { CharacterId, DayString, SceneId } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import { castSettingOf, mayComeOn } from './cast';
import { windowsToday } from './castHours';
import { mayStandIn, type Roamer } from './haunts';
import type { PresenceRules } from './presenceRules';
import { weekdayOf } from './teacher';
import type { WorldState } from './worldState';

/** `AX-3 provisional:` the scene, its weekday (0 Sunday to 6 Saturday), how many make a fair, how many tunes the band plays before a quiet one, and how loud beside its parts in the student's room. */
export const FAIR_RULES = { scene: 'plaza' as SceneId, weekday: 6, least: 2, row: 3, level: 0.9 } as const;

/** What the band is called among those Kiur tells of. */
export const FAIR_BAND: CharacterId = 'band';

/**
 * Who plays on the plaza on `day`; nobody on any other day, or with too few. One won that same day comes the next time, so nobody
 * moves while the student is on the island (ft_1_25.AC8), and one the teacher keeps away that day stays away,
 * as does one whose hours never meet another's, or one of the `characters` who never leaves another scene (the oak spirit its tree). A lost tug keeps nobody from it: who was won stays won (ft_1_83 rule 5).
 */
export function fairGoers(
  { world, curriculum, day, openScenes, characters }: { readonly world: Pick<WorldState, 'band'>; readonly curriculum: Curriculum; readonly day: DayString; readonly openScenes?: readonly { readonly id: SceneId }[] | undefined; readonly characters?: Iterable<Roamer & { readonly id: CharacterId }> },
  rules: Pick<PresenceRules, 'appearChance'>,
): readonly CharacterId[] {
  if (weekdayOf(day) !== FAIR_RULES.weekday || (openScenes && !openScenes.some((s) => s.id === FAIR_RULES.scene))) return [];
  const rooted = new Set([...characters ?? []].filter((c) => !mayStandIn(c, FAIR_RULES.scene)).map((c) => c.id));
  const free = bandMembers(world).flatMap(({ character, joinedOn }) => {
    const cast = castSettingOf(curriculum, character, rules);
    return !rooted.has(character) && joinedOn < day && cast.chance > 0 && mayComeOn(cast, day) ? [{ character, hours: windowsToday(cast, character, day) }] : [];
  });
  const come = free.filter((a) => free.some((b) => a !== b && a.hours.some((x) => b.hours.some((y) => x.from < y.to && y.from < x.to))));
  return come.length >= FAIR_RULES.least ? come.map((m) => m.character) : [];
}
