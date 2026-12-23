import earLevelsJson from '../../../content/trainer/ear-levels.json';
import type { Chart } from '../../core/chart';
import { suggestOn } from '../../core/learn/progress';
import { nextRoad } from '../../core/plans/playerRoad';
import { exerciseToday, type SuggestedTrainer } from '../../core/suggest';
import type { StringKey } from '../../core/text/strings';
import { loadEarLevels } from '../../core/trainer/earLevels';
import { earLevelOf, earRowFor, earWorth, rowQuestions } from '../../core/trainer/earTrainer';
import { noteWorth } from '../../core/trainer/noteTrainer';
import { readingRange } from '../../core/trainer/readingRound';
import { sessionStart } from '../../core/trainer/session';
import { dayString } from '../../io/teacher/teacherDesk';
import type { GameContext } from '../context';
import type { Bitmap } from '../ui/pixel/bitmap';
import { earCard, noteCard } from '../ui/pixel/exerciseArt';
import { EAR_LADDER, READING_LADDERS } from '../profile/ladders';
import { loadRoad } from '../road/roadData';
import { demandOn, knownTo } from './suggestion';

type Context = Pick<GameContext, 'profiles' | 'pieces' | 'teacher'>;

const earRows = loadEarLevels(earLevelsJson).levels;
const topOf = (ladder: (typeof READING_LADDERS)[number]) => ({ id: ladder.id, top: ladder.levels.length });

/** The screen each suggested exercise opens, the name the stand gives it, and the card it has on the map. */
export const EXERCISE_SCREEN: Readonly<Record<SuggestedTrainer, { readonly scene: 'noteTrainer' | 'earTrainer'; readonly name: StringKey; readonly picture: () => Bitmap }>> = {
  note: { scene: 'noteTrainer', name: 'room.theory', picture: noteCard },
  ear: { scene: 'earTrainer', name: 'room.ear', picture: earCard },
};

/**
 * The exercise suggested to the active player today beside the piece they work on (core_26 rule 9), kept in their save; null
 * when no skill lags, when today's is done, when the teacher switched suggestions off, while a teacher's plan has a next step
 * and when the road cannot be read, as a plan may be on it.
 */
export async function readExercise(context: Context, inHand: Chart, now: Date = new Date()): Promise<SuggestedTrainer | null> {
  const { profiles, pieces } = context;
  const player = profiles.profile.id;
  if (!suggestOn(profiles.learnSettings)) return null;
  const roads = await loadRoad(context).then((r) => (r.unread ? null : r.roads)).catch(() => null);
  if (roads === null || nextRoad(roads) !== null || profiles.profile.id !== player) return null;
  const today = dayString(now), levels = profiles.ladderLevels;
  const played = pieces.list().map((p) => p.chart).filter((chart) => chart.id === inHand.id || knownTo(context, chart));
  // what the trainer holds where it opens for the student: the next reading level, the row of the ear level
  const worth = { note: () => noteWorth(readingRange(READING_LADDERS, levels)), ear: () => earWorth(rowQuestions(earRowFor(earRows, earLevelOf(profiles.earPoints).level))) };
  const found = exerciseToday({
    played: played.map(demandOn), levels, reading: READING_LADDERS.map(topOf), ear: topOf(EAR_LADDER),
    left: (trainer) => {
      const { paid, full } = profiles.exercisePot(worth[trainer]());
      return paid < full;
    },
    doneToday: (trainer) => profiles.trainerSessions.some((s) => s.trainer === trainer && dayString(sessionStart(s)) === today),
    log: profiles.exerciseSuggestions, today,
  });
  if (found === null) return null;
  // a save that fails costs only the record: the same exercise is chosen again on the next visit
  void profiles.keepExerciseSuggestions(found.log);
  return found.shown.trainer;
}
