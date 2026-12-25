import type Phaser from 'phaser';
import { tieLinks, type Chart } from '../../core/chart';
import type { PieceId } from '../../core/contracts';
import { handsIn } from '../../core/learn/plan';
import { barsStillRead, EMPTY_PRACTICE_LOG, type PracticeLog } from '../../core/progression';
import type { JudgeEvent } from '../../core/judge/types';
import { noteAnswerItem, PieceNoteTally } from '../../core/trainer/noteDrill';
import { PieceLadderTally } from '../../core/trainer/ladderTally';
import { contextOf } from '../context';

/**
 * Whether a bar of `chart`, the notes of `piece` the student plays, is still read and not known by heart (ft_1_51 rule 1), by
 * the player's practice log as it stands when asked. `inPiece`: the chart's bar as a bar of the piece as written.
 */
export function barReader(logNow: () => PracticeLog, piece: PieceId, chart: Chart, inPiece: (bar: number) => number): (bar: number) => boolean {
  // the notes that are struck: a hand that rests in a bar, or only holds a note on, is never logged there
  const { continuations } = tieLinks(chart, new Set(chart.tracks.filter((track) => track.role === 'play').map((track) => track.id)));
  const struck = { ...chart, notes: chart.notes.filter((_, i) => !continuations.has(i)) };
  let log: PracticeLog | null = null;
  let reads = barsStillRead(EMPTY_PRACTICE_LOG, piece);
  return (bar) => {
    const now = logNow();
    // the log is a new one after every bar kept, so the plays are counted again only then
    if (now !== log) {
      log = now;
      reads = barsStillRead(now, piece);
    }
    return reads(inPiece(bar), handsIn(struck, bar, bar));
  };
}

/**
 * Which of one key's `events` are read, decided at once: the bar they end is logged before all of them are kept, and would then
 * count as played once more. The piece's end always passes, as it closes the pass.
 */
export function readAtOnce(events: readonly JudgeEvent[], barRead: (bar: number) => boolean): (event: JudgeEvent) => boolean {
  const byBar = new Map<number, boolean>();
  for (const event of events) if ('bar' in event && !byBar.has(event.bar)) byBar.set(event.bar, barRead(event.bar));
  return (event) => !('bar' in event) || (byBar.get(event.bar) ?? true);
}

/**
 * For a run judged outside `PlaySession` (a character's phrases, the teaching run): the judge's events in, the notes the
 * student read kept in the active player's note record when the phrase is played through (ft_1_51 rule 1). A phrase left
 * halfway keeps nothing. With `chart`, the phrase as judged, its note values and steps are kept too and raise those ladders
 * (core_22 rule 16), as a played piece's do. `lit`: the keys
 * awaited were lit, so what was played was not read (ft_1_61 rule 20). `barRead`: whether a bar of the phrase is still read
 * (`barReader`), for a phrase out of a piece the student plays; left out, it is.
 */
export function notesReadInto(scene: Phaser.Scene, chart?: Chart, barRead: (bar: number) => boolean = () => true): (events: readonly JudgeEvent[], lit?: boolean) => void {
  const tally = new PieceNoteTally();
  const ladders = chart ? new PieceLadderTally(chart) : null;
  return (events, lit = false) => {
    const isRead = readAtOnce(events, barRead);
    for (const event of events) {
      const read = isRead(event);
      if (read) tally.judged(event, lit);
      ladders?.judged(event, read);
    }
    if (!events.some((e) => e.type === 'PieceCompleted')) return;
    const answers = [...tally.take().map(noteAnswerItem), ...(ladders?.take() ?? [])];
    const context = (scene.registry as Phaser.Data.DataManager | undefined) ? contextOf(scene) : undefined;
    if (answers.length > 0) void context?.profiles.keepAnswers(answers, false);
  };
}
