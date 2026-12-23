import { sliceChart } from '../chart/section';
import type { Chart } from '../chart';
import type { LearnStep } from '../learn/plan';
import type { LearnProgress } from '../learn/progress';
import { payPoints } from './payRuler';
import { PLAY_REWARD, retimed } from './playXp';

/**
 * What learning a piece pays on the way (ft_0_10.AC16): each part of it (a chunk of bars) once, when its confirmation play
 * counts. All the parts together pay as much as `plays` clean plays of the piece at the pace the student learned it at, each by
 * its share of the notes. A whole play still pays as it does (`playXp`); playing a part again in Learn pays nothing. Pure.
 *
 * `AX-3 provisional:` `plays`, sized on simulated students so that learning an easy piece pays 1 to 2 XP a minute, about what
 * a beginner's exercises do.
 */
export const LEARN_REWARD = { plays: 10 } as const;

const notesOf = (chart: Chart): number => {
  const played = new Set(chart.tracks.filter((track) => track.role === 'play').map((track) => track.id));
  return chart.notes.filter((note) => played.has(note.track)).length;
};

/** The part a run secured: its confirmation play counted. Null for any other run, for a play of one hand of two (it earns no prize either, ft_1_32 rule 13; the part pays when both play it) and for a part paid before. */
function securedPart(plan: readonly LearnStep[], before: LearnProgress, after: LearnProgress): LearnStep | null {
  const step = plan[before.step];
  if (step?.kind !== 'confirm' || step.hand !== undefined || after.step === before.step) return null;
  return before.paid?.includes(step.firstBar) ? null : step;
}

/**
 * The XP of the part that a run secured, taking the progress from `before` to `after`, and the progress with that part marked as
 * paid. `bpm` is the pace of the run (quarters a minute), when it was measured. A piece learned before parts were paid pays none.
 */
export function learnedPart(piece: Chart, plan: readonly LearnStep[], before: LearnProgress, after: LearnProgress, bpm?: number): { xp: number; progress: LearnProgress } {
  const step = securedPart(plan, before, after);
  if (!step || (before.learnedAt !== undefined && before.paid === undefined)) return { xp: 0, progress: after };
  const written = piece.tempoMap[0]!.bpm;
  const points = payPoints(retimed(piece, bpm === undefined ? 1 : Math.min(1, bpm / written)));
  const share = notesOf(sliceChart(piece, step.firstBar, step.lastBar)) / Math.max(1, notesOf(piece));
  return { xp: LEARN_REWARD.plays * PLAY_REWARD.perPoint * points * share, progress: { ...after, paid: [...(before.paid ?? []), step.firstBar].sort((a, b) => a - b) } };
}
