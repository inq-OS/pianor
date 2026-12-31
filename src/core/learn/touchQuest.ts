import { z } from 'zod';
import type { Chart } from '../chart';
import { isShortened, portatoNotes } from '../chart/articulations';
import { unrollRepeats } from '../chart/repeats';
import { tieChain, tieLinks } from '../chart/ties';
import { buildSteps } from '../judge/steps';
import type { NoteTouch, Touch } from '../trainer/touch';
import { TRAINER_TOUCHES, type TrainerTouch } from '../trainer/touchTrainer';
import type { QuestStatus } from './pieceMap';
import { learnPlan } from './plan';
import type { LearnProgress, Medal } from './progress';
import { SIDE_QUEST_RULES } from './sideQuests';

/**
 * Learn's Touch side quest (ft_1_68 rule 3): the piece's marked touches, or one touch chosen for every note, asked over whole
 * runs at the student's own pace and judged note by note (`src/core/trainer/touch.ts`). Pure: what each note is asked, when the
 * quest appears, whether a run counts, and where the quest stands. Imports from `progress.ts` are types only: that module keeps
 * the quest in its schema.
 */

/** Bars of the piece played on their own. */
export interface TouchChunk {
  firstBar: number;
  lastBar: number;
}

/** Where a piece stands in the Touch quest, kept with its learning progress. */
export interface TouchProgress {
  /** The touch chosen for every note of the piece; absent: as the piece marks it. */
  asked?: TrainerTouch;
  /** Whole runs counted with that touch. */
  counted: number;
  /** The runs counted with each touch asked before (`written`: as marked), so trying another never loses them. */
  aside?: Partial<Record<TrainerTouch | 'written', number>>;
  /** Runs in a row that did not count, of the whole piece toward the help or of the chunk asked toward the next (`touchHelpAfter`). */
  missed: number;
  /** A run was played to its end, counted or not: the piece's card shows the quest's sign (rule 3). */
  played?: true;
  /** The best medal of a counted run. */
  medal?: Medal;
  /** The chunks still to be played on their own before the whole piece comes back; absent: none. */
  chunks?: TouchChunk[];
}

export const START_TOUCH: TouchProgress = { counted: 0, missed: 0 };

export const touchProgressSchema = z.object({
  asked: z.enum(TRAINER_TOUCHES).exactOptional(),
  counted: z.int().nonnegative(),
  aside: z.partialRecord(z.enum([...TRAINER_TOUCHES, 'written']), z.int().positive()).exactOptional(),
  missed: z.int().nonnegative(),
  played: z.literal(true).exactOptional(),
  medal: z.enum(['gold', 'silver', 'bronze']).exactOptional(),
  chunks: z.array(z.object({ firstBar: z.int().nonnegative(), lastBar: z.int().nonnegative() })).min(1).exactOptional(),
});

/**
 * The touch the piece marks on each note: a dot staccato, a wedge staccatissimo, a dot under a slur or with a line portato, a slur legato but not the slur's last
 * note, which is let go as the student likes; null for the rest.
 */
function writtenTouches(chart: Chart): (Touch | null)[] {
  const portato = portatoNotes(chart);
  const slurs = chart.slurs ?? [];
  return chart.notes.map((n, i) => {
    if (portato.has(i)) return 'portato';
    if (isShortened(n.articulations)) return n.articulations!.includes('staccatissimo') ? 'staccatissimo' : 'staccato';
    return slurs.some((s) => s.track === n.track && s.voice === n.voice && s.startTick <= n.tick && n.tick < s.endTick) ? 'legato' : null;
  });
}

/**
 * The touch asked of each written note of `chart` (rule 3): `every` of them all, or without it what the piece marks. A note no
 * run can judge fairly is asked none: one still sounding when the last keys go down (its release comes after the run), one
 * under a fermata, one whose key is struck again before it ends (another voice or hand on it, also at the same moment: one key
 * is one press), and under legato one that the same key or a rest follows, which cannot be tied over. Judged on the piece as
 * played: a repeat's note is asked only what every pass asks of it, so none where the slur or the next key is lost at the jump.
 */
export function questTouches(chart: Chart, every?: Touch): (Touch | null)[] {
  const play = unrollRepeats(chart), asked = playedTouches(play.chart, every);
  const passes = chart.notes.map((): Set<Touch | null> => new Set());
  play.writtenNote.forEach((written, i) => passes[written]!.add(asked[i]!));
  return passes.map((touches) => (touches.size === 1 ? [...touches][0]! : null));
}

/** `questTouches` over a chart with no repeats. */
function playedTouches(chart: Chart, every?: Touch): (Touch | null)[] {
  const played = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  const links = tieLinks(chart, played);
  const keysAt = new Map<number, Set<number>>();
  const strikes = new Map<number, number[]>();
  const unisons = new Set(buildSteps(chart).flatMap((step) => step.unisons.map((u) => u.index)));
  chart.notes.forEach((n, i) => {
    if (!played.has(n.track) || links.continuations.has(i)) return;
    keysAt.set(n.tick, (keysAt.get(n.tick) ?? new Set()).add(n.midi));
    strikes.set(n.midi, [...(strikes.get(n.midi) ?? []), n.tick]);
  });
  const lastOnset = Math.max(...keysAt.keys());
  const marked = every ? null : writtenTouches(chart);
  return chart.notes.map((n, i) => {
    const touch = every ?? marked![i]!;
    if (touch === null || !played.has(n.track) || links.continuations.has(i)) return null;
    const held = [i, ...tieChain(links, i)].map((k) => chart.notes[k]!);
    if (held.some((note) => note.articulations?.includes('fermata'))) return null;
    const end = held.at(-1)!;
    const endTick = end.tick + end.dur;
    if (endTick > lastOnset || unisons.has(i) || strikes.get(n.midi)!.some((t) => t > n.tick && t < endTick)) return null;
    const next = keysAt.get(endTick);
    return touch === 'legato' && (!next || next.has(n.midi)) ? null : touch;
  });
}

/** Whether the piece has something to ask as marked: the choice "as marked" is offered. */
export function touchesMarked(chart: Chart): boolean {
  return questTouches(chart).some((t) => t !== null);
}

/** Whether the Touch quest appears on `chart` (rule 3): the piece marks a note per bar on average, or it was begun or a touch was chosen for it. */
export function touchQuestFits(chart: Chart, kept: TouchProgress | undefined): boolean {
  if (chart.notes.length === 0) return false;
  return kept !== undefined || writtenTouches(chart).filter((t) => t !== null).length >= chart.bars.length;
}

/** A finished run's numbers: the asked notes in band, of all asked, whether it counts, and its medal (null when it does not). */
export interface TouchRun {
  right: number;
  asked: number;
  counts: boolean;
  medal: Medal | null;
}

/**
 * A run judged (rule 3): `touches` each note's touch as played, against `asked`; `clean`, every key right first time. A pause, a
 * slip and a note never judged are out. Counts with `touchCount` of the asked notes in band; silver from `touchSilver`, gold every one.
 */
export function touchRun(asked: readonly (Touch | null)[], touches: readonly (NoteTouch | null)[], clean: boolean): TouchRun {
  const R = SIDE_QUEST_RULES;
  const of = asked.filter((t) => t !== null).length;
  const right = asked.filter((t, i) => t !== null && inBand(touches[i])).length;
  const reaches = (share: number) => right >= share * of - 1e-9;
  const counts = clean && of > 0 && reaches(R.touchCount);
  return { right, asked: of, counts, medal: !counts ? null : right === of ? 'gold' : reaches(R.touchSilver) ? 'silver' : 'bronze' };
}

/** Whether a note was played with the touch asked of it. */
export function inBand(touch: NoteTouch | null | undefined): boolean {
  return touch?.kind === 'judged' && touch.verdict === 'right';
}

/** The chunks the piece is learned in (ft_1_32), which the help offers one at a time. */
export function touchChunks(chart: Chart): TouchChunk[] {
  return learnPlan(chart).filter((s) => s.kind === 'confirm').map(({ firstBar, lastBar }) => ({ firstBar, lastBar }));
}

const MEDAL_ORDER: readonly (Medal | undefined)[] = ['gold', 'silver', 'bronze', undefined];
const better = (a: Medal | undefined, b: Medal | undefined) => MEDAL_ORDER[Math.min(MEDAL_ORDER.indexOf(a), MEDAL_ORDER.indexOf(b))];

/**
 * The quest after a finished run (rule 3): a whole run that counts is one toward the win; after `touchHelpAfter` in a row that do
 * not, the chunks with a slip (`weak`, the bars with a note out or a wrong key; every chunk with none given) come one at a time,
 * each until it counts once or was tried `touchHelpAfter` times, so none holds the student, and then the whole piece again.
 */
export function afterTouchRun(progress: TouchProgress, run: TouchRun, at: { chunks: readonly TouchChunk[]; weak: readonly number[] }): TouchProgress {
  const { chunks, ...kept } = progress;
  const rest = { ...kept, played: true as const };
  if (chunks) {
    const missed = run.counts ? 0 : progress.missed + 1;
    if (!run.counts && missed < SIDE_QUEST_RULES.touchHelpAfter) return { ...rest, missed, chunks };
    const left = chunks.slice(1);
    return { ...rest, missed: 0, ...(left.length > 0 ? { chunks: left } : {}) };
  }
  if (run.counts) {
    const medal = better(progress.medal, run.medal ?? undefined);
    return { ...rest, counted: progress.counted + 1, missed: 0, ...(medal ? { medal } : {}) };
  }
  const missed = progress.missed + 1;
  if (missed < SIDE_QUEST_RULES.touchHelpAfter || at.chunks.length < 2) return { ...rest, missed };
  const weak = at.chunks.filter((c) => at.weak.some((bar) => bar >= c.firstBar && bar <= c.lastBar));
  return { ...rest, missed: 0, chunks: weak.length > 0 ? weak : [...at.chunks] };
}

/** The touch chosen for the piece: one for every note, or null as marked. Each touch keeps its own count, so another one starts at its own; the medal won stays. */
export function askTouch(progress: TouchProgress | undefined, asked: TrainerTouch | null): TouchProgress {
  if (progress && (progress.asked ?? null) === asked) return progress;
  const before = progress?.aside ?? {};
  const own = asked ?? 'written';
  const counted = before[own] ?? 0;
  const others = Object.fromEntries(Object.entries(before).filter(([touch]) => touch !== own));
  const aside = { ...others, ...(progress && progress.counted > 0 ? { [progress.asked ?? 'written']: progress.counted } : {}) };
  return {
    ...START_TOUCH, counted, ...(asked ? { asked } : {}), ...(Object.keys(aside).length > 0 ? { aside } : {}), ...(progress?.played ? { played: true as const } : {}), ...(progress?.medal ? { medal: progress.medal } : {}),
  };
}

/** Whether the quest is won by its runs: the whole piece counted `touchWins` times. */
export function touchQuestWon(progress: TouchProgress): boolean {
  return progress.counted >= SIDE_QUEST_RULES.touchWins;
}

/** The Touch quest as the map shows it (rule 1): won once kept in the learning progress, and its counted runs. */
export function touchQuestStatus(kept: LearnProgress): QuestStatus {
  const touch = kept.touch ?? START_TOUCH, of = SIDE_QUEST_RULES.touchWins;
  return { won: kept.quests?.touch !== undefined || touchQuestWon(touch), numbers: [{ kind: 'count', done: Math.min(touch.counted, of), of }] };
}
