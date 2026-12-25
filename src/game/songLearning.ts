import type { Chart } from '../core/chart/schema';
import { pieceClef, pieceLearned } from '../core/learn/route';
import type { Medal } from '../core/learn/progress';
import { LEARN_RULES } from '../core/learn/plan';
import { songLearning, type SongLearning } from '../core/song/learning';
import type { Song } from '../core/song/schema';
import type { GameContext } from './context';

type Context = Pick<GameContext, 'profiles' | 'pieces' | 'songs'>;

/** The clef the active player won for learning a piece or a whole song; null while it is not learned. */
export function clefOf({ profiles }: Pick<Context, 'profiles'>, chart: Chart): Medal | null {
  return pieceClef(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings, profiles.practiceFor(chart.id));
}

/** Where the active player is in learning `song` (ft_1_36 rule 15), with the parts they have on. */
export function learningOf(context: Context, song: Song): SongLearning {
  const { profiles, pieces, songs } = context;
  const learned = (chart: Chart | undefined) => chart !== undefined && pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings);
  return songLearning(songs.resolved(song).rows, (id) => learned(pieces.find(id)?.chart), learned(songs.joinedChart(song)?.chart));
}

/** The plays of the whole song that counted so far, of those that learn it (d300). */
export function wholePlays({ profiles }: Pick<Context, 'profiles'>, chart: Chart): { done: number; of: number } {
  return { done: Math.min(profiles.learnProgressOf(chart.id).wholeStreak, LEARN_RULES.wholeRuns), of: LEARN_RULES.wholeRuns };
}
