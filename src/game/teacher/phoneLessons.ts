import { firstPrintedBar, type Chart } from '../../core/chart';
import type { PieceId } from '../../core/contracts';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { applyAsk, settleAsks, waitingAsks, withPieceChoices, type PieceChoice, type Settled } from '../../core/errands/lessons';
import type { ErrandBook, Step } from '../../core/errands/errands';
import { weekWanted, withWeek, type Week } from '../../core/errands/week';
import { EMPTY_PRACTICE_LOG, type PracticeLog } from '../../core/progression';
import { helperAsked, helpersOf, sendHelper, sendHelperAgain } from '../../core/plans/helper';
import { dayString } from '../../io/teacher/teacherDesk';
import { pieceNames } from '../pieceNames';
import { weekSummary } from './weekSummary';

/**
 * The game's side of the teacher's pieces from the phone (ft_Y_18 step 9): it lists in the home book the pieces a teacher
 * can give, applies the phone's waiting asks to each player's curriculum (kept in this browser's save), drops them from the
 * book, and writes each changed player's week again, so the phone shows the result.
 */

export interface PhoneLessonsDeps {
  readonly profiles: {
    /** The players whose saves this browser holds. */
    readonly profiles: readonly { readonly id: string }[];
    curriculumOf(id: string): Promise<Curriculum | null>;
    saveCurriculum(id: string, curriculum: Curriculum): Promise<boolean>;
    practiceLogOf(id: string): Promise<PracticeLog | null>;
    levelInfoOf(id: string): Promise<{ readonly level: number; readonly progress: number } | null>;
  };
  readonly pieces: {
    list(): readonly { readonly chart: Chart; readonly difficulty?: number | undefined }[];
    find(id: PieceId): { readonly chart: Chart; readonly difficulty?: number | undefined } | undefined;
  };
  readonly home: { change(rule: (book: ErrandBook) => Step): Promise<{ readonly ok: boolean }> };
  readonly now: Date;
}

/** The longest title the home book takes (`pieceChoiceSchema`, `week.ts`). */
const PHONE_TITLE = 80;

/** The pieces the teacher's Add offers on the laptop, as the phone's picker lists them, with their bars and own tempo. */
export function pieceChoices(pieces: PhoneLessonsDeps['pieces']): PieceChoice[] {
  const names = pieceNames(pieces);
  return pieces.list().map((p) => {
    const bpm = p.chart.tempoMap[0]?.bpm;
    return { id: p.chart.id, title: names.fit(p.chart.id, PHONE_TITLE, (text) => text.length), bars: Math.min(999, Math.max(1, p.chart.bars.length)), ...(bpm ? { bpm: Math.min(300, Math.max(20, Math.round(bpm))) } : {}), ...(firstPrintedBar(p.chart) === 0 ? { first: 0 as const } : {}) };
  });
}

/** A player's week as the phone shows it (ft_Y_18.AC6), for any player of this computer; null when their level cannot be read. */
export async function playerWeek(deps: PhoneLessonsDeps, player: string): Promise<Week | null> {
  const [log, curriculum, info] = await Promise.all([
    deps.profiles.practiceLogOf(player).catch(() => null),
    deps.profiles.curriculumOf(player).catch(() => null),
    deps.profiles.levelInfoOf(player).catch(() => null),
  ]);
  if (!info) return null;
  const names = pieceNames(deps.pieces);
  return weekSummary({
    player, now: deps.now, today: dayString(deps.now), log: log ?? EMPTY_PRACTICE_LOG, curriculum, level: info.level, progress: info.progress,
    titleOf: (id) => (deps.pieces.find(id) ? names.fit(id, PHONE_TITLE, (text) => text.length) : undefined),
    barsOf: (id) => deps.pieces.find(id)?.chart.bars.length,
    dayOf: (iso) => dayString(new Date(iso)),
  });
}

/**
 * Applies the book's waiting asks (ft_Y_18.AC9), oldest first, one save a player: an ask for a piece this build lacks is
 * refused with `no-piece`, a curriculum that cannot be read or saved refuses its player's asks with `failed` (nothing
 * changes); an ask for a player whose save this browser does not hold is left waiting, for the browser that has it. Then
 * the book: the settled asks out, the pieces offered, each changed player's week written again. Returns the
 * players whose curriculum changed.
 */
export async function settlePhoneAsks(deps: PhoneLessonsDeps, book: ErrandBook): Promise<string[]> {
  const here = new Set(deps.profiles.profiles.map((p) => p.id));
  const asks = waitingAsks(book).filter((a) => here.has(a.player)).sort((a, b) => a.sent - b.sent);
  const settled: Settled[] = [];
  const changed: string[] = [];
  for (const player of [...new Set(asks.map((a) => a.player))]) {
    const mine = asks.filter((a) => a.player === player);
    const before = await deps.profiles.curriculumOf(player).catch(() => null);
    let next = before;
    const applied: Settled[] = [];
    for (const ask of mine) {
      if ((ask.kind === 'set' || ask.kind === 'helper') && !deps.pieces.find(ask.piece)) settled.push({ id: ask.id, refused: 'no-piece' });
      else if (next && ask.kind === 'helper') {
        // the teacher's helper (ft_1_55): sent as on the laptop's Helper page; a full house, bars one already asks for, or a bad ask is refused
        try {
          const asked = { piece: ask.piece, from: ask.from!, to: ask.to!, ...(ask.hand === undefined ? {} : { hand: ask.hand }), plays: ask.plays!, days: ask.days! };
          if (helperAsked(next, player, asked, dayString(deps.now))) throw new RangeError('a helper already asks for these bars');
          next = sendHelper(next, player, asked, deps.pieces.find(ask.piece)!.chart.bars.length, dayString(deps.now));
          applied.push({ id: ask.id });
        } catch {
          settled.push({ id: ask.id, refused: 'full' });
        }
      } else if (next && ask.kind === 'again') {
        // a helper that went home, sent once more (ft_1_55.AC4); not home any more, a full house, or bars another already asks for, is refused
        try {
          const gone = helpersOf(next, player).find((h) => h.id === ask.node);
          if (gone && helperAsked(next, player, gone, dayString(deps.now))) throw new RangeError('a helper already asks for these bars');
          const sent = sendHelperAgain(next, player, ask.node!, dayString(deps.now));
          if (sent === next) settled.push({ id: ask.id, refused: 'full' });
          else { next = sent; applied.push({ id: ask.id }); }
        } catch {
          settled.push({ id: ask.id, refused: 'full' });
        }
      } else if (next) {
        next = applyAsk(next, ask, deps.now.toISOString());
        applied.push({ id: ask.id });
      } else settled.push({ id: ask.id, refused: 'failed' });
    }
    if (applied.length === 0 || !next) continue;
    const saved = await deps.profiles.saveCurriculum(player, next).catch(() => false);
    settled.push(...(saved ? applied : applied.map((a) => ({ id: a.id, refused: 'failed' as const }))));
    if (saved) changed.push(player);
  }
  const weeks = (await Promise.all(changed.map((p) => playerWeek(deps, p)))).filter((w): w is Week => w !== null);
  const choices = pieceChoices(deps.pieces);
  if (settled.length === 0 && withPieceChoices(book, choices) === book) return changed;
  await deps.home.change((current) => {
    let next = withPieceChoices(settleAsks(current, settled), choices);
    for (const week of weeks) if (weekWanted(next, week.player)) next = withWeek(next, week);
    return { ok: true, book: next };
  }).catch(() => null);
  return changed;
}
