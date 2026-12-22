import type { Chart } from '../chart';
import { wholePercent } from '../contracts';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent, WrongNoteJudged } from '../judge/types';
import type { BarMiss, BarPlay } from '../progression/practiceLog';
import { reasonsOf, type BarPlayInfo } from '../progression/recordBars';
import { handsIn } from './plan';
import { rushing } from './tempo';

/**
 * Whether a learning run is perfect (ft_1_32.AC3). Pure; it reads the events of the Wait mode judge, so the judge itself is
 * unchanged. The first wrong key ends the run: the screen stops it and names the mistake, and the same step starts again,
 * so the student never plays on past a mistake. A run that may slip (`playOn`, by `slipsAllowed` in `progress.ts`: a join, the
 * whole piece) is played to its end, Wait mode waiting for each right key, and ends `flawed` with its slips counted; how many
 * it may have is not judged here. A run with note names shown is `hinted`: it does not count, and the next run hides them
 * (`afterRun`); finger numbers always count.
 */
export type LearnRunVerdict =
  | { state: 'going' }
  | { state: 'perfect' }
  | { state: 'hinted' }
  | { state: 'stopped'; wrong: WrongNoteJudged }
  /** A run played to its end (`playOn`) with a wrong key at `slips` of its steps: a note missed twice is one slip. */
  | { state: 'flawed'; slips: number }
  /** The run sped up beyond the piece's baseline tempo (`rushing`, ft_1_32.AC11): it is stopped and asked again. */
  | { state: 'rushed' };

export class LearnRunJudge {
  private current: LearnRunVerdict = { state: 'going' };
  private readonly events: JudgeEvent[] = [];
  /** The steps a wrong key was played at. */
  private readonly slipped = new Set<number>();
  private readonly playOn: boolean;

  /**
   * `rush`: the chart played and the piece's baseline tempo, when a run that speeds up beyond it is stopped (the rushing
   * stop); without it, or with no baseline yet, the pace never stops a run. `playOn`: a wrong key does not end the run.
   */
  constructor(private readonly rush?: { chart: Chart; baselineBpm: number | null }, options: { playOn?: boolean } = {}) {
    this.playOn = options.playOn ?? false;
  }

  get verdict(): LearnRunVerdict {
    return this.current;
  }

  /** Read a batch of judge events; once the run has ended its verdict stays. */
  push(events: readonly JudgeEvent[]): LearnRunVerdict {
    for (const event of events) {
      if (this.current.state !== 'going') break;
      this.events.push(event);
      if (event.type === 'NoteJudged' && event.verdict === 'wrong') {
        this.slipped.add(event.stepIndex);
        if (!this.playOn) this.current = { state: 'stopped', wrong: event };
      }
      else if (event.type === 'NoteJudged' && this.rush && rushing(this.rush.chart, this.events, this.rush.baselineBpm)) this.current = { state: 'rushed' };
      else if (event.type === 'PieceCompleted') {
        if (event.result.hints.noteNames > 0) this.current = { state: 'hinted' };
        else this.current = this.slipped.size > 0 ? { state: 'flawed', slips: this.slipped.size } : { state: 'perfect' };
      }
    }
    return this.current;
  }
}

/**
 * The bar a learning run stopped in, as a play of the practice log (core_10): the judge never finished it, so no
 * `BarCompleted` logs it, yet the mistake that ended the run must reach the mistake markers (ft_1_32.AC5). `events` are the
 * judge's events of the run since its last finished bar; `chart` is the played chart. Its misses are the bar's late notes
 * and the note the wrong key was played for; null when that bar is not in the chart. A bar with notes for one hand names that
 * hand, so its cold play checks the hand's own steps (core_22 rule 22); one for two hands names none, as the notes never reached are neither's.
 */
export function stoppedBarPlay(chart: Chart, events: readonly JudgeEvent[], wrong: WrongNoteJudged, info: BarPlayInfo): BarPlay | null {
  const bar = chart.bars[wrong.bar];
  if (!bar) return null;
  const steps = buildSteps(chart);
  const step = steps[wrong.stepIndex];
  const missed = step?.noteIndices.find((i) => chart.notes[i]!.midi === wrong.expectedMidi) ?? step?.noteIndices[0];
  const inBar = events.filter((e) => e.type === 'NoteJudged' && e.verdict === 'correct' && e.bar === wrong.bar);
  const late = inBar.flatMap((e) => (e.type === 'NoteJudged' && e.verdict === 'correct' && !e.firstTry ? [e.noteIndex] : []));
  const misses: BarMiss[] = [];
  const seen = new Set<string>();
  for (const index of [...late, ...(missed === undefined ? [] : [missed])]) {
    const note = chart.notes[index]!;
    const key = `${note.tick}|${note.track}|${note.midi}`;
    if (seen.has(key)) continue;
    seen.add(key);
    misses.push({ tick: note.tick - bar.startTick, track: note.track, midi: note.midi });
  }
  const notes = steps.filter((s) => s.bar === wrong.bar).reduce((n, s) => n + s.noteIndices.length, 0);
  const firstTry = inBar.filter((e) => e.type === 'NoteJudged' && e.verdict === 'correct' && e.firstTry).length;
  const wrongs = events.filter((e): e is WrongNoteJudged => e.type === 'NoteJudged' && e.verdict === 'wrong' && e !== wrong);
  const reasons = reasonsOf([...wrongs, wrong], wrong.bar);
  const [hand, other] = handsIn(chart, wrong.bar, wrong.bar);
  return {
    at: info.at, pieceId: info.pieceId, bar: wrong.bar + (info.section?.first ?? 0), notes, firstTry, timing: null, mode: info.mode,
    tempoPercent: wholePercent(info.tempoPercent), section: info.section, misses, ...(hand && !other ? { hands: { [hand]: { notes, firstTry } } } : {}), ...(reasons ? { reasons } : {}),
  };
}
