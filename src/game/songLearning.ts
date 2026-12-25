import type { Chart } from '../core/chart/schema';
import { pieceClef, pieceLearned } from '../core/learn/route';
import type { Medal } from '../core/learn/progress';
import { LEARN_RULES } from '../core/learn/plan';
import { songLearning, wholeStands, type SongLearning } from '../core/song/learning';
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
  const { rows } = songs.resolved(song), whole = songs.joinedChart(song)?.chart;
  const pieceOf = (id: string) => learned(pieces.find(id)?.chart);
  const learnedAt = (id: string) => profiles.learnProgressOf(id).learnedAt;
  // a part learned again was in the whole already: its first time counts
  const firstLearnedAt = (id: string) => profiles.learnProgressOf(id).firstLearnedAt ?? learnedAt(id);
  const parts = songLearning(rows, pieceOf, false).pieces.map((p) => firstLearnedAt(p.piece));
  return songLearning(rows, pieceOf, whole !== undefined && learned(whole) && wholeStands(learnedAt(whole.id), parts));
}

/** The plays of the whole song that counted so far, of those that learn it (d300). */
export function wholePlays({ profiles }: Pick<Context, 'profiles'>, chart: Chart): { done: number; of: number } {
  return { done: Math.min(profiles.learnProgressOf(chart.id).wholeStreak, LEARN_RULES.wholeRuns), of: LEARN_RULES.wholeRuns };
}
